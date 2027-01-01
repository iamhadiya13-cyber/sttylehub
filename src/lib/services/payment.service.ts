import { sendEmail } from "@/lib/email";
import { newOrderNotifToSeller, orderConfirmationEmail } from "@/lib/emails/templates";
import { Order, type OrderItemDocument } from "@/lib/models/Order";
import { Seller } from "@/lib/models/Seller";
import { User } from "@/lib/models/User";
import { updateStatsFromOrder } from "@/lib/route-utils";
import { settlePayment } from "@/lib/services/order.service";

import { createNotification } from "@/lib/services/notification.service";

export async function recordPayment(event: {
  provider: "stripe" | "razorpay";
  reference: string;
  orderId?: string;
  id: string;
  amount: number;
  currency: string;
  captured: boolean;
}) {
  if (!event.reference || !event.id) throw new Error("Missing payment reference");
  const match =
    event.provider === "stripe"
      ? { stripePaymentIntentId: event.reference }
      : { razorpayOrderId: event.reference };
  const existing = await Order.findOne(match).select("_id");
  if (!existing || (event.orderId && String(existing._id) !== event.orderId))
    throw new Error("Unrecognised payment");
  const { order, changed } = await settlePayment(String(existing._id), {
    provider: event.provider,
    reference: event.reference,
    amount: event.amount,
    currency: event.currency,
    paymentStatus: event.captured ? "paid" : "failed",
    razorpayPaymentId: event.provider === "razorpay" ? event.id : undefined,
  });
  if (!changed || order.refundRequired) return order;
  try {
    if (!event.captured) {
      await createNotification({
        type: "payment_failed",
        title: "Payment failed",
        message: "Payment failed and reserved stock was released.",
        link: "/orders/" + order._id,
        recipientUserId: order.user,
        relatedId: order._id,
        relatedModel: "Order",
      });
      return order;
    }
    const sellerIds = [
      ...new Set(order.items.map((item: OrderItemDocument) => item.seller.toString())),
    ] as string[];
    {
      await updateStatsFromOrder({
        sellerIds,
        total: order.total,
        itemCount: order.items.reduce((sum: number, item: OrderItemDocument) => sum + item.qty, 0),
      });
    }

    const customer = await User.findById(order.user).select("name email");
    if (customer?.email) {
      await sendEmail({
        to: customer.email,
        subject: `Order confirmed — #${order.orderNumber}`,
        html: orderConfirmationEmail(
          {
            orderNumber: order.orderNumber,
            subtotal: order.subtotal,
            discount: order.discount,
            shippingCharge: order.shippingCharge,
            total: order.total,
            shippingAddress: order.shippingAddress,
            items: order.items.map((item: OrderItemDocument) => ({
              image: item.image,
              title: item.title,
              size: item.size,
              qty: item.qty,
              price: item.discountPrice,
            })),
          },
          customer.name,
        ),
      });
    }

    if (event.provider === "stripe") return order;
    const sellers = await Seller.find({ _id: { $in: sellerIds } }).select("shopName user");
    await Promise.all(
      sellers.map(async (seller) => {
        const sellerUser = await User.findById(seller.user).select("email");
        if (!sellerUser?.email) return;
        const sellerItems = order.items
          .filter((item: OrderItemDocument) => item.seller.toString() === seller._id.toString())
          .map((item: OrderItemDocument) => ({
            image: item.image,
            title: item.title,
            qty: item.qty,
            price: item.discountPrice,
          }));

        await sendEmail({
          to: sellerUser.email,
          subject: "New order for your products!",
          html: newOrderNotifToSeller(seller.shopName, order.orderNumber, sellerItems),
        });
      }),
    );
  } catch {
    console.error("PAYMENT_NOTIFICATION_FAILED", String(order._id));
  }
  return order;
}

// Publish only one provider reference even when two checkout tabs race.
export async function bindPayment(orderId: string, provider: "razorpay" | "stripe", id: string) {
  const field = provider === "stripe" ? "stripePaymentIntentId" : "razorpayOrderId";
  const result = await Order.updateOne(
    {
      _id: orderId,
      paymentStatus: "pending",
      orderStatus: "pending",
      inventoryState: { $ne: "released" },
      razorpayOrderId: null,
      stripePaymentIntentId: null,
      $or: [{ holdUntil: null }, { holdUntil: { $gt: new Date() } }],
    },
    { $set: { [field]: id } },
  );
  return result.matchedCount === 1;
}
