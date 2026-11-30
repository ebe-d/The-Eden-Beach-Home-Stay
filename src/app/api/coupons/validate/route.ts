import { NextResponse } from "next/server";
import { z } from "zod";
import { PACKAGE_OPTIONS } from "@/db/schema";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { dbNotConfiguredResponse } from "@/lib/api-helpers";
import { validateCouponForUse } from "@/lib/coupons";
import { readPricingSettingsUncached } from "@/lib/data";
import { calculateStayPricing } from "@/lib/pricing";
import {
  checkRateLimit,
  getClientIp,
  recordFailedAttempt,
} from "@/lib/rate-limiter";

const validateRequestSchema = z.object({
  code: z.string().trim().min(1, "Enter a coupon code.").max(32),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  adults: z.coerce.number().int().min(1).max(4),
  children5To10: z.coerce.number().int().min(0).max(3).default(0),
  childrenUnder5: z.coerce.number().int().min(0).max(3).default(0),
  includeUnder5Food: z.boolean().default(true),
  packageType: z.enum(PACKAGE_OPTIONS),
});

const COUPON_CHECK_RATE_LIMIT = {
  maxAttempts: 15,
  windowSeconds: 10 * 60,
  blockDurationSeconds: 15 * 60,
};

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return dbNotConfiguredResponse();
  }

  const clientIp = getClientIp(request);
  const rateKey = `coupon-validate:ip:${clientIp}`;
  const rateCheck = await checkRateLimit(rateKey, COUPON_CHECK_RATE_LIMIT);
  if (!rateCheck.allowed) {
    const minutes = Math.ceil((rateCheck.retryAfterSeconds || 60) / 60);
    return NextResponse.json(
      {
        error: `Too many coupon attempts. Please wait ${minutes} minute${minutes > 1 ? "s" : ""} before trying again.`,
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = validateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid stay parameters for coupon check." },
      { status: 400 }
    );
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  try {
    const pricingSettings = await readPricingSettingsUncached();
    const couponCheck = await validateCouponForUse(db, parsed.data.code);

    if (!couponCheck.valid) {
      await recordFailedAttempt(rateKey, COUPON_CHECK_RATE_LIMIT);
      return NextResponse.json(
        { valid: false, error: couponCheck.reason },
        { status: 400 }
      );
    }

    const pricing = calculateStayPricing(
      {
        checkIn: parsed.data.checkIn,
        checkOut: parsed.data.checkOut,
        adults: parsed.data.adults,
        children5To10: parsed.data.children5To10,
        childrenUnder5: parsed.data.childrenUnder5,
        includeUnder5Food: parsed.data.includeUnder5Food,
        packageType: parsed.data.packageType,
      },
      pricingSettings,
      couponCheck.coupon
    );

    return NextResponse.json({
      valid: true,
      coupon: couponCheck.coupon,
      pricing,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not validate coupon.";
    return NextResponse.json({ valid: false, error: msg }, { status: 400 });
  }
}
