"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  Loader2,
  Save,
  ShieldCheck,
} from "lucide-react";
import type { AdminBookingItem, PublicPricingSettings } from "@/db/defaults";

export function AdminBookingsTab({
  bookings,
  pricing,
  razorpayReady,
  onChangeBookings,
  onChangePricing,
  onFeedback,
}: {
  bookings: AdminBookingItem[];
  pricing: PublicPricingSettings;
  razorpayReady: boolean;
  onChangeBookings: (next: AdminBookingItem[]) => void;
  onChangePricing: (next: PublicPricingSettings) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [formPricing, setFormPricing] = useState<PublicPricingSettings>(pricing);
  const [savingPricing, setSavingPricing] = useState(false);
  const [updatingBookingId, setUpdatingBookingId] = useState<number | null>(null);

  async function handleSavePricing(e: React.FormEvent) {
    e.preventDefault();
    setSavingPricing(true);
    try {
      const res = await fetch("/api/admin/pricing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formPricing),
      });
      const data = await res.json();
      if (!res.ok) {
        onFeedback(data.error || "Failed to save pricing.", true);
        return;
      }
      onChangePricing(data.pricing);
      setFormPricing(data.pricing);
      onFeedback("Room, child, and meal pricing saved live!");
    } catch {
      onFeedback("Network error while saving pricing.", true);
    } finally {
      setSavingPricing(false);
    }
  }

  async function handleBookingStatusChange(
    id: number,
    paymentStatus: AdminBookingItem["paymentStatus"]
  ) {
    setUpdatingBookingId(id);
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, paymentStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        onFeedback(data.error || "Failed to update booking.", true);
        return;
      }
      onChangeBookings(
        bookings.map((b) => (b.id === id ? data.booking : b))
      );
      onFeedback(`Booking ${data.booking.bookingRef} marked "${paymentStatus}".`);
    } finally {
      setUpdatingBookingId(null);
    }
  }

  return (
    <div className="space-y-8">
      {/* Integration Status Banner */}
      {razorpayReady ? (
        <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2.5">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong>Razorpay API Connected:</strong> Payment Links checkout is active. Set your Razorpay Webhook URL to{" "}
            <code>/api/webhooks/razorpay</code> for <code>payment_link.paid</code> events with{" "}
            <code>RAZORPAY_WEBHOOK_SECRET</code>.
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong>Razorpay API Keys Needed:</strong> Add <code>RAZORPAY_KEY_ID</code>,{" "}
            <code>RAZORPAY_KEY_SECRET</code>, and <code>RAZORPAY_WEBHOOK_SECRET</code> in your{" "}
            <code>.env.local</code> & AWS Amplify Environment Variables to accept live bookings on{" "}
            <code>/book</code>.
          </div>
        </div>
      )}

      {/* SECTION 1: ONLINE TARIFFS & POLICIES */}
      <section className="glass-card rounded-[28px] p-6 border border-[#C5A059]/25 space-y-5">
        <div className="border-b border-eden-line/60 pb-4">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C5A059] flex items-center gap-1.5">
            <IndianRupee className="h-3.5 w-3.5" />
            Server-Calculated Pricing Table
          </span>
          <h2 className="font-serif text-2xl font-bold text-eden-ink mt-0.5">
            Room, Meal & Child Tariffs (INR / Night)
          </h2>
          <p className="text-xs text-eden-muted mt-0.5">
            All Razorpay amounts are computed strictly on the server from these rates.
          </p>
        </div>

        <form onSubmit={handleSavePricing} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div>
              <label className="block font-bold text-eden-ink mb-1">
                1 Adult • Without Food (₹)
              </label>
              <input
                type="number"
                min={100}
                required
                value={formPricing.oneAdultRoomOnly}
                onChange={(e) =>
                  setFormPricing((p) => ({ ...p, oneAdultRoomOnly: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-sm text-eden-ink"
              />
            </div>

            <div>
              <label className="block font-bold text-eden-ink mb-1">
                1 Adult • With Food (₹)
              </label>
              <input
                type="number"
                min={100}
                required
                value={formPricing.oneAdultWithFood}
                onChange={(e) =>
                  setFormPricing((p) => ({ ...p, oneAdultWithFood: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-sm text-eden-ink"
              />
            </div>

            <div>
              <label className="block font-bold text-eden-ink mb-1">
                2 Adults • Without Food (₹)
              </label>
              <input
                type="number"
                min={100}
                required
                value={formPricing.twoAdultsRoomOnly}
                onChange={(e) =>
                  setFormPricing((p) => ({ ...p, twoAdultsRoomOnly: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-sm text-eden-ink"
              />
            </div>

            <div>
              <label className="block font-bold text-eden-ink mb-1">
                2 Adults • With Food (₹)
              </label>
              <input
                type="number"
                min={100}
                required
                value={formPricing.twoAdultsWithFood}
                onChange={(e) =>
                  setFormPricing((p) => ({ ...p, twoAdultsWithFood: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-sm text-eden-ink"
              />
            </div>

            <div>
              <label className="block font-bold text-eden-ink mb-1">
                Child (5–10y) • No Food (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={formPricing.child5To10RoomOnly}
                onChange={(e) =>
                  setFormPricing((p) => ({ ...p, child5To10RoomOnly: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-sm text-eden-ink"
              />
            </div>

            <div>
              <label className="block font-bold text-eden-ink mb-1">
                Child (5–10y) • With Food (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={formPricing.child5To10WithFood}
                onChange={(e) =>
                  setFormPricing((p) => ({ ...p, child5To10WithFood: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-sm text-eden-ink"
              />
            </div>

            <div>
              <label className="block font-bold text-eden-ink mb-1">
                Child (&lt;5y) Default Food (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={formPricing.childUnder5DefaultFood}
                onChange={(e) =>
                  setFormPricing((p) => ({
                    ...p,
                    childUnder5DefaultFood: Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-sm text-eden-ink"
              />
            </div>

            <div>
              <label className="block font-bold text-eden-ink mb-1">
                Testimonial Reward (%)
              </label>
              <input
                type="number"
                min={1}
                max={50}
                required
                value={formPricing.defaultTestimonialDiscountPercent}
                onChange={(e) =>
                  setFormPricing((p) => ({
                    ...p,
                    defaultTestimonialDiscountPercent: Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-sm text-eden-ink"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 text-xs">
            <div>
              <label className="block font-bold text-eden-ink mb-1">Food Policy Note</label>
              <input
                type="text"
                required
                value={formPricing.foodPolicyNote}
                onChange={(e) =>
                  setFormPricing((p) => ({ ...p, foodPolicyNote: e.target.value }))
                }
                className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
              />
            </div>
            <div>
              <label className="block font-bold text-eden-ink mb-1">
                Child Under 5 Policy Note
              </label>
              <input
                type="text"
                required
                value={formPricing.under5PolicyNote}
                onChange={(e) =>
                  setFormPricing((p) => ({ ...p, under5PolicyNote: e.target.value }))
                }
                className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPricing}
            className="canva-btn-camel py-2.5 px-5 text-xs inline-flex items-center gap-1.5"
          >
            {savingPricing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>Save Pricing Rules</span>
          </button>
        </form>
      </section>

      {/* SECTION 2: ONLINE RAZORPAY BOOKINGS */}
      <section className="glass-card rounded-[28px] p-6 border border-[#C5A059]/25 space-y-5">
        <div className="border-b border-eden-line/60 pb-4">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C5A059] flex items-center gap-1.5">
            <CreditCard className="h-3.5 w-3.5" />
            Razorpay Transactions
          </span>
          <h2 className="font-serif text-2xl font-bold text-eden-ink mt-0.5">
            Online Bookings ({bookings.length})
          </h2>
        </div>

        {bookings.length === 0 ? (
          <div className="rounded-2xl bg-eden-inset/60 p-8 text-center text-sm text-eden-muted">
            No online Razorpay bookings recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-eden-line text-[11px] uppercase tracking-wider text-eden-muted">
                  <th className="py-2.5 pr-4">Ref / Payment ID</th>
                  <th className="py-2.5 pr-4">Guest</th>
                  <th className="py-2.5 pr-4">Stay & Occupancy</th>
                  <th className="py-2.5 pr-4">Fare & Coupon</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-eden-line/50">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-eden-inset/40">
                    <td className="py-3 pr-4">
                      <div className="font-mono font-bold text-eden-ink">{b.bookingRef}</div>
                      {b.razorpayPaymentId && (
                        <div className="text-[10px] text-eden-muted font-mono">
                          {b.razorpayPaymentId}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-bold text-eden-ink">{b.guestName}</div>
                      <div className="text-[11px] text-eden-muted">{b.guestPhone}</div>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-eden-ink">
                        {b.checkIn} → {b.checkOut} ({b.nights}n)
                      </div>
                      <div className="text-[11px] text-eden-muted">
                        {b.adults} Adult{b.adults > 1 ? "s" : ""}
                        {b.children5To10 > 0 ? `, ${b.children5To10} (5–10y)` : ""}
                        {b.childrenUnder5 > 0 ? `, ${b.childrenUnder5} (<5y)` : ""} • {b.packageType}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-bold text-[#C5A059]">
                        ₹{b.finalAmountInr.toLocaleString("en-IN")}
                      </div>
                      {b.discountInr > 0 && (
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                          −₹{b.discountInr} ({b.couponCode})
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase inline-flex items-center gap-1 ${
                          b.paymentStatus === "paid"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : b.paymentStatus === "created"
                              ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                              : "bg-slate-500/15 text-slate-500"
                        }`}
                      >
                        {b.paymentStatus === "paid" && <CheckCircle2 className="h-3 w-3" />}
                        {b.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <select
                        disabled={updatingBookingId === b.id}
                        value={b.paymentStatus}
                        onChange={(e) =>
                          handleBookingStatusChange(
                            b.id,
                            e.target.value as AdminBookingItem["paymentStatus"]
                          )
                        }
                        className="rounded-lg border border-eden-line bg-eden-input px-2 py-1 text-[11px] text-eden-ink"
                      >
                        <option value="created">created</option>
                        <option value="paid">paid</option>
                        <option value="failed">failed</option>
                        <option value="expired">expired</option>
                        <option value="cancelled">cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
