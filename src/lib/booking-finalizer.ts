import { revalidateTag } from "next/cache";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { availabilityBlocks, bookings } from "@/db/schema";
import { consumeCouponAtomically } from "@/lib/coupons";
import { CACHE_TAGS } from "@/lib/data";

export type FinalizePaidBookingInput = {
  bookingRef?: string;
  razorpayPaymentLinkId?: string;
  razorpayPaymentId: string;
  razorpaySignature?: string;
};

export type FinalizePaidBookingResult =
  | { found: false }
  | {
      found: true;
      alreadyPaid: boolean;
      booking: typeof bookings.$inferSelect;
      couponConsumed: boolean;
    };

/**
 * Idempotently marks a Razorpay booking as paid, consumes its single-use coupon
 * atomically, and inserts a Confirmed Hold availability block to prevent double booking.
 */
export async function finalizePaidBooking(
  db: ReturnType<typeof getDb>,
  input: FinalizePaidBookingInput
): Promise<FinalizePaidBookingResult> {
  const result = await db.transaction(async (tx) => {
    let existing: typeof bookings.$inferSelect | undefined;

    if (input.bookingRef) {
      const [row] = await tx
        .select()
        .from(bookings)
        .where(eq(bookings.bookingRef, input.bookingRef))
        .limit(1);
      existing = row;
    }

    if (!existing && input.razorpayPaymentLinkId) {
      const [row] = await tx
        .select()
        .from(bookings)
        .where(eq(bookings.razorpayPaymentLinkId, input.razorpayPaymentLinkId))
        .limit(1);
      existing = row;
    }

    if (!existing) {
      return { found: false } as const;
    }

    if (existing.paymentStatus === "paid") {
      return {
        found: true,
        alreadyPaid: true,
        booking: existing,
        couponConsumed: false,
      } as const;
    }

    let couponConsumed = false;
    if (existing.couponId) {
      couponConsumed = await consumeCouponAtomically(tx, existing.couponId);
    }

    const [block] = await tx
      .insert(availabilityBlocks)
      .values({
        startDate: existing.checkIn,
        endDate: existing.checkOut,
        status: "Confirmed Hold",
        note: `Online Razorpay Booking ${existing.bookingRef} (${existing.guestName}, ₹${existing.finalAmountInr})`,
      })
      .returning();

    const now = new Date();
    const [updated] = await tx
      .update(bookings)
      .set({
        paymentStatus: "paid",
        razorpayPaymentId: input.razorpayPaymentId || existing.razorpayPaymentId,
        razorpaySignature: input.razorpaySignature || existing.razorpaySignature,
        availabilityBlockId: block.id,
        paidAt: now,
        updatedAt: now,
      })
      .where(eq(bookings.id, existing.id))
      .returning();

    return {
      found: true,
      alreadyPaid: false,
      booking: updated,
      couponConsumed,
    } as const;
  });

  if (result.found && !result.alreadyPaid) {
    try {
      revalidateTag(CACHE_TAGS.availability, { expire: 0 });
    } catch {
      // Safe outside request lifecycle
    }
  }

  return result;
}

export async function markBookingPaymentState(
  db: ReturnType<typeof getDb>,
  paymentLinkId: string,
  state: "expired" | "cancelled" | "failed"
) {
  await db
    .update(bookings)
    .set({
      paymentStatus: state,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(bookings.razorpayPaymentLinkId, paymentLinkId),
        eq(bookings.paymentStatus, "created")
      )
    );
}

/**
 * Fetches currently active non-expired booking date ranges to combine with manual availabilityBlocks.
 */
export async function getActiveBookingHolds(db: ReturnType<typeof getDb>) {
  return db
    .select({
      id: bookings.id,
      guestPhone: bookings.guestPhone,
      checkIn: bookings.checkIn,
      checkOut: bookings.checkOut,
      expiresAt: bookings.expiresAt,
      razorpayPaymentLinkId: bookings.razorpayPaymentLinkId,
    })
    .from(bookings)
    .where(
      and(
        eq(bookings.paymentStatus, "created"),
        gt(bookings.expiresAt, new Date())
      )
    );
}
