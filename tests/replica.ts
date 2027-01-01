import assert from "node:assert/strict";
import mongoose from "mongoose";
import { Product } from "../src/lib/models/Product";
import { Order } from "../src/lib/models/Order";
import { User } from "../src/lib/models/User";
import { applyOrderInventoryDeductions } from "../src/lib/route-utils";
import { createOrderForUser, expireHolds, settlePayment } from "../src/lib/services/order.service";

async function main() {
  const id = () => new mongoose.Types.ObjectId();
  // Fixed loopback host, fresh database per run. Never use a store connection.
  if (process.env.MONGODB_URI) throw Error("Unexpected database configuration");
  await mongoose.connect("mongodb://127.0.0.1:27017/test_" + id() + "?replicaSet=rs0");
  await Promise.all([Order.init(), Product.init(), User.init()]);
  const product = id(),
    a = id(),
    b = id(),
    address = id(),
    buyers = [id(), id()];
  await Product.collection.insertOne({
    _id: product,
    title: "Test",
    slug: "test",
    price: 100,
    discountPrice: 100,
    images: ["/test"],
    seller: id(),
    category: id(),
    isPublished: true,
    totalSold: 0,
    totalStock: 5,
    variants: [
      { _id: a, size: "M", color: { name: "Blue", hex: "#002244" }, stock: 0, price: 100, isActive: true },
      { _id: b, size: "L", color: { name: "Blue", hex: "#002244" }, stock: 5, price: 100, isActive: true },
    ],
  });
  const line = { product: String(product), variantId: String(a), qty: 1 };
  await assert.rejects(() => applyOrderInventoryDeductions([line]), /Insufficient/);
  const stocks = async () =>
    (await Product.findById(product)).variants.map((v: { stock: number }) => v.stock);
  assert.deepEqual(await stocks(), [0, 5]);
  console.log("PASS replica sold-out A leaves B at five");
  await Product.updateOne({ _id: product }, { $set: { "variants.0.stock": 1, totalStock: 6 } });
  for (const buyer of buyers)
    await User.collection.insertOne({
      _id: buyer,
      email: buyer + "@example.invalid",
      addresses: [
        {
          _id: address,
          label: "home",
          street: "Test",
          city: "Mumbai",
          state: "MH",
          pincode: "400001",
          country: "India",
        },
      ],
    });
  const results = await Promise.allSettled(
    buyers.map((user) =>
      createOrderForUser(
        String(user),
        null,
        {
          paymentMethod: "upi",
          shippingAddressId: String(address),
          items: [{ productId: String(product), variantId: String(a), qty: 1 }],
        },
        { shippingResolver: async () => ({ fee: 0, label: "free", reason: "test" }) },
      ),
    ),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(await Order.countDocuments(), 1);
  assert.deepEqual(await stocks(), [0, 5]);
  console.log("PASS replica two buyers one unit with rollback");
  const order = await Order.findOne();
  assert.equal(await expireHolds(), 0);
  await Order.updateOne({ _id: order._id }, { $set: { holdUntil: new Date(0) } });
  await Promise.all([expireHolds(), expireHolds()]);
  assert.deepEqual(await stocks(), [1, 5]);
  assert.equal(await expireHolds(), 0);
  const event = { paymentStatus: "paid" as const, razorpayPaymentId: "pay_test" };
  const result = await settlePayment(order.id, event);
  assert.equal(result.order.refundRequired, true);
  assert.equal((await settlePayment(order.id, event)).changed, false);
  assert.deepEqual(await stocks(), [1, 5]);
  console.log("PASS replica expiry race and duplicate late capture");
}
main()
  .catch((error) => {
    console.error("Replica assertion failed", error.name, error.code);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
