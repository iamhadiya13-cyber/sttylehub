/* eslint-disable @typescript-eslint/no-explicit-any */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import mongoose from "mongoose";
import { Product } from "../src/lib/models/Product";
import { User } from "../src/lib/models/User";
import { Order } from "../src/lib/models/Order";
import * as service from "../src/lib/services/order.service";
import { applyOrderInventoryDeductions } from "../src/lib/route-utils";
import { stubMethod, restoreAll } from "./helpers";

async function main() {
  const cases: Record<string, () => Promise<void>> = {};
  const reset: Array<() => void> = [];
  let stock = 1,
    writes = 0;
  let doc: any;
  const checkout = () =>
    service.createOrderForUser(
      "u",
      null,
      {
        paymentMethod: "upi",
        shippingAddressId: "a",
        items: [{ productId: "p", variantId: "A", qty: 1 }],
      },
      { shippingResolver: async () => ({ fee: 0, label: "free", reason: "test" }) },
    );
  const paid = () => service.confirmOrderPayment("o", { paymentStatus: "paid", razorpayPaymentId: "pay_1" });
  cases["sold out A cannot borrow B stock"] = async () => {
    stock = 0;
    await assert.rejects(
      () => applyOrderInventoryDeductions([{ product: "p", variantId: "A", qty: 1 }]),
      /Insufficient/,
    );
    assert.equal(stock, 0);
  };
  cases["one online reservation wins the last unit"] = async () => {
    const results = await Promise.allSettled([checkout(), checkout()]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(stock, 0);
  };
  cases["capture consumes the existing hold exactly once"] = async () => {
    await paid();
    await paid();
    assert.equal(stock, 1);
    assert.equal(writes, 1);
  };
  cases["payment failure releases once"] = async () => {
    for (let i = 0; i < 2; i++) await service.confirmOrderPayment("o", { paymentStatus: "failed" });
    assert.equal(stock, 2);
    assert.equal(doc.inventoryState, "released");
  };
  cases["late capture after cancellation requires refund"] = async () => {
    doc.inventoryState = "released";
    doc.orderStatus = "cancelled";
    await paid();
    await paid();
    assert.equal(doc.refundRequired, true);
    assert.equal(doc.orderStatus, "cancelled");
    assert.equal(stock, 1);
  };
  cases["production never retries outside a transaction"] = async () => {
    reset.push(
      stubMethod(mongoose, "startSession", async () => ({
        withTransaction: async () => {
          throw Error("Transaction not supported");
        },
        endSession: async () => {},
      })),
    );
    await assert.rejects(checkout, /Transaction not supported/);
  };
  cases["order number collisions retry with new entropy"] = async () => {
    let first = "";
    reset.push(
      stubMethod(Order, "create", async ([payload]: any[]) => {
        if (!first) {
          first = payload.orderNumber;
          throw Object.assign(Error("Duplicate"), { code: 11000, keyPattern: { orderNumber: 1 } });
        }
        assert.notEqual(payload.orderNumber, first);
        return [payload];
      }),
    );
    assert.match((await checkout()).orderNumber, /^SH[A-Z0-9]+-[A-F0-9]{12}$/);
  };
  cases["signature binds exact raw bytes and rejects malformed hex"] = async () => {
    const { signed } = await import("../src/lib/payment-proof");
    const bytes = Buffer.from('{ "ok": true }'),
      key = crypto.randomUUID();
    const sig = crypto.createHmac("sha256", key).update(bytes).digest("hex");
    assert.equal(signed(bytes, key, sig), true);
    assert.equal(signed(bytes, key, sig + "zz"), false);
    assert.equal(signed(Buffer.from('{"ok":true}'), key, sig), false);
  };
  cases["wrong amount or currency cannot confirm payment"] = async () => {
    const { matchesTotal } = await import("../src/lib/payment-proof");
    assert.equal(matchesTotal(12.34, 1234, "inr"), true);
    assert.equal(matchesTotal(12.34, 1234, "usd"), false);
    assert.equal(matchesTotal(12.34, 1233, "INR"), false);
  };
  cases["Razorpay rejects tampering and acknowledges repeated captures once"] = async () => {
    const db = await import("../src/lib/db");
    const route = await import("../src/app/api/payment/razorpay/webhook/route");
    const helpers = await import("../src/lib/route-utils");
    doc.user = "u";
    doc.items[0].seller = "s";
    doc.total = 10;
    const { Seller } = await import("../src/lib/models/Seller");
    reset.push(stubMethod(Seller, "find", () => ({ select: async () => [] })));
    doc.razorpayOrderId = "order_1";
    let updates = 0;
    reset.push(
      stubMethod(db, "connectDB", async () => {}),
      stubMethod(Order, "findOne", () => ({ select: async () => doc })),
      stubMethod(helpers, "updateStatsFromOrder", async () => {
        updates++;
      }),
    );
    const key = crypto.randomUUID();
    process.env.RAZORPAY_WEBHOOK_SECRET = key;
    const body = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: { order_id: "order_1", id: "pay_1", amount: 1000, currency: "INR", status: "captured" },
        },
      },
    });
    const signature = crypto.createHmac("sha256", key).update(body).digest("hex");
    const post = (text: string) =>
      route.POST(
        new Request("https://example.invalid", {
          method: "POST",
          body: text,
          headers: { "x-razorpay-signature": signature },
        }),
      );
    assert.equal((await post(body + " ")).status, 400);
    assert.equal((await post(body)).status, 200);
    assert.equal((await post(body)).status, 200);
    assert.equal(writes, 1);
    assert.equal(updates, 1);
  };
  cases["Stripe mismatched capture enters refund review"] = async () => {
    doc.total = 10;
    doc.stripePaymentIntentId = "pi";
    const result = await service.settlePayment("o", {
      provider: "stripe",
      reference: "pi",
      amount: 2000,
      currency: "INR",
      paymentStatus: "paid",
    });
    assert.equal(result.order.refundRequired, true);
    assert.equal(result.order.paymentStatus, "failed");
  };
  cases["expired stock releases once across repeated job runs"] = async () => {
    doc.holdUntil = new Date(0);
    doc._id = "o";
    reset.push(
      stubMethod(Order, "find", () => ({ select: () => ({ sort: () => ({ limit: async () => [doc] }) }) })),
    );
    assert.equal(await service.expireHolds(), 1);
    assert.equal(await service.expireHolds(), 0);
    assert.equal(stock, 2);
  };
  cases["authenticated job rejects missing authorization"] = async () => {
    const { GET } = await import("../src/app/api/cron/expire-holds/route");
    assert.equal((await GET(new Request("https://example.invalid"))).status, 401);
  };
  cases["customer cancellation releases a held order once"] = async () => {
    doc.user = "u";
    doc.statusHistory = [];
    await service.cancelPendingOrder("o", "u", "test");
    await assert.rejects(() => service.cancelPendingOrder("o", "u", "test"));
    assert.equal(stock, 2);
  };
  cases["legacy unfulfillable capture is quarantined"] = async () => {
    stock = 0;
    doc.inventoryState = undefined;
    const result = await paid();
    assert.equal(result.refundRequired, true);
  };
  cases["payment setup cannot overwrite a previous provider or revive a released hold"] = async () => {
    const { bindPayment } = await import("../src/lib/services/payment.service");
    let reference: string | null = null;
    reset.push(
      stubMethod(Order, "updateOne", async (query: any, update: any) => {
        assert.equal(query.inventoryState.$ne, "released");
        assert.equal(query.paymentStatus, "pending");
        assert.equal(query.stripePaymentIntentId, null);
        if (reference !== query.razorpayOrderId) return { matchedCount: 0 };
        reference = update.$set.razorpayOrderId;
        return { matchedCount: 1 };
      }),
    );
    assert.equal(await bindPayment("o", "razorpay", "first"), true);
    assert.equal(await bindPayment("o", "razorpay", "second"), false);
    assert.equal(reference, "first");
  };
  for (const [name, test] of Object.entries(cases)) {
    stock = 1;
    writes = 0;
    const line = { product: "p", variantId: "A", qty: 1 };
    doc = {
      _id: "o",
      paymentMethod: "upi",
      inventoryState: "held",
      paymentStatus: "pending",
      orderStatus: "pending",
      items: [line],
      save: async () => {
        writes++;
      },
    };
    reset.push(
      stubMethod(mongoose, "startSession", async () => ({
        withTransaction: async (fn: any) => fn(),
        endSession: async () => {},
      })),
      stubMethod(Product, "find", async () => [
        {
          id: "p",
          _id: "p",
          price: 100,
          images: ["x"],
          category: "c",
          variants: [{ _id: "A", size: "M", color: { name: "Blue" }, stock: 1, price: 100 }],
        },
      ]),
      stubMethod(User, "findById", () => ({ select: async () => ({ addresses: { id: () => ({}) } }) })),
      stubMethod(Order, "findOne", async () => null),
      stubMethod(Order, "findById", () => ({ session: async () => doc })),
      stubMethod(Order, "create", async (payload: any) => payload),
      stubMethod(Product, "updateOne", async (_q: any, u: any) => {
        stock += u.$inc["variants.$.stock"];
        return { matchedCount: 1 };
      }),
      stubMethod(Product, "findOneAndUpdate", (q: any, u: any) => ({
        select: async () => {
          const match = q.variants?.$elemMatch;
          if (match ? stock < match.stock.$gte : Math.max(stock, 5) < q["variants.stock"].$gte) return null;
          stock += u.$inc["variants.$.stock"];
          return {};
        },
      })),
    );
    try {
      await test();
      console.log("PASS", name);
    } catch (e) {
      console.error("FAIL", name, (e as Error).name);
      process.exitCode = 1;
    } finally {
      restoreAll(reset);
    }
  }
}
main().catch(() => {
  process.exitCode = 1;
});
