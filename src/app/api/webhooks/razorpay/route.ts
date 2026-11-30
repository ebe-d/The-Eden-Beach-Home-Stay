import { NextResponse } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import {
  finalizePaidBooking,
  markBookingPaymentState,
} from "@/lib/booking-finalizer";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";

type RazorpayWebhookPayload = {
  event?: string;
  payload?: {
    payment_link?: {
      entity?: {
        id?: string;
        reference_id?: string;
        status?: string;
        amount_paid?: number;
        amount?: number;
      };
    };
    payment?: {
      entity?: {
        id?: string;
      };
    };
  };
};

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") || "";

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  let eventBody: RazorpayWebhookPayload;
  try {
    eventBody = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const eventName = eventBody.event || "";
  const linkEntity = eventBody.payload?.payment_link?.entity;
  const paymentEntity = eventBody.payload?.payment?.entity;

  const db = getDb();
  await ensureCmsTablesExist(db);

  if (eventName === "payment_link.paid" && linkEntity?.id) {
    await finalizePaidBooking(db, {
      bookingRef: linkEntity.reference_id,
      razorpayPaymentLinkId: linkEntity.id,
      razorpayPaymentId: paymentEntity?.id || "",
      razorpaySignature: signature,
    });
  } else if (eventName === "payment_link.expired" && linkEntity?.id) {
    await markBookingPaymentState(db, linkEntity.id, "expired");
  } else if (eventName === "payment_link.cancelled" && linkEntity?.id) {
    await markBookingPaymentState(db, linkEntity.id, "cancelled");
  }

  return NextResponse.json({ received: true });
}
