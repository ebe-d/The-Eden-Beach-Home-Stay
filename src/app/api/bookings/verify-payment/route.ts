import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { bookings } from "@/db/schema";
import { dbNotConfiguredResponse } from "@/lib/api-helpers";
import { finalizePaidBooking } from "@/lib/booking-finalizer";
import {
  fetchRazorpayPaymentLink,
  isRazorpayConfigured,
  verifyPaymentLinkCallbackSignature,
} from "@/lib/razorpay";

const verifySchema = z.object({
  bookingRef: z.string().trim().max(64).optional().default(""),
  razorpay_payment_id: z.string().trim().max(100).optional().default(""),
  razorpay_payment_link_id: z.string().trim().max(100).optional().default(""),
  razorpay_payment_link_reference_id: z.string().trim().max(100).optional().default(""),
  razorpay_payment_link_status: z.string().trim().max(50).optional().default(""),
  razorpay_signature: z.string().trim().max(200).optional().default(""),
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

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Malformed callback payload." }, { status: 400 });
  }

  const data = parsed.data;
  const ref = data.bookingRef || data.razorpay_payment_link_reference_id;
  if (!ref && !data.razorpay_payment_link_id) {
    return NextResponse.json(
      { error: "Missing booking reference or payment link ID." },
      { status: 400 }
    );
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  // Check if webhook already finalized this booking
  const [existing] = ref
    ? await db.select().from(bookings).where(eq(bookings.bookingRef, ref)).limit(1)
    : await db
        .select()
        .from(bookings)
        .where(eq(bookings.razorpayPaymentLinkId, data.razorpay_payment_link_id))
        .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Booking reference not found." }, { status: 404 });
  }

  if (existing.paymentStatus === "paid") {
    return NextResponse.json({
      ok: true,
      verified: true,
      booking: {
        bookingRef: existing.bookingRef,
        guestName: existing.guestName,
        checkIn: existing.checkIn,
        checkOut: existing.checkOut,
        nights: existing.nights,
        packageType: existing.packageType,
        baseSubtotalInr: existing.baseSubtotalInr,
        discountInr: existing.discountInr,
        finalAmountInr: existing.finalAmountInr,
        couponCode: existing.couponCode,
        paymentStatus: existing.paymentStatus,
        razorpayPaymentId: existing.razorpayPaymentId,
        paidAt: existing.paidAt?.toISOString() ?? null,
      },
    });
  }

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { error: "Razorpay keys are not configured on the server." },
      { status: 503 }
    );
  }

  const hasCallbackParams =
    Boolean(data.razorpay_payment_id) &&
    Boolean(data.razorpay_payment_link_id) &&
    Boolean(data.razorpay_signature);

  if (hasCallbackParams) {
    const signatureOk = verifyPaymentLinkCallbackSignature({
      razorpay_payment_link_id: data.razorpay_payment_link_id,
      razorpay_payment_link_reference_id: data.razorpay_payment_link_reference_id,
      razorpay_payment_link_status: data.razorpay_payment_link_status,
      razorpay_payment_id: data.razorpay_payment_id,
      razorpay_signature: data.razorpay_signature,
    });

    if (!signatureOk) {
      return NextResponse.json(
        { error: "Payment signature verification failed." },
        { status: 400 }
      );
    }

    // Cross-check payment link status and paid amount directly with Razorpay REST API
    const remoteLink = await fetchRazorpayPaymentLink(data.razorpay_payment_link_id);
    if (
      remoteLink.status !== "paid" ||
      (remoteLink.amount_paid ?? remoteLink.amount) < existing.finalAmountPaise
    ) {
      return NextResponse.json(
        {
          ok: true,
          verified: false,
          status: remoteLink.status,
          error: "Payment has not completed full settlement on Razorpay yet.",
        },
        { status: 200 }
      );
    }

    const finalized = await finalizePaidBooking(db, {
      bookingRef: existing.bookingRef,
      razorpayPaymentLinkId: data.razorpay_payment_link_id,
      razorpayPaymentId: data.razorpay_payment_id,
      razorpaySignature: data.razorpay_signature,
    });

    if (!finalized.found) {
      return NextResponse.json({ error: "Booking vanished." }, { status: 404 });
    }

    const b = finalized.booking;
    return NextResponse.json({
      ok: true,
      verified: true,
      booking: {
        bookingRef: b.bookingRef,
        guestName: b.guestName,
        checkIn: b.checkIn,
        checkOut: b.checkOut,
        nights: b.nights,
        packageType: b.packageType,
        baseSubtotalInr: b.baseSubtotalInr,
        discountInr: b.discountInr,
        finalAmountInr: b.finalAmountInr,
        couponCode: b.couponCode,
        paymentStatus: b.paymentStatus,
        razorpayPaymentId: b.razorpayPaymentId,
        paidAt: b.paidAt?.toISOString() ?? null,
      },
    });
  }

  // Fallback poll: check Razorpay server state directly if user landed on /book/status?ref=...
  if (existing.razorpayPaymentLinkId) {
    try {
      const remoteLink = await fetchRazorpayPaymentLink(existing.razorpayPaymentLinkId);
      if (
        remoteLink.status === "paid" &&
        (remoteLink.amount_paid ?? remoteLink.amount) >= existing.finalAmountPaise
      ) {
        const finalized = await finalizePaidBooking(db, {
          bookingRef: existing.bookingRef,
          razorpayPaymentLinkId: existing.razorpayPaymentLinkId,
          razorpayPaymentId: existing.razorpayPaymentId || "verified_via_poll",
        });
        if (finalized.found) {
          const b = finalized.booking;
          return NextResponse.json({
            ok: true,
            verified: true,
            booking: {
              bookingRef: b.bookingRef,
              guestName: b.guestName,
              checkIn: b.checkIn,
              checkOut: b.checkOut,
              nights: b.nights,
              packageType: b.packageType,
              baseSubtotalInr: b.baseSubtotalInr,
              discountInr: b.discountInr,
              finalAmountInr: b.finalAmountInr,
              couponCode: b.couponCode,
              paymentStatus: b.paymentStatus,
              razorpayPaymentId: b.razorpayPaymentId,
              paidAt: b.paidAt?.toISOString() ?? null,
            },
          });
        }
      }
    } catch {
      // Return non-fatal pending status
    }
  }

  return NextResponse.json({
    ok: true,
    verified: false,
    status: existing.paymentStatus,
    booking: {
      bookingRef: existing.bookingRef,
      guestName: existing.guestName,
      checkIn: existing.checkIn,
      checkOut: existing.checkOut,
      nights: existing.nights,
      packageType: existing.packageType,
      baseSubtotalInr: existing.baseSubtotalInr,
      discountInr: existing.discountInr,
      finalAmountInr: existing.finalAmountInr,
      couponCode: existing.couponCode,
      paymentStatus: existing.paymentStatus,
      razorpayPaymentLinkUrl: existing.razorpayPaymentLinkUrl,
    },
  });
}
