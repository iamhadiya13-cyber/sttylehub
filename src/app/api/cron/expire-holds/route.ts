import { timingSafeEqual } from "node:crypto";
import { connectDB } from "@/lib/db";
import { expireHolds } from "@/lib/services/order.service";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  if (!secret || header.length !== expected.length || !timingSafeEqual(header, expected))
    return new Response(null, { status: 401 });
  try {
    await connectDB();
    return Response.json({ released: await expireHolds() });
  } catch {
    console.error("HOLD_EXPIRATION_FAILED");
    return Response.json({ message: "Release failed" }, { status: 500 });
  }
}
