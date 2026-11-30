import { NextResponse } from "next/server";
import { z } from "zod";
import { availabilityBlocks, PACKAGE_OPTIONS } from "@/db/schema";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { dbNotConfiguredResponse } from "@/lib/api-helpers";
import { validateCouponForUse } from "@/lib/coupons";
import { readPricingSettingsUncached } from "@/lib/data";
import { calculateStayPricing } from "@/lib/pricing";
import { getTodayIsoDate, staysOverlapBlock } from "@/lib/validation";

const quoteSchema = z
  .object({
    checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    adults: z.coerce.number().int().min(1).max(4),
    children5To10: z.coerce.number().int().min(0).max(3).default(0),
    childrenUnder5: z.coerce.number().int().min(0).max(3).default(0),
    includeUnder5Food: z.boolean().default(true),
    packageType: z.enum(PACKAGE_OPTIONS),
    couponCode: z.string().trim().max(32).optional().default(""),
  })
  .superRefine((data, ctx) => {
    const today = getTodayIsoDate();
    if (data.checkIn < today) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["checkIn"],
        message: "Check-in date cannot be in the past.",
      });
    }
    if (data.checkOut <= data.checkIn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["checkOut"],
        message: "Check-out date must be after check-in date.",
      });
    }
  });

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return dbNotConfiguredResponse();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = quoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please check stay details." },
      { status: 400 }
    );
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  try {
    const [pricingSettings, blocks] = await Promise.all([
      readPricingSettingsUncached(),
      db.select().from(availabilityBlocks),
    ]);

    const conflict = blocks.find((b) =>
      staysOverlapBlock(parsed.data.checkIn, parsed.data.checkOut, b.startDate, b.endDate)
    );

    let appliedCoupon: {
      id: number;
      code: string;
      discountType: "percent" | "flat";
      discountValue: number;
    } | null = null;
    let couponError: string | null = null;

    if (parsed.data.couponCode) {
      const check = await validateCouponForUse(db, parsed.data.couponCode);
      if (check.valid) {
        appliedCoupon = check.coupon;
      } else {
        couponError = check.reason;
      }
    }

    const breakdown = calculateStayPricing(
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
      appliedCoupon
    );

    return NextResponse.json({
      ok: true,
      available: !conflict,
      conflictMessage: conflict
        ? `Selected dates overlap with dates marked "${conflict.status}" (${conflict.startDate} to ${conflict.endDate}).`
        : null,
      breakdown,
      appliedCoupon,
      couponError,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not calculate quote.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
