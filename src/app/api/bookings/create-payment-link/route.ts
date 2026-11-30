import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { availabilityBlocks, bookings } from "@/db/schema";
import { dbNotConfiguredResponse } from "@/lib/api-helpers";
import { getActiveBookingHolds } from "@/lib/booking-finalizer";
import { generateBookingRef, validateCouponForUse } from "@/lib/coupons";
import { readPricingSettingsUncached } from "@/lib/data";
import { calculateStayPricing } from "@/lib/pricing";
import {
  checkRateLimit,
  getClientIp,
  recordFailedAttempt,
} from "@/lib/rate-limiter";
import {
  cancelRazorpayPaymentLink,
  createRazorpayPaymentLink,
  isRazorpayConfigured,
} from "@/lib/razorpay";
import { getSiteBaseUrl } from "@/lib/seo";
import { bookingCheckoutSchema, staysOverlapBlock } from "@/lib/validation";

const CHECKOUT_RATE_LIMIT = {
  maxAttempts: 10,
  windowSeconds: 15 * 60,
  blockDurationSeconds: 15 * 60,
};

function resolveCallbackBaseUrl(request: Request): string {
  const configured = getSiteBaseUrl();
  if (configured && !configured.includes("localhost")) {
    return configured;
  }

  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`.replace(/\/+$/, "");
  }

  const host = request.headers.get("host");
  if (host) {
    const proto = host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https";
    return `${proto}://${host}`.replace(/\/+$/, "");
  }

  return configured;
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return dbNotConfiguredResponse();
  }

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      {
        error:
          "Online Razorpay payments are being finalized right now (missing RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET). Please message us on WhatsApp to confirm your dates.",
      },
      { status: 503 }
    );
  }

  const clientIp = getClientIp(request);
  const rateKey = `checkout:ip:${clientIp}`;
  const rateCheck = await checkRateLimit(rateKey, CHECKOUT_RATE_LIMIT);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Too many booking attempts. Please wait a few minutes and try again." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = bookingCheckoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please verify your booking details." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const db = getDb();
  await ensureCmsTablesExist(db);

  try {
    const pricingSettings = await readPricingSettingsUncached();

    let appliedCoupon: {
      id: number;
      code: string;
      discountType: "percent" | "flat";
      discountValue: number;
    } | null = null;

    if (data.couponCode) {
      const couponCheck = await validateCouponForUse(db, data.couponCode, {
        excludeGuestPhone: data.guestPhone,
      });
      if (!couponCheck.valid) {
        await recordFailedAttempt(rateKey, CHECKOUT_RATE_LIMIT);
        return NextResponse.json({ error: couponCheck.reason }, { status: 400 });
      }
      appliedCoupon = couponCheck.coupon;
    }

    const breakdown = calculateStayPricing(
      {
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        adults: data.adults,
        children5To10: data.children5To10,
        childrenUnder5: data.childrenUnder5,
        includeUnder5Food: data.includeUnder5Food,
        packageType: data.packageType,
      },
      pricingSettings,
      appliedCoupon
    );

    const normalizedGuestPhone = data.guestPhone.replace(/[^\d]/g, "");
    const holdExpiry = new Date(Date.now() + 20 * 60 * 1000); // 20-minute lock
    const bookingRef = generateBookingRef();
    const linksToCancel: string[] = [];

    const createdBooking = await db.transaction(async (tx) => {
      const [blocks, activeHolds] = await Promise.all([
        tx.select().from(availabilityBlocks),
        getActiveBookingHolds(tx as unknown as ReturnType<typeof getDb>),
      ]);

      const manualConflict = blocks.find((b) =>
        staysOverlapBlock(data.checkIn, data.checkOut, b.startDate, b.endDate)
      );
      if (manualConflict) {
        throw new Error(
          `Requested dates (${data.checkIn} to ${data.checkOut}) overlap with dates marked "${manualConflict.status}". Please choose other dates.`
        );
      }

      for (const hold of activeHolds) {
        if (!staysOverlapBlock(data.checkIn, data.checkOut, hold.checkIn, hold.checkOut)) {
          continue;
        }
        const sameGuestRetry =
          hold.guestPhone.replace(/[^\d]/g, "") === normalizedGuestPhone;
        if (sameGuestRetry) {
          // Cancel superseded unpaid hold so the guest can cleanly retry checkout
          await tx
            .update(bookings)
            .set({ paymentStatus: "cancelled", updatedAt: new Date() })
            .where(eq(bookings.id, hold.id));
          if (hold.razorpayPaymentLinkId) {
            linksToCancel.push(hold.razorpayPaymentLinkId);
          }
        } else {
          throw new Error(
            "Another guest is currently completing payment for overlapping dates. Please retry in a few minutes or message us on WhatsApp."
          );
        }
      }

      const [inserted] = await tx
        .insert(bookings)
        .values({
          bookingRef,
          guestName: data.guestName,
          guestPhone: data.guestPhone,
          guestEmail: data.guestEmail,
          specialRequests: data.specialRequests,
          checkIn: data.checkIn,
          checkOut: data.checkOut,
          nights: breakdown.nights,
          adults: breakdown.adults,
          children5To10: breakdown.children5To10,
          childrenUnder5: breakdown.childrenUnder5,
          includeUnder5Food: breakdown.includeUnder5Food,
          packageType: data.packageType,
          baseSubtotalInr: breakdown.baseSubtotalInr,
          discountInr: breakdown.discountInr,
          finalAmountInr: breakdown.finalAmountInr,
          finalAmountPaise: breakdown.finalAmountPaise,
          couponId: appliedCoupon?.id ?? null,
          couponCode: appliedCoupon?.code ?? "",
          paymentStatus: "created",
          expiresAt: holdExpiry,
        })
        .returning();

      return inserted;
    });

    // Best-effort cancel superseded Razorpay links outside DB transaction
    for (const oldLinkId of linksToCancel) {
      await cancelRazorpayPaymentLink(oldLinkId);
    }

    const baseUrl = resolveCallbackBaseUrl(request);
    const callbackUrl = `${baseUrl}/book/status?ref=${encodeURIComponent(bookingRef)}`;

    try {
      const paymentLink = await createRazorpayPaymentLink({
        amountPaise: breakdown.finalAmountPaise,
        bookingRef,
        description: `The Eden Beach Homestay (${data.checkIn} to ${data.checkOut}, ${breakdown.nights} night${breakdown.nights > 1 ? "s" : ""})`,
        customerName: data.guestName,
        customerPhone: data.guestPhone,
        customerEmail: data.guestEmail || undefined,
        callbackUrl,
        expireAtUnixSeconds: Math.floor(holdExpiry.getTime() / 1000),
        notes: {
          bookingRef,
          checkIn: data.checkIn,
          checkOut: data.checkOut,
          packageType: data.packageType,
          couponCode: appliedCoupon?.code || "",
        },
      });

      await db
        .update(bookings)
        .set({
          razorpayPaymentLinkId: paymentLink.id,
          razorpayPaymentLinkUrl: paymentLink.short_url,
          updatedAt: new Date(),
        })
        .where(eq(bookings.id, createdBooking.id));

      await recordFailedAttempt(rateKey, CHECKOUT_RATE_LIMIT);

      return NextResponse.json({
        ok: true,
        bookingRef,
        paymentUrl: paymentLink.short_url,
        amountInr: breakdown.finalAmountInr,
      });
    } catch (rzpErr) {
      await db
        .update(bookings)
        .set({ paymentStatus: "failed", updatedAt: new Date() })
        .where(eq(bookings.id, createdBooking.id));

      const msg =
        rzpErr instanceof Error ? rzpErr.message : "Could not initialize Razorpay checkout.";
      return NextResponse.json({ error: msg }, { status: 502 });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not create booking checkout.";
    const status = message.includes("overlap") || message.includes("currently completing") ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
