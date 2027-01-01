import { createHmac, timingSafeEqual } from "node:crypto";

export function signed(body: string | Buffer, secret?: string, signature?: string | null) {
  if (!secret || !signature || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  const digest = createHmac("sha256", secret).update(body).digest();
  return timingSafeEqual(digest, Buffer.from(signature, "hex"));
}

export function matchesTotal(total: number, amount: number, currency: string) {
  return (
    Number.isSafeInteger(amount) && amount === Math.round(total * 100) && currency?.toUpperCase() === "INR"
  );
}
