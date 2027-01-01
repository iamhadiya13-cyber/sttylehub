import { bindPayment } from "@/lib/services/payment.service";
import { z } from "zod";
import { apiSuccess } from "@/lib/api";
import { withVerifiedUser } from "@/lib/api-helpers";
import { connectDB } from "@/lib/db";
import { Order } from "@/lib/models/Order";
import { getRazorpay } from "@/lib/razorpay";

const schema = z.object({ orderId: z.string().min(1) });

export const POST = withVerifiedUser(async (request, { user }) => {
  try {
    const { orderId } = schema.parse(await request.json());
    await connectDB();

    const order = await Order.findById(orderId).populate("user", "name email");
    if (
      !order ||
      order.user._id.toString() !== user.id ||
      order.paymentMethod === "cod" ||
      order.stripePaymentIntentId ||
      order.paymentStatus !== "pending" ||
      order.orderStatus !== "pending" ||
      order.inventoryState === "released" ||
      (order.holdUntil && order.holdUntil <= new Date())
    ) {
      return Response.json({ success: false, message: "Invalid order" }, { status: 400 });
    }

    const rzpOrder = order.razorpayOrderId
      ? await getRazorpay().orders.fetch(order.razorpayOrderId)
      : await getRazorpay().orders.create({
          amount: Math.round(order.total * 100),
          currency: "INR",
          receipt: order.orderNumber,
          notes: { orderId: order._id.toString() },
        });

    if (!order.razorpayOrderId && !(await bindPayment(orderId, "razorpay", rzpOrder.id)))
      return Response.json({ message: "Checkout changed. Reload your order." }, { status: 409 });

    return apiSuccess({
      rzpOrderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: "INR",
      keyId: process.env.RAZORPAY_KEY_ID,
      orderNumber: order.orderNumber,
      customerName: order.user.name,
      customerEmail: order.user.email,
    });
  } catch {
    const message = "Failed to create Razorpay order";
    return Response.json({ success: false, message }, { status: 400 });
  }
});
