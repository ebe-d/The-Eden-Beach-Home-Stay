"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Film,
  Gift,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  Star,
  Ticket,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import type { AdminCouponItem, AdminTestimonialItem } from "@/db/defaults";

type CouponFormState = {
  id?: number;
  code: string;
  discountType: "percent" | "flat";
  discountValue: number;
  maxUses: number;
  isActive: boolean;
  expiresAtLocal: string;
  assignedGuestName: string;
  assignedGuestPhone: string;
  notes: string;
};

const EMPTY_COUPON_FORM: CouponFormState = {
  code: "",
  discountType: "percent",
  discountValue: 10,
  maxUses: 1,
  isActive: true,
  expiresAtLocal: "",
  assignedGuestName: "",
  assignedGuestPhone: "",
  notes: "",
};

function toLocalDatetimeInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function buildGuestCouponWhatsappUrl(
  guestPhone: string,
  guestName: string,
  couponCode: string
): string {
  const digits = guestPhone.replace(/[^\d]/g, "");
  const formattedPhone = digits.length === 10 ? `91${digits}` : digits;
  const text = `Hi ${guestName}! Thank you for sharing your testimonial with The Eden Beach Home Stay. Your testimonial is verified and live! Here is your personal 10% discount coupon: ${couponCode} (valid until claimed for your booking at https://www.theedenbeachhomestay.com/book).`;
  return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`;
}

export function AdminTestimonialsTab({
  testimonials,
  coupons,
  cloudinaryReady,
  onChangeTestimonials,
  onChangeCoupons,
  onFeedback,
}: {
  testimonials: AdminTestimonialItem[];
  coupons: AdminCouponItem[];
  cloudinaryReady: boolean;
  onChangeTestimonials: (next: AdminTestimonialItem[]) => void;
  onChangeCoupons: (next: AdminCouponItem[]) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [busyTestimonialId, setBusyTestimonialId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Coupon CRUD state
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [couponForm, setCouponForm] = useState<CouponFormState>(EMPTY_COUPON_FORM);
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [deletingCouponId, setDeletingCouponId] = useState<number | null>(null);
  const [couponSearch, setCouponSearch] = useState("");
  const [nowMs] = useState(() => Date.now());

  const pendingCount = useMemo(
    () => testimonials.filter((t) => t.status === "pending").length,
    [testimonials]
  );

  const filteredTestimonials = useMemo(() => {
    if (statusFilter === "all") return testimonials;
    return testimonials.filter((t) => t.status === statusFilter);
  }, [testimonials, statusFilter]);

  const filteredCoupons = useMemo(() => {
    const q = couponSearch.trim().toUpperCase();
    if (!q) return coupons;
    return coupons.filter(
      (c) =>
        c.code.toUpperCase().includes(q) ||
        c.assignedGuestName.toUpperCase().includes(q) ||
        c.notes.toUpperCase().includes(q)
    );
  }, [coupons, couponSearch]);

  async function refreshCouponsFromServer() {
    try {
      const res = await fetch("/api/admin/coupons", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.coupons)) {
          onChangeCoupons(data.coupons);
        }
      }
    } catch {
      // Non-fatal
    }
  }

  async function handleTestimonialStatus(
    id: number,
    status: "approved" | "rejected" | "pending"
  ) {
    setBusyTestimonialId(id);
    try {
      const res = await fetch(`/api/admin/testimonials/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        onFeedback(data.error || "Failed to update testimonial.", true);
        return;
      }

      onChangeTestimonials(
        testimonials.map((t) => (t.id === id ? data.testimonial : t))
      );
      await refreshCouponsFromServer();

      onFeedback(
        status === "approved"
          ? `Testimonial confirmed! Published live and coupon ${data.testimonial.couponCode || ""} activated.`
          : `Testimonial marked as ${status}.`
      );
    } catch {
      onFeedback("Network error while updating testimonial.", true);
    } finally {
      setBusyTestimonialId(null);
    }
  }

  async function handleToggleFeatured(item: AdminTestimonialItem) {
    setBusyTestimonialId(item.id);
    try {
      const res = await fetch(`/api/admin/testimonials/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFeatured: !item.isFeatured }),
      });
      const data = await res.json();
      if (!res.ok) {
        onFeedback(data.error || "Failed to update featured flag.", true);
        return;
      }
      onChangeTestimonials(
        testimonials.map((t) => (t.id === item.id ? data.testimonial : t))
      );
      onFeedback(data.testimonial.isFeatured ? "Testimonial featured." : "Removed featured tag.");
    } finally {
      setBusyTestimonialId(null);
    }
  }

  async function handleDeleteTestimonial(id: number) {
    if (!window.confirm("Delete this testimonial permanently? Any unredeemed coupon tied to it will be deactivated.")) {
      return;
    }
    setBusyTestimonialId(id);
    try {
      const res = await fetch(`/api/admin/testimonials/${id}`, { method: "DELETE" });
      if (!res.ok) {
        onFeedback("Failed to delete testimonial.", true);
        return;
      }
      onChangeTestimonials(testimonials.filter((t) => t.id !== id));
      await refreshCouponsFromServer();
      onFeedback("Testimonial deleted.");
    } finally {
      setBusyTestimonialId(null);
    }
  }

  function openCreateCouponModal() {
    setCouponForm({ ...EMPTY_COUPON_FORM });
    setCouponModalOpen(true);
  }

  function openEditCouponModal(c: AdminCouponItem) {
    setCouponForm({
      id: c.id,
      code: c.code,
      discountType: c.discountType,
      discountValue: c.discountValue,
      maxUses: c.maxUses,
      isActive: c.isActive,
      expiresAtLocal: toLocalDatetimeInput(c.expiresAt),
      assignedGuestName: c.assignedGuestName,
      assignedGuestPhone: c.assignedGuestPhone,
      notes: c.notes,
    });
    setCouponModalOpen(true);
  }

  async function handleSaveCoupon(e: React.FormEvent) {
    e.preventDefault();
    setSavingCoupon(true);
    try {
      const isEdit = typeof couponForm.id === "number";
      const payload = {
        code: couponForm.code.trim(),
        discountType: couponForm.discountType,
        discountValue: couponForm.discountValue,
        maxUses: couponForm.maxUses,
        isActive: couponForm.isActive,
        expiresAt: couponForm.expiresAtLocal
          ? new Date(couponForm.expiresAtLocal).toISOString()
          : null,
        assignedGuestName: couponForm.assignedGuestName,
        assignedGuestPhone: couponForm.assignedGuestPhone,
        notes: couponForm.notes,
      };

      const res = await fetch(
        isEdit ? `/api/admin/coupons/${couponForm.id}` : "/api/admin/coupons",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        onFeedback(data.error || "Could not save coupon.", true);
        return;
      }

      if (isEdit) {
        onChangeCoupons(
          coupons.map((c) => (c.id === data.coupon.id ? data.coupon : c))
        );
        onFeedback(`Coupon ${data.coupon.code} updated.`);
      } else {
        onChangeCoupons([data.coupon, ...coupons]);
        onFeedback(`Coupon ${data.coupon.code} created.`);
      }

      setCouponModalOpen(false);
    } catch {
      onFeedback("Network error while saving coupon.", true);
    } finally {
      setSavingCoupon(false);
    }
  }

  async function handleDeleteCoupon(c: AdminCouponItem) {
    if (!window.confirm(`Delete coupon "${c.code}" permanently?`)) return;
    setDeletingCouponId(c.id);
    try {
      const res = await fetch(`/api/admin/coupons/${c.id}`, { method: "DELETE" });
      if (!res.ok) {
        onFeedback("Failed to delete coupon.", true);
        return;
      }
      onChangeCoupons(coupons.filter((item) => item.id !== c.id));
      onFeedback(`Coupon ${c.code} deleted.`);
    } finally {
      setDeletingCouponId(null);
    }
  }

  function copyCode(code: string) {
    navigator.clipboard.writeText(code);
    setCopiedId(code);
    setTimeout(() => setCopiedId(null), 1800);
  }

  return (
    <div className="space-y-8">
      {!cloudinaryReady && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong>Cloudinary Env Keys Missing:</strong> Videos & photos are saving to local disk fallback right now. Before relying on large guest video uploads in AWS Amplify production, set{" "}
            <code>CLOUDINARY_CLOUD_NAME</code>, <code>CLOUDINARY_API_KEY</code>, and <code>CLOUDINARY_API_SECRET</code> in Amplify Environment Variables for direct browser-to-cloud uploads.
          </div>
        </div>
      )}

      {/* SECTION 1: GUEST TESTIMONIALS VERIFICATION QUEUE */}
      <section className="glass-card rounded-[28px] p-6 border border-[#C5A059]/25 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-eden-line/60 pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C5A059] flex items-center gap-1.5">
              <Film className="h-3.5 w-3.5" />
              Guest Media Verification
            </span>
            <h2 className="font-serif text-2xl font-bold text-eden-ink mt-0.5">
              Testimonials Approval Queue ({pendingCount} Pending)
            </h2>
            <p className="text-xs text-eden-muted mt-0.5">
              Review uploaded videos & photos first. Confirming a testimonial publishes it on <code>/testimonials</code> and activates its single-use <code>10XXXXX</code> coupon.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(["all", "pending", "approved", "rejected"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold capitalize cursor-pointer transition ${
                  statusFilter === tab
                    ? "bg-[#C5A059] text-white"
                    : "bg-eden-inset text-eden-muted hover:text-eden-ink"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {filteredTestimonials.length === 0 ? (
          <div className="rounded-2xl bg-eden-inset/60 p-8 text-center text-sm text-eden-muted">
            No testimonials matching filter &ldquo;{statusFilter}&rdquo;.
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {filteredTestimonials.map((item) => {
              const isBusy = busyTestimonialId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-eden-surface border border-eden-line p-4 sm:p-5 space-y-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-eden-ink">
                          {item.guestName}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            item.status === "approved"
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              : item.status === "rejected"
                                ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-eden-muted mt-0.5">
                        {item.guestPhone} {item.guestEmail ? `• ${item.guestEmail}` : ""} •{" "}
                        {item.stayContext}
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-3.5 w-3.5 ${
                            s <= item.rating ? "fill-[#C5A059] text-[#C5A059]" : "text-eden-line"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Preview Video / Photo */}
                  {(item.videoUrl || item.imageUrl) && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {item.videoUrl && (
                        <div className="rounded-xl overflow-hidden bg-black aspect-video">
                          <video
                            src={item.videoUrl}
                            controls
                            playsInline
                            preload="metadata"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}
                      {item.imageUrl && (
                        <div className="rounded-xl overflow-hidden bg-eden-inset aspect-video">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.imageUrl}
                            alt={`Testimonial media from ${item.guestName}`}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <p className="text-xs sm:text-sm text-eden-ink/90 bg-eden-inset p-3 rounded-xl border border-eden-line/50">
                    &ldquo;{item.shortText}&rdquo;
                  </p>

                  {/* Linked Coupon Info */}
                  {item.couponCode && (
                    <div className="rounded-xl bg-[#0B192C]/5 dark:bg-[#0B192C]/60 border border-[#C5A059]/30 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <Gift className="h-4 w-4 text-[#C5A059]" />
                        <span className="font-mono font-bold text-eden-ink tracking-wider">
                          {item.couponCode}
                        </span>
                        <span className="text-[11px] text-eden-muted">
                          {item.couponUsedCount >= item.couponMaxUses
                            ? "(Claimed)"
                            : item.couponActive
                              ? "(Active)"
                              : "(Locked until approved)"}
                        </span>
                      </div>

                      {item.couponActive && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => copyCode(item.couponCode!)}
                            className="rounded-lg border border-eden-line bg-eden-surface px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            {copiedId === item.couponCode ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            Copy
                          </button>
                          {item.guestPhone && (
                            <a
                              href={buildGuestCouponWhatsappUrl(
                                item.guestPhone,
                                item.guestName,
                                item.couponCode
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-lg bg-emerald-600 text-white px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 hover:bg-emerald-700"
                            >
                              <MessageCircle className="h-3 w-3" />
                              Send on WhatsApp
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Admin Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-2">
                      {item.status !== "approved" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleTestimonialStatus(item.id, "approved")}
                          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          Confirm & Activate Coupon
                        </button>
                      )}
                      {item.status !== "rejected" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleTestimonialStatus(item.id, "rejected")}
                          className="rounded-xl border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 px-3 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleFeatured(item)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          item.isFeatured
                            ? "border-[#C5A059] bg-[#C5A059]/15 text-[#C5A059]"
                            : "border-eden-line text-eden-muted"
                        }`}
                      >
                        {item.isFeatured ? "Featured ★" : "Feature"}
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteTestimonial(item.id)}
                      className="rounded-xl p-1.5 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      aria-label="Delete testimonial"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: COUPON CODES MANAGER (CREATE / EDIT / DELETE) */}
      <section className="glass-card rounded-[28px] p-6 border border-[#C5A059]/25 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-eden-line/60 pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C5A059] flex items-center gap-1.5">
              <Ticket className="h-3.5 w-3.5" />
              Discount Vouchers
            </span>
            <h2 className="font-serif text-2xl font-bold text-eden-ink mt-0.5">
              Coupon Codes Manager ({coupons.length})
            </h2>
            <p className="text-xs text-eden-muted mt-0.5">
              Create, edit, or delete single-person (<code>10JDSKS</code>-style) and promotional coupon codes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={couponSearch}
              onChange={(e) => setCouponSearch(e.target.value)}
              placeholder="Search code or guest..."
              className="rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
            />
            <button
              type="button"
              onClick={openCreateCouponModal}
              className="canva-btn-camel py-2 px-4 text-xs flex items-center gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Coupon</span>
            </button>
          </div>
        </div>

        {filteredCoupons.length === 0 ? (
          <div className="rounded-2xl bg-eden-inset/60 p-8 text-center text-sm text-eden-muted">
            No coupon codes created yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-eden-line text-[11px] uppercase tracking-wider text-eden-muted">
                  <th className="py-2.5 pr-4">Code</th>
                  <th className="py-2.5 pr-4">Discount</th>
                  <th className="py-2.5 pr-4">Usage</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Expiry</th>
                  <th className="py-2.5 pr-4">Source / Guest</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-eden-line/50">
                {filteredCoupons.map((c) => {
                  const expired = c.expiresAt ? new Date(c.expiresAt).getTime() <= nowMs : false;
                  const exhausted = c.usedCount >= c.maxUses;
                  return (
                    <tr key={c.id} className="hover:bg-eden-inset/40">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-eden-ink tracking-wider bg-eden-inset px-2.5 py-1 rounded-lg border border-eden-line">
                            {c.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyCode(c.code)}
                            className="p-1 text-eden-muted hover:text-eden-ink cursor-pointer"
                            aria-label="Copy coupon"
                          >
                            {copiedId === c.code ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-3 pr-4 font-bold text-[#C5A059]">
                        {c.discountType === "percent" ? `${c.discountValue}% Off` : `₹${c.discountValue} Off`}
                      </td>
                      <td className="py-3 pr-4 font-mono">
                        {c.usedCount} / {c.maxUses}
                      </td>
                      <td className="py-3 pr-4">
                        {exhausted ? (
                          <span className="rounded-full bg-slate-500/15 text-slate-500 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                            Claimed
                          </span>
                        ) : expired ? (
                          <span className="rounded-full bg-rose-500/15 text-rose-500 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                            Expired
                          </span>
                        ) : c.isActive ? (
                          <span className="rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                            Active
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                            Inactive / Pending
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-eden-muted">
                        {c.expiresAt ? (
                          new Date(c.expiresAt).toLocaleDateString()
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px]">
                            <Clock className="h-3 w-3 text-[#C5A059]" />
                            Until claimed
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-eden-ink capitalize">
                          {c.source} {c.assignedGuestName ? `• ${c.assignedGuestName}` : ""}
                        </div>
                        {c.notes && (
                          <div className="text-[11px] text-eden-muted truncate max-w-[200px]">
                            {c.notes}
                          </div>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditCouponModal(c)}
                            className="rounded-lg border border-eden-line bg-eden-surface px-2.5 py-1 text-[11px] font-semibold text-eden-ink hover:border-[#C5A059] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={deletingCouponId === c.id}
                            onClick={() => handleDeleteCoupon(c)}
                            className="rounded-lg border border-rose-500/30 p-1.5 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                            aria-label={`Delete ${c.code}`}
                          >
                            {deletingCouponId === c.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Trash2 className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* CREATE / EDIT COUPON MODAL */}
      {couponModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setCouponModalOpen(false)}
        >
          <div
            className="glass-card w-full max-w-lg rounded-[28px] p-6 border border-[#C5A059]/35 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-eden-line pb-3">
              <h3 className="font-serif text-xl font-bold text-eden-ink">
                {couponForm.id ? "Edit Coupon Code" : "Create New Coupon Code"}
              </h3>
              <button
                type="button"
                onClick={() => setCouponModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-black/10 text-eden-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCoupon} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-eden-muted">
                    Coupon Code (leave blank to auto-generate e.g. 10JDSKS)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
                      let rand = "";
                      for (let i = 0; i < 5; i++) {
                        rand += chars[Math.floor(Math.random() * chars.length)];
                      }
                      const prefix =
                        couponForm.discountType === "percent"
                          ? String(couponForm.discountValue || 10)
                          : "EDEN";
                      setCouponForm((prev) => ({ ...prev, code: `${prefix}${rand}` }));
                    }}
                    className="text-[11px] font-bold text-[#C5A059] inline-flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Generate
                  </button>
                </div>
                <input
                  type="text"
                  value={couponForm.code}
                  onChange={(e) =>
                    setCouponForm((prev) => ({
                      ...prev,
                      code: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="Auto-generate (e.g. 10JDSKS)"
                  className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2 text-sm font-mono uppercase text-eden-ink"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-eden-muted mb-1">
                    Type
                  </label>
                  <select
                    value={couponForm.discountType}
                    onChange={(e) =>
                      setCouponForm((prev) => ({
                        ...prev,
                        discountType: e.target.value as "percent" | "flat",
                      }))
                    }
                    className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
                  >
                    <option value="percent">Percent (%)</option>
                    <option value="flat">Flat (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-eden-muted mb-1">
                    Value
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={couponForm.discountType === "percent" ? 90 : 50000}
                    required
                    value={couponForm.discountValue}
                    onChange={(e) =>
                      setCouponForm((prev) => ({
                        ...prev,
                        discountValue: Number(e.target.value),
                      }))
                    }
                    className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-eden-muted mb-1">
                    Max Uses
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    required
                    value={couponForm.maxUses}
                    onChange={(e) =>
                      setCouponForm((prev) => ({
                        ...prev,
                        maxUses: Number(e.target.value),
                      }))
                    }
                    className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-eden-muted">
                    Optional Expiry Date (blank = Valid until claimed)
                  </label>
                  {couponForm.expiresAtLocal && (
                    <button
                      type="button"
                      onClick={() =>
                        setCouponForm((prev) => ({ ...prev, expiresAtLocal: "" }))
                      }
                      className="text-[11px] text-rose-500 hover:underline cursor-pointer"
                    >
                      Clear Expiry
                    </button>
                  )}
                </div>
                <input
                  type="datetime-local"
                  value={couponForm.expiresAtLocal}
                  onChange={(e) =>
                    setCouponForm((prev) => ({ ...prev, expiresAtLocal: e.target.value }))
                  }
                  className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2 text-xs text-eden-ink"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-eden-muted mb-1">
                    Assigned Guest (Optional)
                  </label>
                  <input
                    type="text"
                    value={couponForm.assignedGuestName}
                    onChange={(e) =>
                      setCouponForm((prev) => ({
                        ...prev,
                        assignedGuestName: e.target.value,
                      }))
                    }
                    placeholder="Guest name"
                    className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-eden-muted mb-1">
                    Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={couponForm.notes}
                    onChange={(e) =>
                      setCouponForm((prev) => ({ ...prev, notes: e.target.value }))
                    }
                    placeholder="Promo / internal note"
                    className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-eden-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={couponForm.isActive}
                  onChange={(e) =>
                    setCouponForm((prev) => ({ ...prev, isActive: e.target.checked }))
                  }
                  className="h-4 w-4 rounded accent-[#C5A059]"
                />
                <span>Coupon is Active & Usable at Checkout</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCouponModalOpen(false)}
                  className="rounded-full border border-eden-line px-4 py-2 text-xs font-semibold text-eden-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCoupon}
                  className="canva-btn-camel py-2 px-5 text-xs flex items-center gap-1.5"
                >
                  {savingCoupon ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  <span>{couponForm.id ? "Save Changes" : "Create Coupon"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
