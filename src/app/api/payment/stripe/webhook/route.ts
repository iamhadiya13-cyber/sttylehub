import { connectDB } from "@/lib/db";
import { getStripe } from "@/lib/stripe";
import { recordPayment } from "@/lib/services/payment.service";
export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature || !secret) return new Response(null, { status: 400 });
  let event;
  try {
    event = getStripe().webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return new Response(null, { status: 400 });
  }
  try {
    if (event.type === "payment_intent.succeeded" || event.type === "payment_intent.payment_failed") {
      const intent = event.data.object;
      await connectDB();
      await recordPayment({
        provider: "stripe",
        reference: intent.id,
        orderId: intent.metadata.orderId,
        id: intent.id,
        amount: intent.amount_received,
        currency: intent.currency,
        captured: event.type === "payment_intent.succeeded",
      });
    }
    return Response.json({ received: true });
  } catch {
    console.error("STRIPE_WEBHOOK_FAILED");
    return new Response(null, { status: 500 });
  }
}
