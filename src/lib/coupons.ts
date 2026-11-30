import crypto from "node:crypto";
import { and, eq, gt, lt, ne, or, sql } from "drizzle-orm";
import type { getDb } from "@/db";
import { bookings, coupons, type CouponDiscountType } from "@/db/schema";

// Unambiguous uppercase alphanumeric set (no 0/O or 1/I confusion)
const CODE_CHARSET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/**
 * Generates a unique 10% coupon code matching format like "10JDSKS" (`10` + 5 chars).
 */
export function generateCouponCodeCandidate(prefix = "10", randomLength = 5): string {
  const normalizedPrefix = prefix.replace(/[^a-zA-Z0-9]/g, "").toUpperCase() || "10";
  let suffix = "";
  for (let i = 0; i < randomLength; i++) {
    suffix += CODE_CHARSET[crypto.randomInt(0, CODE_CHARSET.length)];
  }
  return `${normalizedPrefix}${suffix}`;
}

export function normalizeCouponCode(raw: string | undefined | null): string {
  if (!raw) return "";
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export async function generateUniqueCouponCode(
  db: ReturnType<typeof getDb>,
  prefix = "10"
): Promise<string> {
  for (let attempt = 0; attempt < 15; attempt++) {
    const candidate = generateCouponCodeCandidate(prefix, attempt < 10 ? 5 : 6);
    const existing = await db
      .select({ id: coupons.id })
      .from(coupons)
      .where(eq(coupons.code, candidate))
      .limit(1);
    if (existing.length === 0) {
      return candidate;
    }
  }
  return `${prefix}${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

export function generateClaimToken(): string {
  return crypto.randomBytes(16).toString("hex");
}

export function generateBookingRef(): string {
  const datePart = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(new Date())
    .replace(/-/g, "");
  const randPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `EDEN-${datePart}-${randPart}`;
}

export type CouponValidationResult =
  | {
      valid: true;
      coupon: {
        id: number;
        code: string;
        discountType: CouponDiscountType;
        discountValue: number;
        maxUses: number;
        usedCount: number;
        expiresAt: string | null;
      };
    }
  | {
      valid: false;
      reason: string;
    };

/**
 * Validates coupon eligibility against live PostgreSQL state, including expiry,
 * approval activation, maxUses exhaustion, and active unpaid checkout locks.
 */
export async function validateCouponForUse(
  db: ReturnType<typeof getDb>,
  rawCode: string,
  options?: { excludeGuestPhone?: string }
): Promise<CouponValidationResult> {
  const code = normalizeCouponCode(rawCode);
  if (!code || code.length < 4 || code.length > 32) {
    return { valid: false, reason: "Please enter a valid coupon code." };
  }

  const [coupon] = await db
    .select()
    .from(coupons)
    .where(eq(coupons.code, code))
    .limit(1);

  if (!coupon) {
    return { valid: false, reason: "Invalid coupon code. Please verify and try again." };
  }

  if (!coupon.isActive) {
    if (coupon.source === "testimonial" && coupon.usedCount === 0) {
      return {
        valid: false,
        reason:
          "This testimonial coupon is awaiting owner verification and has not been activated yet.",
      };
    }
    return {
      valid: false,
      reason:
        coupon.usedCount >= coupon.maxUses
          ? "This coupon code has already been redeemed."
          : "This coupon code is currently inactive.",
    };
  }

  if (coupon.expiresAt && coupon.expiresAt.getTime() <= Date.now()) {
    return { valid: false, reason: "This coupon code has expired." };
  }

  if (coupon.usedCount >= coupon.maxUses) {
    return {
      valid: false,
      reason: "This single-use coupon code has already been claimed.",
    };
  }

  // Prevent concurrent double-redemption across active pending Razorpay checkouts
  const normalizedPhone = options?.excludeGuestPhone?.replace(/[^\d]/g, "");
  const pendingLockQuery = await db
    .select({
      id: bookings.id,
      guestPhone: bookings.guestPhone,
    })
    .from(bookings)
    .where(
      and(
        eq(bookings.couponId, coupon.id),
        eq(bookings.paymentStatus, "created"),
        gt(bookings.expiresAt, new Date())
      )
    );

  const otherPendingCount = pendingLockQuery.filter((b) => {
    if (!normalizedPhone) return true;
    return b.guestPhone.replace(/[^\d]/g, "") !== normalizedPhone;
  }).length;

  if (coupon.usedCount + otherPendingCount >= coupon.maxUses) {
    return {
      valid: false,
      reason:
        "This coupon is currently reserved in an active checkout session. Please try again in a few minutes if unused.",
    };
  }

  return {
    valid: true,
    coupon: {
      id: coupon.id,
      code: coupon.code,
      discountType: (coupon.discountType === "flat" ? "flat" : "percent") as CouponDiscountType,
      discountValue: coupon.discountValue,
      maxUses: coupon.maxUses,
      usedCount: coupon.usedCount,
      expiresAt: coupon.expiresAt ? coupon.expiresAt.toISOString() : null,
    },
  };
}

/**
 * Atomically consumes 1 use of a coupon inside a transaction when payment succeeds.
 * Returns true if incremented cleanly or false if coupon was already exhausted/expired.
 */
export async function consumeCouponAtomically(
  tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
  couponId: number
): Promise<boolean> {
  const now = new Date();
  const updated = await tx
    .update(coupons)
    .set({
      usedCount: sql`${coupons.usedCount} + 1`,
      isActive: sql`CASE WHEN ${coupons.usedCount} + 1 >= ${coupons.maxUses} THEN false ELSE ${coupons.isActive} END`,
      updatedAt: now,
    })
    .where(
      and(
        eq(coupons.id, couponId),
        eq(coupons.isActive, true),
        lt(coupons.usedCount, coupons.maxUses),
        or(sql`${coupons.expiresAt} IS NULL`, gt(coupons.expiresAt, now)),
        ne(coupons.maxUses, 0)
      )
    )
    .returning({ id: coupons.id });

  return updated.length > 0;
}
