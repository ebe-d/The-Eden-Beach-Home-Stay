"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Film,
  Gift,
  ImagePlus,
  Loader2,
  Quote,
  Sparkles,
  Star,
  Ticket,
  Trash2,
  Upload,
  Video,
} from "lucide-react";
import type { PublicTestimonial } from "@/db/defaults";

type ClaimStatusResult = {
  guestName: string;
  status: "pending" | "approved" | "rejected";
  submittedAt: string;
  coupon: {
    code: string;
    discountType: string;
    discountValue: number;
    isActive: boolean;
    usedCount: number;
    maxUses: number;
    expiresAt: string | null;
  } | null;
};

const STORAGE_CLAIM_KEY = "eden_testimonial_claim_token";

async function uploadMediaFile(file: File): Promise<{
  url: string;
  publicId: string;
  resourceType: "image" | "video";
}> {
  const sigRes = await fetch("/api/testimonials/upload-signature", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mimeType: file.type,
      fileSize: file.size,
    }),
  });

  const sigData = await sigRes.json();
  if (!sigRes.ok) {
    throw new Error(sigData.error || "Could not prepare upload.");
  }

  if (sigData.mode === "cloudinary") {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("api_key", sigData.apiKey);
    fd.append("timestamp", sigData.timestamp);
    fd.append("signature", sigData.signature);
    fd.append("folder", sigData.folder);
    fd.append("allowed_formats", sigData.allowedFormats);

    const cloudRes = await fetch(
      `https://api.cloudinary.com/v1_1/${sigData.cloudName}/${sigData.resourceType}/upload`,
      {
        method: "POST",
        body: fd,
      }
    );
    const cloudJson = await cloudRes.json();
    if (!cloudRes.ok) {
      throw new Error(cloudJson?.error?.message || "Direct cloud upload failed.");
    }
    return {
      url: cloudJson.secure_url,
      publicId: cloudJson.public_id,
      resourceType: sigData.resourceType,
    };
  }

  const localFd = new FormData();
  localFd.append("file", file);
  const localRes = await fetch("/api/testimonials/upload", {
    method: "POST",
    body: localFd,
  });
  const localJson = await localRes.json();
  if (!localRes.ok) {
    throw new Error(localJson.error || "Media upload failed.");
  }

  return {
    url: localJson.url,
    publicId: localJson.publicId || "",
    resourceType: sigData.resourceType,
  };
}

export function TestimonialsPageClient({
  testimonials,
  defaultDiscountPercent,
}: {
  testimonials: PublicTestimonial[];
  defaultDiscountPercent: number;
}) {
  // Form states
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [stayContext, setStayContext] = useState("");
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [shortText, setShortText] = useState("");
  const [honeypot, setHoneypot] = useState("");

  // Media file + upload states
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [uploadProgressNote, setUploadProgressNote] = useState("");
  const [formFeedback, setFormFeedback] = useState<{
    success: boolean;
    message: string;
    claimToken?: string;
  } | null>(null);

  // Claim / coupon status lookup states
  const [claimTokenInput, setClaimTokenInput] = useState("");
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimResult, setClaimResult] = useState<ClaimStatusResult | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const checkClaimToken = useCallback(async (tokenToCheck: string) => {
    const clean = tokenToCheck.trim();
    if (!clean) return;
    setClaimLoading(true);
    setClaimError(null);
    try {
      const res = await fetch(
        `/api/testimonials/claim?token=${encodeURIComponent(clean)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        setClaimResult(null);
        setClaimError(data.error || "Could not find voucher tracking code.");
        return;
      }
      setClaimResult(data);
    } catch {
      setClaimError("Network error while checking coupon status.");
    } finally {
      setClaimLoading(false);
    }
  }, []);

  useEffect(() => {
    const claimFromUrl =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("claim") || ""
        : "";
    const saved =
      claimFromUrl ||
      (typeof window !== "undefined" ? localStorage.getItem(STORAGE_CLAIM_KEY) || "" : "");
    if (!saved) return;

    let cancelled = false;
    fetch(`/api/testimonials/claim?token=${encodeURIComponent(saved.trim())}`, {
      cache: "no-store",
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (cancelled) return;
        setClaimTokenInput(saved);
        if (!ok) {
          setClaimResult(null);
          setClaimError(data.error || "Could not find voucher tracking code.");
        } else {
          setClaimResult(data);
          setClaimError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setClaimError("Network error while checking coupon status.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function handleSelectImage(file: File | undefined) {
    if (!file) return;
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  function handleSelectVideo(file: File | undefined) {
    if (!file) return;
    if (videoPreview) URL.revokeObjectURL(videoPreview);
    setVideoFile(file);
    setVideoPreview(URL.createObjectURL(file));
  }

  async function handleSubmitTestimonial(e: React.FormEvent) {
    e.preventDefault();
    setFormFeedback(null);

    if (!imageFile && !videoFile) {
      setFormFeedback({
        success: false,
        message: "Please attach at least one photo or short video of your stay.",
      });
      return;
    }

    setSubmitting(true);
    try {
      let uploadedImage = { url: "", publicId: "" };
      let uploadedVideo = { url: "", publicId: "" };

      if (imageFile) {
        setUploadProgressNote("Uploading your photo securely...");
        const res = await uploadMediaFile(imageFile);
        uploadedImage = { url: res.url, publicId: res.publicId };
      }

      if (videoFile) {
        setUploadProgressNote("Uploading your video securely (please wait)...");
        const res = await uploadMediaFile(videoFile);
        uploadedVideo = { url: res.url, publicId: res.publicId };
      }

      setUploadProgressNote("Submitting testimonial for verification...");
      const res = await fetch("/api/testimonials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestName,
          guestPhone,
          guestEmail,
          stayContext: stayContext || "Coastal Beachfront Stay",
          rating,
          shortText,
          imageUrl: uploadedImage.url,
          imagePublicId: uploadedImage.publicId,
          videoUrl: uploadedVideo.url,
          videoPublicId: uploadedVideo.publicId,
          hp: honeypot,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormFeedback({
          success: false,
          message: data.error || "Failed to submit testimonial.",
        });
        return;
      }

      if (data.claimToken && typeof window !== "undefined") {
        localStorage.setItem(STORAGE_CLAIM_KEY, data.claimToken);
        setClaimTokenInput(data.claimToken);
        checkClaimToken(data.claimToken);
      }

      setFormFeedback({
        success: true,
        message: data.message,
        claimToken: data.claimToken,
      });

      setGuestName("");
      setGuestPhone("");
      setGuestEmail("");
      setStayContext("");
      setShortText("");
      setRating(5);
      setImageFile(null);
      setVideoFile(null);
      if (imagePreview) URL.revokeObjectURL(imagePreview);
      if (videoPreview) URL.revokeObjectURL(videoPreview);
      setImagePreview("");
      setVideoPreview("");
    } catch (err) {
      setFormFeedback({
        success: false,
        message: err instanceof Error ? err.message : "Upload failed. Please try again.",
      });
    } finally {
      setSubmitting(false);
      setUploadProgressNote("");
    }
  }

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* 1. Hero Header & 10% Reward Explanation */}
      <section className="glass-card rounded-[32px] p-6 sm:p-10 border border-[#C5A059]/30 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#C5A059]/15 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.2em] text-[#C5A059]">
              <Gift className="h-3.5 w-3.5" />
              Share & Unlock {defaultDiscountPercent}% Off
            </span>
            <h1 className="mt-4 font-serif text-3xl sm:text-5xl font-medium tracking-tight text-eden-ink">
              Guest Testimonials & Moments
            </h1>
            <p className="mt-3 text-sm sm:text-base text-eden-muted leading-relaxed">
              Upload a short video or photo from your stay at The Eden alongside a brief note.
              Once the owner verifies your testimonial, it goes live here and unlocks a
              personal single-use <strong className="text-eden-ink">{defaultDiscountPercent}% discount coupon</strong> (valid until claimed on your booking).
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
            <a
              href="#submit-testimonial"
              className="canva-btn-camel justify-center text-center"
            >
              <Upload className="h-4 w-4 mr-2" />
              <span>Upload Testimonial</span>
            </a>
            <Link
              href="/book"
              className="canva-btn-outline-camel justify-center text-center"
            >
              <span>Book With Coupon</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Personal Voucher / Coupon Status Tracker */}
      {(claimResult || claimError || claimTokenInput) && (
        <section className="glass-card rounded-[28px] p-5 sm:p-6 border border-[#C5A059]/35 bg-gradient-to-r from-[#C5A059]/8 via-transparent to-[#C5A059]/8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-canva-forest text-canva-camel border border-[#C5A059]/30">
                <Ticket className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-serif text-lg sm:text-xl font-bold text-eden-ink">
                  Your Testimonial Coupon Status
                </h2>
                <p className="text-xs text-eden-muted mt-0.5">
                  Paste your tracking ID to check owner verification and reveal your unlocked code.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                value={claimTokenInput}
                onChange={(e) => setClaimTokenInput(e.target.value)}
                placeholder="Enter voucher tracking ID"
                className="flex-1 sm:w-64 rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink font-mono focus:outline-none focus:ring-1 focus:ring-[#C5A059]"
              />
              <button
                type="button"
                onClick={() => checkClaimToken(claimTokenInput)}
                disabled={claimLoading || !claimTokenInput.trim()}
                className="canva-btn-camel py-2 px-4 text-xs shrink-0"
              >
                {claimLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Check"}
              </button>
            </div>
          </div>

          {claimError && (
            <div className="mt-4 rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-500 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{claimError}</span>
            </div>
          )}

          {claimResult && (
            <div className="mt-4 rounded-2xl bg-eden-surface/90 border border-[#C5A059]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              {claimResult.status === "pending" && (
                <div className="flex items-center gap-3">
                  <Clock className="h-5 w-5 text-amber-500 shrink-0" />
                  <div>
                    <div className="text-sm font-bold text-eden-ink">
                      Pending Owner Verification ({claimResult.guestName})
                    </div>
                    <p className="text-xs text-eden-muted">
                      Your testimonial was received. Your unique {defaultDiscountPercent}% off coupon unlocks here as soon as the host confirms it.
                    </p>
                  </div>
                </div>
              )}

              {claimResult.status === "rejected" && (
                <div className="flex items-center gap-3">
                  <AlertCircle className="h-5 w-5 text-rose-500 shrink-0" />
                  <div>
                    <div className="text-sm font-bold text-eden-ink">Submission Declined</div>
                    <p className="text-xs text-eden-muted">
                      This testimonial did not meet verification guidelines. Contact the host on WhatsApp if needed.
                    </p>
                  </div>
                </div>
              )}

              {claimResult.status === "approved" && claimResult.coupon && (
                <>
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold text-eden-ink">
                        Verified! Your {claimResult.coupon.discountValue}% Off Coupon Is Ready
                      </div>
                      <p className="text-xs text-eden-muted">
                        Single-use personal voucher for {claimResult.guestName} •{" "}
                        {claimResult.coupon.usedCount >= claimResult.coupon.maxUses
                          ? "Already redeemed"
                          : claimResult.coupon.expiresAt
                            ? `Expires ${new Date(claimResult.coupon.expiresAt).toLocaleDateString()}`
                            : "Valid until claimed"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-xl border border-[#C5A059]/50 bg-[#0B192C] px-4 py-2 font-mono text-base font-bold tracking-widest text-[#DFBA73]">
                      {claimResult.coupon.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(claimResult.coupon!.code);
                        setCopiedCode(true);
                        setTimeout(() => setCopiedCode(false), 2000);
                      }}
                      className="rounded-xl border border-eden-line bg-eden-inset px-3 py-2 text-xs font-semibold text-eden-ink hover:border-[#C5A059] inline-flex items-center gap-1.5"
                    >
                      {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedCode ? "Copied" : "Copy"}</span>
                    </button>
                    {claimResult.coupon.isActive &&
                      claimResult.coupon.usedCount < claimResult.coupon.maxUses && (
                        <Link
                          href={`/book?coupon=${encodeURIComponent(claimResult.coupon.code)}`}
                          className="canva-btn-camel py-2 px-4 text-xs"
                        >
                          Use on Booking
                        </Link>
                      )}
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      )}

      {/* 3. Public Approved Testimonials Wall */}
      <section className="space-y-6">
        <div className="flex flex-col items-start sm:flex-row sm:items-end justify-between gap-4 border-b border-canva-camel/20 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#C5A059] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Confirmed Guest Videos &amp; Photos
            </span>
            <h2 className="font-serif text-2xl sm:text-4xl font-medium text-eden-ink mt-1">
              Verified Coastal Memories
            </h2>
          </div>
          <div className="flex w-full sm:w-auto flex-wrap items-center justify-between sm:justify-end gap-2.5">
            <span className="inline-flex items-center whitespace-nowrap rounded-full border border-[#C5A059]/35 bg-[#C5A059]/10 px-3 py-1.5 text-xs font-semibold text-eden-ink">
              {testimonials.length} Verified {testimonials.length === 1 ? "Story" : "Stories"}
            </span>
            <a
              href="#submit-testimonial"
              className="canva-btn-camel py-2 px-4 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Video className="h-3.5 w-3.5" />
              <span>Add Yours Too</span>
            </a>
          </div>
        </div>

        {testimonials.length === 0 ? (
          <div className="glass-card rounded-[28px] p-8 sm:p-12 text-center border border-[#C5A059]/25">
            <Video className="h-10 w-10 mx-auto text-[#C5A059]" />
            <h3 className="mt-3 font-serif text-2xl font-bold text-eden-ink">
              Be the First to Share Your Stay Moment
            </h3>
            <p className="mt-2 text-sm text-eden-muted max-w-md mx-auto">
              Upload a short beach video or photo with a brief review below and unlock a {defaultDiscountPercent}% off coupon for your next visit!
            </p>
            <div className="mt-5">
              <a
                href="#submit-testimonial"
                className="canva-btn-camel py-2.5 px-6 text-xs inline-flex items-center gap-2"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Add Yours Too &bull; Earn {defaultDiscountPercent}% Off</span>
              </a>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {testimonials.map((t) => (
                <article
                  key={t.id}
                  className={`glass-card interactive-card rounded-[26px] overflow-hidden flex flex-col justify-between ${
                    t.isFeatured ? "border-2 border-[#C5A059]/60" : "border border-[#C5A059]/20"
                  }`}
                >
                  <div>
                    {/* Video or Photo Media Block */}
                    {t.videoUrl && (
                      <div className="bg-black aspect-video w-full overflow-hidden">
                        <video
                          src={t.videoUrl}
                          controls
                          playsInline
                          preload="metadata"
                          poster={t.imageUrl || undefined}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    {t.imageUrl && (
                      <div className="overflow-hidden bg-eden-inset aspect-[4/3] w-full">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={t.imageUrl}
                          alt={`Stay memory shared by ${t.guestName}`}
                          className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                          loading="lazy"
                        />
                      </div>
                    )}

                    <div className="p-5 sm:p-6 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`h-3.5 w-3.5 ${
                                star <= t.rating
                                  ? "fill-[#C5A059] text-[#C5A059]"
                                  : "text-eden-line"
                              }`}
                            />
                          ))}
                        </div>
                        {t.isFeatured && (
                          <span className="rounded-full bg-[#C5A059]/15 border border-[#C5A059]/35 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#C5A059]">
                            Featured Stay
                          </span>
                        )}
                      </div>

                      <div className="flex items-start gap-2">
                        <Quote className="h-4 w-4 text-[#C5A059]/50 shrink-0 mt-1" />
                        <p className="text-sm text-eden-ink/90 leading-relaxed">
                          {t.shortText}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5 sm:px-6 pt-3 border-t border-eden-line/40 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-eden-ink">{t.guestName}</div>
                      <div className="text-eden-muted text-[11px]">{t.stayContext}</div>
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      Verified Guest
                    </span>
                  </div>
                </article>
              ))}
            </div>

            <div className="glass-card rounded-[24px] p-5 sm:p-6 border border-[#C5A059]/30 bg-gradient-to-r from-[#C5A059]/10 via-transparent to-[#C5A059]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-eden-ink">
                  Stayed at The Eden? Share your coastal memory too
                </h3>
                <p className="text-xs sm:text-sm text-eden-muted mt-0.5">
                  Add your own photo or short video below and unlock a {defaultDiscountPercent}% off discount coupon once verified.
                </p>
              </div>
              <a
                href="#submit-testimonial"
                className="canva-btn-camel py-3 px-6 text-xs shrink-0 inline-flex items-center justify-center gap-2"
              >
                <Video className="h-3.5 w-3.5" />
                <span>Add Yours Too</span>
              </a>
            </div>
          </div>
        )}
      </section>

      {/* 4. Submit Video/Photo Testimonial Form */}
      <section
        id="submit-testimonial"
        className="glass-card rounded-[32px] p-6 sm:p-10 border border-[#C5A059]/30"
      >
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#C5A059] block">
              Upload Media & Unlock {defaultDiscountPercent}% Discount
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium text-eden-ink mt-1">
              Submit Your Testimonial
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-eden-muted">
              Attach a photo and/or short video with your review. For authenticity and fairness,
              our host confirms submissions before they appear publicly and activates your personal single-use coupon code.
            </p>
          </div>

          <form onSubmit={handleSubmitTestimonial} className="space-y-5">
            {/* Honeypot */}
            <div className="hidden" aria-hidden="true">
              <input
                type="text"
                name="hp_website"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-eden-muted mb-1.5">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="e.g. Rohan & Priya"
                  className="w-full rounded-xl border border-eden-line bg-eden-input px-4 py-2.5 text-sm text-eden-ink focus:outline-none focus:ring-2 focus:ring-[#C5A059]"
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
                  placeholder="So owner can share your coupon"
                  className="w-full rounded-xl border border-eden-line bg-eden-input px-4 py-2.5 text-sm text-eden-ink focus:outline-none focus:ring-2 focus:ring-[#C5A059]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-eden-muted mb-1.5">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="guest@example.com"
                  className="w-full rounded-xl border border-eden-line bg-eden-input px-4 py-2.5 text-sm text-eden-ink focus:outline-none focus:ring-2 focus:ring-[#C5A059]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-eden-muted mb-1.5">
                  Stay Period / Trip Context
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={stayContext}
                  onChange={(e) => setStayContext(e.target.value)}
                  placeholder="e.g. Nov 2026 Coastal Escape"
                  className="w-full rounded-xl border border-eden-line bg-eden-input px-4 py-2.5 text-sm text-eden-ink focus:outline-none focus:ring-2 focus:ring-[#C5A059]"
                />
              </div>
            </div>

            {/* Star Rating */}
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-eden-muted mb-1.5">
                Experience Rating
              </span>
              <div className="flex items-center gap-1.5 bg-eden-inset p-2 rounded-xl border border-eden-line/50 w-fit">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(null)}
                    onClick={() => setRating(star)}
                    className="p-1 cursor-pointer transition hover:scale-110"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className={`h-6 w-6 ${
                        star <= (hoverRating ?? rating)
                          ? "fill-[#C5A059] text-[#C5A059]"
                          : "text-eden-line"
                      }`}
                    />
                  </button>
                ))}
                <span className="ml-2 text-xs font-bold text-[#C5A059]">{rating}.0 / 5</span>
              </div>
            </div>

            {/* Video & Photo Upload Pickers */}
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Image Picker */}
              <div className="rounded-2xl border border-dashed border-[#C5A059]/45 bg-eden-inset/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-eden-ink flex items-center gap-1.5">
                    <ImagePlus className="h-4 w-4 text-[#C5A059]" />
                    Photo Upload (JPEG/PNG/WebP, max 8MB)
                  </span>
                  {imageFile && (
                    <button
                      type="button"
                      onClick={() => {
                        setImageFile(null);
                        if (imagePreview) URL.revokeObjectURL(imagePreview);
                        setImagePreview("");
                      }}
                      className="text-rose-500 hover:text-rose-600 p-1"
                      aria-label="Remove photo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {imagePreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imagePreview}
                    alt="Selected stay photo preview"
                    className="h-36 w-full rounded-xl object-cover border border-eden-line"
                  />
                ) : (
                  <label className="flex flex-col items-center justify-center h-28 rounded-xl bg-eden-surface/70 border border-eden-line/60 cursor-pointer hover:border-[#C5A059] transition text-center px-3">
                    <ImagePlus className="h-5 w-5 text-[#C5A059] mb-1" />
                    <span className="text-xs font-semibold text-eden-ink">Choose Stay Photo</span>
                    <span className="text-[11px] text-eden-muted">Beachfront, room, or sunrise</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="hidden"
                      onChange={(e) => handleSelectImage(e.target.files?.[0])}
                    />
                  </label>
                )}
              </div>

              {/* Video Picker */}
              <div className="rounded-2xl border border-dashed border-[#C5A059]/45 bg-eden-inset/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-eden-ink flex items-center gap-1.5">
                    <Film className="h-4 w-4 text-[#C5A059]" />
                    Short Video (MP4/WebM/MOV, max 35MB)
                  </span>
                  {videoFile && (
                    <button
                      type="button"
                      onClick={() => {
                        setVideoFile(null);
                        if (videoPreview) URL.revokeObjectURL(videoPreview);
                        setVideoPreview("");
                      }}
                      className="text-rose-500 hover:text-rose-600 p-1"
                      aria-label="Remove video"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {videoPreview ? (
                  <video
                    src={videoPreview}
                    controls
                    playsInline
                    className="h-36 w-full rounded-xl object-cover bg-black border border-eden-line"
                  />
                ) : (
                  <label className="flex flex-col items-center justify-center h-28 rounded-xl bg-eden-surface/70 border border-eden-line/60 cursor-pointer hover:border-[#C5A059] transition text-center px-3">
                    <Video className="h-5 w-5 text-[#C5A059] mb-1" />
                    <span className="text-xs font-semibold text-eden-ink">Choose Short Video</span>
                    <span className="text-[11px] text-eden-muted">10–30 second coastal clip</span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      className="hidden"
                      onChange={(e) => handleSelectVideo(e.target.files?.[0])}
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Short Text */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-eden-muted">
                  Short Testimonial Text *
                </label>
                <span className="text-[11px] text-eden-muted">{shortText.length}/500</span>
              </div>
              <textarea
                required
                minLength={10}
                maxLength={500}
                rows={3}
                value={shortText}
                onChange={(e) => setShortText(e.target.value)}
                placeholder="Share what you loved about the quiet beachfront location, hospitality, or sunset views..."
                className="w-full rounded-xl border border-eden-line bg-eden-input px-4 py-3 text-sm text-eden-ink focus:outline-none focus:ring-2 focus:ring-[#C5A059] resize-none"
              />
            </div>

            {formFeedback && (
              <div
                className={`rounded-2xl p-4 border text-xs sm:text-sm space-y-2 ${
                  formFeedback.success
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {formFeedback.success ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  )}
                  <span>{formFeedback.message}</span>
                </div>
                {formFeedback.claimToken && (
                  <div className="pt-1 text-xs">
                    Tracking ID:{" "}
                    <code className="rounded bg-black/15 px-2 py-0.5 font-mono font-bold">
                      {formFeedback.claimToken}
                    </code>
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full canva-btn-camel py-3.5 text-xs sm:text-sm flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{uploadProgressNote || "Submitting..."}</span>
                </>
              ) : (
                <>
                  <Gift className="h-4 w-4" />
                  <span>Submit for Verification & Unlock {defaultDiscountPercent}% Coupon</span>
                </>
              )}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
