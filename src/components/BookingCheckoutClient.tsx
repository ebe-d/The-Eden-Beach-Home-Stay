"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Baby,
  BedDouble,
  CalendarDays,
  CheckCircle2,
  Gift,
  Info,
  Loader2,
  ShieldCheck,
  Tag,
  UserCheck,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import type { PublicAvailabilityBlock, PublicPricingSettings } from "@/db/defaults";
import type { PackageOption } from "@/db/schema";
import { calculateStayPricing } from "@/lib/pricing";
import { buildWhatsappUrl } from "@/lib/whatsapp";
import { AvailabilityNoticeList } from "./AvailabilityNoticeList";

const noopSubscribe = () => () => {};

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function overlapsBlockClient(
  checkIn: string,
  checkOut: string,
  blockStart: string,
  blockEnd: string
): boolean {
  const effectiveEnd = blockEnd > blockStart ? blockEnd : addDaysIso(blockStart, 1);
  return checkIn < effectiveEnd && checkOut > blockStart;
}

type VerifiedCouponState = {
  id: number;
  code: string;
  discountType: "percent" | "flat";
  discountValue: number;
};

export function BookingCheckoutClient({
  pricing,
  availabilityBlocks,
  whatsappNumber,
  bookingDisclaimer,
  razorpayReady,
}: {
  pricing: PublicPricingSettings;
  availabilityBlocks: PublicAvailabilityBlock[];
  whatsappNumber: string;
  bookingDisclaimer: string;
  razorpayReady: boolean;
}) {
  const searchParams = useSearchParams();
  const today = useSyncExternalStore(noopSubscribe, getLocalTodayIso, () => "2026-11-29");

  const initialCheckIn = searchParams.get("checkIn") || addDaysIso(today, 1);
  const initialCheckOut = searchParams.get("checkOut") || addDaysIso(initialCheckIn, 1);
  const initialCoupon = (searchParams.get("coupon") || "").trim().toUpperCase();
  const paramPkg = searchParams.get("packageType");
  const initialPackage: PackageOption =
    paramPkg === "Breakfast + Lunch" || paramPkg === "Breakfast + Dinner" || paramPkg === "Room Only"
      ? paramPkg
      : "Breakfast + Dinner";
  const initialGuestsParam = Number(searchParams.get("guests") || 2);
  const initialAdults = Number.isFinite(initialGuestsParam) && initialGuestsParam === 1 ? 1 : 2;

  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [packageType, setPackageType] = useState<PackageOption>(initialPackage);
  const [adults, setAdults] = useState<number>(initialAdults);
  const [children5To10, setChildren5To10] = useState<number>(0);
  const [childrenUnder5, setChildrenUnder5] = useState<number>(0);
  const [includeUnder5Food, setIncludeUnder5Food] = useState<boolean>(true);

  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");

  // Coupon state (authoritatively checked on backend)
  const [couponInput, setCouponInput] = useState(initialCoupon);
  const [appliedCoupon, setAppliedCoupon] = useState<VerifiedCouponState | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const totalGuests = adults + children5To10 + childrenUnder5;
  const maxGuests = pricing.maxTotalGuests || 4;
  const maxAdults = pricing.maxAdults || 2;
  const remainingGuestSlots = Math.max(0, maxGuests - totalGuests);

  const dateConflict = useMemo(() => {
    if (!checkIn || !checkOut || checkOut <= checkIn) return null;
    return (
      availabilityBlocks.find((b) =>
        overlapsBlockClient(checkIn, checkOut, b.startDate, b.endDate)
      ) || null
    );
  }, [availabilityBlocks, checkIn, checkOut]);

  const breakdown = useMemo(() => {
    try {
      return calculateStayPricing(
        {
          checkIn,
          checkOut,
          adults,
          children5To10,
          childrenUnder5,
          includeUnder5Food,
          packageType,
        },
        pricing,
        appliedCoupon
      );
    } catch {
      return null;
    }
  }, [
    adults,
    appliedCoupon,
    checkIn,
    checkOut,
    children5To10,
    childrenUnder5,
    includeUnder5Food,
    packageType,
    pricing,
  ]);

  async function validateCouponOnServer(codeToCheck: string) {
    const clean = codeToCheck.trim().toUpperCase();
    if (!clean) {
      setAppliedCoupon(null);
      setCouponError("Please enter a coupon code.");
      return;
    }

    setCouponLoading(true);
    setCouponError(null);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: clean,
          checkIn,
          checkOut: checkOut > checkIn ? checkOut : addDaysIso(checkIn, 1),
          adults,
          children5To10,
          childrenUnder5,
          includeUnder5Food,
          packageType,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setAppliedCoupon(null);
        setCouponError(data.error || "Coupon code is invalid or expired.");
        return;
      }

      setAppliedCoupon(data.coupon);
      setCouponInput(data.coupon.code);
      setCouponError(null);
    } catch {
      setCouponError("Network error while verifying coupon.");
    } finally {
      setCouponLoading(false);
    }
  }

  // Auto-validate coupon from query param (?coupon=10JDSKS) without sync setState in effect
  useEffect(() => {
    if (!initialCoupon) return;
    let cancelled = false;
    fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: initialCoupon,
        checkIn: initialCheckIn,
        checkOut: initialCheckOut > initialCheckIn ? initialCheckOut : addDaysIso(initialCheckIn, 1),
        adults: initialAdults,
        children5To10: 0,
        childrenUnder5: 0,
        includeUnder5Food: true,
        packageType: initialPackage,
      }),
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (!ok || !data.valid) {
          setAppliedCoupon(null);
          setCouponError(data.error || "Coupon code is invalid or expired.");
        } else {
          setAppliedCoupon(data.coupon);
          setCouponInput(data.coupon.code);
          setCouponError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setCouponError("Could not validate coupon right now.");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleProceedToRazorpay(e: React.FormEvent) {
    e.preventDefault();
    setCheckoutError(null);

    if (!breakdown || breakdown.nights < 1) {
      setCheckoutError("Please select valid check-in and check-out dates.");
      return;
    }
    if (dateConflict) {
      setCheckoutError(
        `These dates conflict with "${dateConflict.status}" (${dateConflict.startDate} to ${dateConflict.endDate}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings/create-payment-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestName,
          guestPhone,
          guestEmail,
          checkIn,
          checkOut,
          adults,
          children5To10,
          childrenUnder5,
          includeUnder5Food,
          packageType,
          couponCode: appliedCoupon?.code || "",
          specialRequests,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.paymentUrl) {
        setCheckoutError(data.error || "Could not initialize Razorpay checkout.");
        setSubmitting(false);
        return;
      }

      // Redirect browser to official Razorpay hosted Payment Link page
      window.location.href = data.paymentUrl;
    } catch {
      setCheckoutError("Network connection error while contacting Razorpay.");
      setSubmitting(false);
    }
  }

  const whatsappFallbackHref = buildWhatsappUrl(whatsappNumber, {
    guestName: guestName || undefined,
    phone: guestPhone || undefined,
    checkIn,
    checkOut,
    guests: totalGuests,
    packageType,
  });

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Header Banner */}
      <section className="glass-card rounded-[32px] p-6 sm:p-10 border border-[#C5A059]/30">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#C5A059]/15 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.2em] text-[#C5A059]">
              <BedDouble className="h-3.5 w-3.5" />
              Direct Instant Booking • Secure Razorpay Checkout
            </span>
            <h1 className="mt-4 font-serif text-3xl sm:text-5xl font-medium tracking-tight text-eden-ink">
              Book The Eden Beachfront Stay
            </h1>
            <p className="mt-3 text-sm sm:text-base text-eden-muted leading-relaxed">
              Reserve our private beachfront room directly with transparent rates, child
              policies, and instant coupon verification—then pay securely via Razorpay.
            </p>
          </div>

          <Link
            href="/testimonials"
            className="rounded-2xl bg-eden-inset border border-[#C5A059]/30 px-4 py-3 text-xs flex items-center gap-3 hover:border-[#C5A059] transition shrink-0"
          >
            <Gift className="h-5 w-5 text-[#C5A059] shrink-0" />
            <div>
              <div className="font-bold text-eden-ink">Have a stay photo/video?</div>
              <div className="text-eden-muted">Share testimonial for 10% off coupon →</div>
            </div>
          </Link>
        </div>

        {/* Transparent Tariff Strip */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="rounded-2xl bg-eden-inset p-3.5 border border-eden-line/60">
            <div className="font-bold text-eden-ink">1 Adult (or Age 11+)</div>
            <div className="mt-1 text-eden-muted">
              Without Food: <strong className="text-eden-ink">₹{pricing.oneAdultRoomOnly}/night</strong>
            </div>
            <div className="text-eden-muted">
              With Food: <strong className="text-[#C5A059]">₹{pricing.oneAdultWithFood}/night</strong>
            </div>
          </div>

          <div className="rounded-2xl bg-eden-inset p-3.5 border border-eden-line/60">
            <div className="font-bold text-eden-ink">2 Adults (Max Base Adults)</div>
            <div className="mt-1 text-eden-muted">
              Without Food: <strong className="text-eden-ink">₹{pricing.twoAdultsRoomOnly}/night</strong>
            </div>
            <div className="text-eden-muted">
              With Food: <strong className="text-[#C5A059]">₹{pricing.twoAdultsWithFood}/night</strong>
            </div>
          </div>

          <div className="rounded-2xl bg-eden-inset p-3.5 border border-eden-line/60">
            <div className="font-bold text-eden-ink">Children (5 to 10 Years)</div>
            <div className="mt-1 text-eden-muted">
              Without Food: <strong className="text-eden-ink">+₹{pricing.child5To10RoomOnly}/night</strong>
            </div>
            <div className="text-eden-muted">
              With Food: <strong className="text-[#C5A059]">+₹{pricing.child5To10WithFood}/night</strong>
            </div>
          </div>

          <div className="rounded-2xl bg-eden-inset p-3.5 border border-eden-line/60">
            <div className="font-bold text-eden-ink">Children Below 5 Years</div>
            <div className="mt-1 text-eden-muted">
              Stay Charge: <strong className="text-emerald-600 dark:text-emerald-400">No Charge (₹0)</strong>
            </div>
            <div className="text-eden-muted">
              Default Kid Food: <strong className="text-[#C5A059]">+₹{pricing.childUnder5DefaultFood}/night</strong>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN: Booking Builder Form */}
        <form onSubmit={handleProceedToRazorpay} className="lg:col-span-7 space-y-6">
          <div className="glass-card rounded-[28px] p-5 sm:p-8 border border-[#C5A059]/25 space-y-6">
            {/* Step 1: Stay Dates */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-eden-line/60 pb-2.5">
                <CalendarDays className="h-4 w-4 text-[#C5A059]" />
                <h2 className="font-serif text-xl font-bold text-eden-ink">1. Select Stay Dates</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-eden-muted mb-1.5">
                    Check-in Date *
                  </label>
                  <input
                    type="date"
                    required
                    min={today}
                    value={checkIn}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCheckIn(val);
                      if (checkOut <= val) {
                        setCheckOut(addDaysIso(val, 1));
                      }
                    }}
                    className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2.5 text-sm text-eden-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-eden-muted mb-1.5">
                    Check-out Date *
                  </label>
                  <input
                    type="date"
                    required
                    min={checkIn ? addDaysIso(checkIn, 1) : addDaysIso(today, 1)}
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2.5 text-sm text-eden-ink"
                  />
                </div>
              </div>

              {dateConflict && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    Selected dates overlap with dates marked &ldquo;{dateConflict.status}&rdquo; (
                    {dateConflict.startDate} to {dateConflict.endDate}).
                  </span>
                </div>
              )}
            </div>

            {/* Step 2: Meal Plan */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 border-b border-eden-line/60 pb-2.5">
                <UtensilsCrossed className="h-4 w-4 text-[#C5A059]" />
                <h2 className="font-serif text-xl font-bold text-eden-ink">2. Choose Food Preference</h2>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {(
                  [
                    {
                      value: "Room Only",
                      title: "Without Food",
                      subtitle: "Room stay only",
                      priceTag: adults === 1 ? `₹${pricing.oneAdultRoomOnly}` : `₹${pricing.twoAdultsRoomOnly}`,
                    },
                    {
                      value: "Breakfast + Lunch",
                      title: "Breakfast + Lunch",
                      subtitle: "Food included",
                      priceTag: adults === 1 ? `₹${pricing.oneAdultWithFood}` : `₹${pricing.twoAdultsWithFood}`,
                    },
                    {
                      value: "Breakfast + Dinner",
                      title: "Breakfast + Dinner",
                      subtitle: "Food included",
                      priceTag: adults === 1 ? `₹${pricing.oneAdultWithFood}` : `₹${pricing.twoAdultsWithFood}`,
                    },
                  ] as const
                ).map((opt) => {
                  const selected = packageType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPackageType(opt.value)}
                      className={`text-left rounded-2xl p-3.5 border transition cursor-pointer ${
                        selected
                          ? "border-[#C5A059] bg-[#C5A059]/12 shadow-sm"
                          : "border-eden-line bg-eden-inset/60 hover:border-[#C5A059]/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-eden-ink">{opt.title}</span>
                        <span className="text-xs font-bold text-[#C5A059]">{opt.priceTag}</span>
                      </div>
                      <div className="text-[11px] text-eden-muted mt-0.5">{opt.subtitle}</div>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl bg-eden-inset/80 border border-eden-line/60 p-3 text-[11px] text-eden-muted flex items-start gap-2">
                <Info className="h-3.5 w-3.5 text-[#C5A059] shrink-0 mt-0.5" />
                <span>{pricing.foodPolicyNote}</span>
              </div>
            </div>

            {/* Step 3: Adults & Children Add-ons */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-eden-line/60 pb-2.5">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#C5A059]" />
                  <h2 className="font-serif text-xl font-bold text-eden-ink">3. Guests & Children Add-on</h2>
                </div>
                <span className="text-xs font-semibold text-[#C5A059]">
                  {totalGuests} / {maxGuests} Max Guests
                </span>
              </div>

              <div className="space-y-3">
                {/* Adults (>10 years) */}
                <div className="flex items-center justify-between rounded-2xl bg-eden-inset p-3.5 border border-eden-line/60">
                  <div>
                    <div className="text-sm font-bold text-eden-ink flex items-center gap-1.5">
                      <UserCheck className="h-4 w-4 text-[#C5A059]" />
                      Adults & Ages Above 10 Years
                    </div>
                    <p className="text-[11px] text-eden-muted">
                      Above 10 years counted at full adult rate (Max {maxAdults} online)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAdults((v) => Math.max(1, v - 1))}
                      disabled={adults <= 1}
                      className="h-8 w-8 rounded-full border border-eden-line bg-eden-surface font-bold text-eden-ink disabled:opacity-40 cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-6 text-center text-sm font-bold text-eden-ink">{adults}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setAdults((v) =>
                          v < maxAdults && remainingGuestSlots > 0 ? v + 1 : v
                        )
                      }
                      disabled={adults >= maxAdults || remainingGuestSlots <= 0}
                      className="h-8 w-8 rounded-full border border-eden-line bg-eden-surface font-bold text-eden-ink disabled:opacity-40 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Children 5-10 */}
                <div className="flex items-center justify-between rounded-2xl bg-eden-inset p-3.5 border border-eden-line/60">
                  <div>
                    <div className="text-sm font-bold text-eden-ink">Children (5 to 10 Years)</div>
                    <p className="text-[11px] text-eden-muted">
                      +₹{pricing.child5To10RoomOnly}/night without food • +₹{pricing.child5To10WithFood}/night with food
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setChildren5To10((v) => Math.max(0, v - 1))}
                      disabled={children5To10 <= 0}
                      className="h-8 w-8 rounded-full border border-eden-line bg-eden-surface font-bold text-eden-ink disabled:opacity-40 cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-6 text-center text-sm font-bold text-eden-ink">{children5To10}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setChildren5To10((v) => (remainingGuestSlots > 0 ? v + 1 : v))
                      }
                      disabled={remainingGuestSlots <= 0}
                      className="h-8 w-8 rounded-full border border-eden-line bg-eden-surface font-bold text-eden-ink disabled:opacity-40 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Children <5 */}
                <div className="rounded-2xl bg-eden-inset p-3.5 border border-eden-line/60 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-bold text-eden-ink flex items-center gap-1.5">
                        <Baby className="h-4 w-4 text-[#C5A059]" />
                        Children Below 5 Years
                      </div>
                      <p className="text-[11px] text-eden-muted">
                        Stay Free (₹0) • Default kid food ₹{pricing.childUnder5DefaultFood}/night when dining with food
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setChildrenUnder5((v) => Math.max(0, v - 1))}
                        disabled={childrenUnder5 <= 0}
                        className="h-8 w-8 rounded-full border border-eden-line bg-eden-surface font-bold text-eden-ink disabled:opacity-40 cursor-pointer"
                      >
                        −
                      </button>
                      <span className="w-6 text-center text-sm font-bold text-eden-ink">{childrenUnder5}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setChildrenUnder5((v) => (remainingGuestSlots > 0 ? v + 1 : v))
                        }
                        disabled={remainingGuestSlots <= 0}
                        className="h-8 w-8 rounded-full border border-eden-line bg-eden-surface font-bold text-eden-ink disabled:opacity-40 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {childrenUnder5 > 0 && packageType !== "Room Only" && (
                    <label className="flex items-center gap-2 pt-1 text-xs font-semibold text-eden-ink cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeUnder5Food}
                        onChange={(e) => setIncludeUnder5Food(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#C5A059]"
                      />
                      <span>
                        Include default child food (+₹{pricing.childUnder5DefaultFood}/night per child under 5)
                      </span>
                    </label>
                  )}

                  {childrenUnder5 > 0 && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl p-2.5 leading-relaxed">
                      {pricing.under5PolicyNote}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Step 4: Guest Contact Info */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-eden-line/60 pb-2.5">
                <ShieldCheck className="h-4 w-4 text-[#C5A059]" />
                <h2 className="font-serif text-xl font-bold text-eden-ink">4. Guest Details</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-eden-muted mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Primary guest name"
                    className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2.5 text-sm text-eden-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-eden-muted mb-1.5">
                    Phone / WhatsApp Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2.5 text-sm text-eden-ink"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-eden-muted mb-1.5">
                    Email for Payment Receipt (Optional)
                  </label>
                  <input
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="guest@example.com"
                    className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2.5 text-sm text-eden-ink"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-eden-muted mb-1.5">
                    Meal / Arrival / Child Dietary Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    placeholder="Inform 1 day prior for any special child meal requests or estimated arrival time..."
                    className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2.5 text-sm text-eden-ink resize-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Availability Notice below form */}
          <AvailabilityNoticeList blocks={availabilityBlocks} />
        </form>

        {/* RIGHT COLUMN: Sticky Coupon + Price Summary + Razorpay Checkout */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
          <div className="glass-card rounded-[28px] p-5 sm:p-7 border border-[#C5A059]/35 space-y-5 shadow-xl">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C5A059]">
                Server-Verified Summary
              </span>
              <h2 className="font-serif text-2xl font-bold text-eden-ink mt-0.5">
                Fare Breakdown & Coupon
              </h2>
            </div>

            {/* Coupon Box */}
            <div className="rounded-2xl bg-eden-inset p-4 border border-[#C5A059]/25 space-y-2.5">
              <label className="text-xs font-bold uppercase tracking-wider text-eden-ink flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-[#C5A059]" />
                Apply Discount Coupon Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="e.g. 10JDSKS"
                  disabled={Boolean(appliedCoupon)}
                  className="flex-1 rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs font-mono uppercase tracking-wider text-eden-ink disabled:opacity-70"
                />
                {appliedCoupon ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponInput("");
                      setCouponError(null);
                    }}
                    className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-500 flex items-center gap-1 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    Remove
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => validateCouponOnServer(couponInput)}
                    disabled={couponLoading || !couponInput.trim()}
                    className="canva-btn-camel py-2 px-4 text-xs shrink-0"
                  >
                    {couponLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Apply"}
                  </button>
                )}
              </div>

              {appliedCoupon && (
                <div className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {appliedCoupon.code} verified ({appliedCoupon.discountType === "percent" ? `${appliedCoupon.discountValue}% off` : `₹${appliedCoupon.discountValue} off`})
                  </span>
                </div>
              )}

              {couponError && (
                <div className="text-xs text-rose-500 flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{couponError}</span>
                </div>
              )}
            </div>

            {/* Itemized Breakdown */}
            {breakdown ? (
              <div className="space-y-2.5 text-sm border-t border-eden-line/60 pt-4">
                <div className="flex justify-between text-eden-muted">
                  <span>
                    {adults} Adult{adults > 1 ? "s" : ""} ({packageType}) × ₹{breakdown.adultNightlyRate}/night
                  </span>
                  <span className="font-semibold text-eden-ink">
                    ₹{(breakdown.adultNightlyRate * breakdown.nights).toLocaleString("en-IN")}
                  </span>
                </div>

                {children5To10 > 0 && (
                  <div className="flex justify-between text-eden-muted">
                    <span>
                      {children5To10} Child (5–10 yrs) × ₹
                      {breakdown.withFood ? pricing.child5To10WithFood : pricing.child5To10RoomOnly}/night
                    </span>
                    <span className="font-semibold text-eden-ink">
                      ₹{(breakdown.child5To10NightlyTotal * breakdown.nights).toLocaleString("en-IN")}
                    </span>
                  </div>
                )}

                {childrenUnder5 > 0 && (
                  <div className="flex justify-between text-eden-muted">
                    <span>
                      {childrenUnder5} Child (&lt;5 yrs){" "}
                      {breakdown.includeUnder5Food ? "(default food)" : "(free stay)"}
                    </span>
                    <span className="font-semibold text-eden-ink">
                      ₹{(breakdown.childUnder5NightlyTotal * breakdown.nights).toLocaleString("en-IN")}
                    </span>
                  </div>
                )}

                <div className="flex justify-between text-xs text-eden-muted pt-1">
                  <span>Duration</span>
                  <span>
                    {breakdown.nights} Night{breakdown.nights > 1 ? "s" : ""} ({checkIn} → {checkOut})
                  </span>
                </div>

                <div className="flex justify-between border-t border-eden-line/60 pt-2.5 text-eden-ink">
                  <span>Stay Subtotal</span>
                  <span className="font-semibold">₹{breakdown.baseSubtotalInr.toLocaleString("en-IN")}</span>
                </div>

                {breakdown.discountInr > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                    <span>Coupon Discount ({appliedCoupon?.code})</span>
                    <span>−₹{breakdown.discountInr.toLocaleString("en-IN")}</span>
                  </div>
                )}

                <div className="flex justify-between items-baseline border-t border-[#C5A059]/30 pt-3">
                  <span className="font-serif text-lg font-bold text-eden-ink">Total Payable</span>
                  <span className="font-serif text-3xl font-bold text-[#C5A059]">
                    ₹{breakdown.finalAmountInr.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-xs text-rose-500">Select valid check-in and check-out dates to see total.</div>
            )}

            {checkoutError && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-600 dark:text-rose-400 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{checkoutError}</span>
              </div>
            )}

            {!razorpayReady && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-700 dark:text-amber-300">
                Online Razorpay keys are not connected yet. Add <code>RAZORPAY_KEY_ID</code> &{" "}
                <code>RAZORPAY_KEY_SECRET</code> to enable live payment redirects.
              </div>
            )}

            <button
              type="button"
              onClick={handleProceedToRazorpay}
              disabled={submitting || !breakdown || Boolean(dateConflict)}
              className="w-full canva-btn-camel py-3.5 text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creating Secure Razorpay Link...</span>
                </>
              ) : (
                <>
                  <span>
                    Proceed to Razorpay (₹{breakdown?.finalAmountInr.toLocaleString("en-IN") || "—"})
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>

            <a
              href={whatsappFallbackHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full rounded-full border border-eden-line bg-eden-inset py-2.5 px-4 text-xs font-semibold text-eden-ink text-center block hover:border-[#C5A059] transition"
            >
              3+ Adults or Extra Meals? Chat on WhatsApp
            </a>

            <p className="text-[11px] text-center text-eden-muted leading-relaxed">
              {bookingDisclaimer} Pricing and coupons are verified strictly on the server before creating your Razorpay Payment Link.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
