import { signed } from "@/lib/payment-proof";
import { recordPayment } from "@/lib/services/payment.service";
import { connectDB } from "@/lib/db";
import { z } from "zod";
const payment = z.object({
  id: z.string().min(1),
  order_id: z.string().min(1),
  amount: z.number().int(),
  currency: z.string(),
  status: z.enum(["captured", "failed"]),
});
export async function POST(request: Request) {
  const raw = Buffer.from(await request.arrayBuffer());
  if (!signed(raw, process.env.RAZORPAY_WEBHOOK_SECRET, request.headers.get("x-razorpay-signature")))
    return new Response(null, { status: 400 });
  try {
    const event = JSON.parse(raw.toString("utf8"));
    if (!["payment.captured", "payment.failed"].includes(event.event))
      return Response.json({ received: true });
    const p = payment.safeParse(event.payload?.payment?.entity);
    if (!p.success || event.event !== "payment." + p.data.status) return new Response(null, { status: 400 });
    await connectDB();
    await recordPayment({
      provider: "razorpay",
      reference: p.data.order_id,
      id: p.data.id,
      amount: p.data.amount,
      currency: p.data.currency,
      captured: p.data.status === "captured",
    });
    return Response.json({ received: true });
  } catch {
    console.error("RAZORPAY_WEBHOOK_FAILED");
    return new Response(null, { status: 500 });
  }
}
