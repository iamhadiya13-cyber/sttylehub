import { signed } from "@/lib/payment-proof";
import { getRazorpay } from "@/lib/razorpay";
import { recordPayment } from "@/lib/services/payment.service";
import { connectDB } from "@/lib/db";
import { apiSuccess } from "@/lib/api";
import { z } from "zod";
const schema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  orderId: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const payload = schema.parse(await request.json());
    const body = `${payload.razorpay_order_id}|${payload.razorpay_payment_id}`;

    if (!signed(body, process.env.RAZORPAY_KEY_SECRET, payload.razorpay_signature))
      return Response.json({ message: "Invalid signature" }, { status: 400 });
    const payment = await getRazorpay().payments.fetch(payload.razorpay_payment_id);
    if (
      payment.id !== payload.razorpay_payment_id ||
      payment.order_id !== payload.razorpay_order_id ||
      payment.status !== "captured"
    )
      return Response.json({ message: "Capture not confirmed" }, { status: 409 });
    await connectDB();
    const order = await recordPayment({
      provider: "razorpay",
      reference: payment.order_id,
      id: payment.id,
      orderId: payload.orderId,
      amount: Number(payment.amount),
      currency: payment.currency,
      captured: true,
    });
    if (order.refundRequired || order.paymentStatus !== "paid")
      return Response.json({ message: "Payment requires review" }, { status: 409 });
    return apiSuccess({ orderId: order.id }, "Payment verified successfully");
  } catch {
    return Response.json({ message: "Unable to verify payment" }, { status: 400 });
  }
}
