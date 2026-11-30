import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { coupons, guestTestimonials } from "@/db/schema";
import { dbNotConfiguredResponse } from "@/lib/api-helpers";
import { checkRateLimit, getClientIp, recordFailedAttempt } from "@/lib/rate-limiter";

const CLAIM_LOOKUP_LIMIT = {
  maxAttempts: 20,
  windowSeconds: 10 * 60,
  blockDurationSeconds: 15 * 60,
};

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) {
    return dbNotConfiguredResponse();
  }

  const clientIp = getClientIp(request);
  const rateKey = `claim-lookup:ip:${clientIp}`;
  const rateCheck = await checkRateLimit(rateKey, CLAIM_LOOKUP_LIMIT);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Too many voucher lookup requests. Please wait a few minutes." },
      { status: 429 }
    );
  }

  const url = new URL(request.url);
  const token = url.searchParams.get("token")?.trim() || "";
  if (!/^[a-fA-F0-9]{16,64}$/.test(token)) {
    return NextResponse.json({ error: "Invalid voucher tracking token." }, { status: 400 });
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  const [testimonial] = await db
    .select()
    .from(guestTestimonials)
    .where(eq(guestTestimonials.claimToken, token))
    .limit(1);

  if (!testimonial) {
    await recordFailedAttempt(rateKey, CLAIM_LOOKUP_LIMIT);
    return NextResponse.json({ error: "Testimonial tracking link not found." }, { status: 404 });
  }

  let couponData: {
    code: string;
    discountType: string;
    discountValue: number;
    isActive: boolean;
    usedCount: number;
    maxUses: number;
    expiresAt: string | null;
  } | null = null;

  if (testimonial.status === "approved" && testimonial.couponId) {
    const [coupon] = await db
      .select()
      .from(coupons)
      .where(eq(coupons.id, testimonial.couponId))
      .limit(1);
    if (coupon) {
      couponData = {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        isActive: coupon.isActive,
        usedCount: coupon.usedCount,
        maxUses: coupon.maxUses,
        expiresAt: coupon.expiresAt ? coupon.expiresAt.toISOString() : null,
      };
    }
  }

  return NextResponse.json({
    ok: true,
    guestName: testimonial.guestName,
    status: testimonial.status,
    submittedAt: testimonial.createdAt.toISOString(),
    coupon: couponData,
  });
}
