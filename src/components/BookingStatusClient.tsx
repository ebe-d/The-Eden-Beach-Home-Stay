"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  Gift,
  Loader2,
  RefreshCw,
} from "lucide-react";

type VerifiedBookingResponse = {
  ok: boolean;
  verified: boolean;
  status?: string;
  error?: string;
  booking?: {
    bookingRef: string;
    guestName: string;
    checkIn: string;
    checkOut: string;
    nights: number;
    packageType: string;
    baseSubtotalInr: number;
    discountInr: number;
    finalAmountInr: number;
    couponCode: string;
    paymentStatus: string;
    razorpayPaymentId?: string;
    razorpayPaymentLinkUrl?: string;
    paidAt?: string | null;
  };
};

export function BookingStatusClient() {
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<VerifiedBookingResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const ref = searchParams.get("ref") || "";
  const paymentId = searchParams.get("razorpay_payment_id") || "";
  const linkId = searchParams.get("razorpay_payment_link_id") || "";
  const linkRefId = searchParams.get("razorpay_payment_link_reference_id") || "";
  const linkStatus = searchParams.get("razorpay_payment_link_status") || "";
  const signature = searchParams.get("razorpay_signature") || "";

  async function verifyNow() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/bookings/verify-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingRef: ref,
          razorpay_payment_id: paymentId,
          razorpay_payment_link_id: linkId,
          razorpay_payment_link_reference_id: linkRefId,
          razorpay_payment_link_status: linkStatus,
          razorpay_signature: signature,
        }),
      });
      const data = (await res.json()) as VerifiedBookingResponse;
      if (!res.ok) {
        setErrorMsg(data.error || "Could not verify Razorpay payment.");
      } else {
        setResult(data);
      }
    } catch {
      setErrorMsg("Network error while verifying payment status.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/bookings/verify-payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingRef: ref,
        razorpay_payment_id: paymentId,
        razorpay_payment_link_id: linkId,
        razorpay_payment_link_reference_id: linkRefId,
        razorpay_payment_link_status: linkStatus,
        razorpay_signature: signature,
      }),
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (!ok) {
          setErrorMsg(data.error || "Could not verify Razorpay payment.");
        } else {
          setResult(data as VerifiedBookingResponse);
        }
      })
      .catch(() => {
        if (!cancelled) setErrorMsg("Network error while verifying payment status.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div className="glass-card rounded-[32px] p-10 text-center max-w-xl mx-auto border border-[#C5A059]/30">
        <Loader2 className="h-8 w-8 animate-spin text-[#C5A059] mx-auto" />
        <h1 className="mt-4 font-serif text-2xl font-bold text-eden-ink">
          Verifying Razorpay Payment...
        </h1>
        <p className="mt-2 text-xs text-eden-muted">
          Validating cryptographic signature and locking your stay dates on the server.
        </p>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="glass-card rounded-[32px] p-8 text-center max-w-xl mx-auto border border-rose-500/30 space-y-4">
        <AlertCircle className="h-10 w-10 text-rose-500 mx-auto" />
        <h1 className="font-serif text-2xl font-bold text-eden-ink">
          Payment Verification Issue
        </h1>
        <p className="text-sm text-eden-muted">{errorMsg}</p>
        <div className="flex justify-center gap-3 pt-2">
          <button type="button" onClick={verifyNow} className="canva-btn-camel text-xs py-2.5 px-5">
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
            Retry Verification
          </button>
          <Link href="/book" className="canva-btn-outline-camel text-xs py-2.5 px-5">
            Back to Booking
          </Link>
        </div>
      </div>
    );
  }

  const booking = result?.booking;

  if (result?.verified && booking) {
    return (
      <div className="glass-card rounded-[32px] p-6 sm:p-10 max-w-2xl mx-auto border border-emerald-500/35 space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400 block">
            Payment Verified & Dates Confirmed
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-eden-ink">
            Booking Confirmed, {booking.guestName}!
          </h1>
          <p className="text-xs sm:text-sm text-eden-muted">
            Your private beachfront room at The Eden Beach Home Stay is reserved.
          </p>
        </div>

        <div className="rounded-2xl bg-eden-inset p-5 border border-eden-line space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-eden-muted">Booking Reference</span>
            <span className="font-mono font-bold text-eden-ink">{booking.bookingRef}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-eden-muted">Check-in → Check-out</span>
            <span className="font-semibold text-eden-ink">
              {booking.checkIn} → {booking.checkOut} ({booking.nights} night{booking.nights > 1 ? "s" : ""})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-eden-muted">Package</span>
            <span className="font-semibold text-eden-ink">{booking.packageType}</span>
          </div>
          {booking.discountInr > 0 && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
              <span>Coupon Applied ({booking.couponCode})</span>
              <span className="font-bold">−₹{booking.discountInr.toLocaleString("en-IN")}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-eden-line pt-2.5">
            <span className="font-bold text-eden-ink">Paid via Razorpay</span>
            <span className="font-serif text-xl font-bold text-[#C5A059]">
              ₹{booking.finalAmountInr.toLocaleString("en-IN")}
            </span>
          </div>
          {booking.razorpayPaymentId && (
            <div className="flex justify-between text-xs text-eden-muted">
              <span>Razorpay Payment ID</span>
              <span className="font-mono">{booking.razorpayPaymentId}</span>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[#C5A059]/10 border border-[#C5A059]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <Gift className="h-4 w-4 text-[#C5A059] shrink-0 mt-0.5" />
            <div>
              <strong className="text-eden-ink">Enjoy your upcoming stay!</strong>{" "}
              <span className="text-eden-muted">
                After your visit, upload a stay photo or video on our Testimonials page to earn 10% off your next booking.
              </span>
            </div>
          </div>
          <Link href="/testimonials" className="canva-btn-outline-camel py-2 px-4 text-xs shrink-0">
            Testimonials
          </Link>
        </div>

        <div className="flex justify-center gap-3">
          <Link href="/" className="canva-btn-camel text-xs py-2.5 px-6">
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-[32px] p-8 max-w-xl mx-auto text-center border border-amber-500/35 space-y-4">
      <CalendarCheck className="h-10 w-10 text-amber-500 mx-auto" />
      <h1 className="font-serif text-2xl font-bold text-eden-ink">
        Payment Not Completed Yet
      </h1>
      <p className="text-sm text-eden-muted">
        Status: <strong className="uppercase">{result?.status || "pending"}</strong>. If you just completed UPI/card authorization, wait a few seconds and refresh verification.
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <button type="button" onClick={verifyNow} className="canva-btn-camel text-xs py-2.5 px-5">
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
          Check Status Again
        </button>
        {booking?.razorpayPaymentLinkUrl && (
          <a
            href={booking.razorpayPaymentLinkUrl}
            className="canva-btn-outline-camel text-xs py-2.5 px-5"
          >
            Resume Razorpay Payment
          </a>
        )}
      </div>
    </div>
  );
}
