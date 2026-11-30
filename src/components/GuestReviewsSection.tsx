"use client";

import { useEffect, useId, useMemo, useState } from "react";
import Script from "next/script";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Heart,
  Loader2,
  MessageSquarePlus,
  Quote,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import type { PublicGuestReview } from "@/db/defaults";
import { CoastalImage } from "./CoastalImage";

export function GuestReviewsSection({
  reviews = [],
}: {
  reviews: PublicGuestReview[];
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    success: boolean;
    msg: string;
  } | null>(null);

  // Form State
  const [guestName, setGuestName] = useState("");
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [reviewText, setReviewText] = useState("");
  const [stayContext, setStayContext] = useState("");
  const [honeypot, setHoneypot] = useState("");

  const ratingId = useId();

  // Senja Widget State
  const [senjaReviewsCount, setSenjaReviewsCount] = useState<number>(0);

  useEffect(() => {
    function onSenjaLoaded(e: Event) {
      const customEvent = e as CustomEvent<{
        id?: string;
        reviews?: unknown[];
      }>;
      if (customEvent.detail?.id === "982fa06a-033f-4abb-8a93-8a3cf1313874") {
        if (Array.isArray(customEvent.detail.reviews)) {
          setSenjaReviewsCount(customEvent.detail.reviews.length);
        }
      }
    }

    window.addEventListener("senjaWidgetLoaded", onSenjaLoaded);

    // Check if Senja already stored widget details on window
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const win = window as unknown as {
        senjaWidgets?: Array<{ id: string; reviews?: unknown[] }>;
      };
      if (win.senjaWidgets && Array.isArray(win.senjaWidgets)) {
        const matched = win.senjaWidgets.find(
          (w) => w.id === "982fa06a-033f-4abb-8a93-8a3cf1313874"
        );
        if (matched && Array.isArray(matched.reviews)) {
          setSenjaReviewsCount(matched.reviews.length);
        }
      }
    });

    return () => {
      cancelled = true;
      window.removeEventListener("senjaWidgetLoaded", onSenjaLoaded);
    };
  }, []);

  // Aggregate Metrics
  const approvedReviews = useMemo(
    () => reviews.filter((r) => r.status === "approved"),
    [reviews]
  );

  const averageRating = useMemo(() => {
    if (approvedReviews.length === 0) return 0;
    const total = approvedReviews.reduce((sum, r) => sum + r.rating, 0);
    return Number((total / approvedReviews.length).toFixed(1));
  }, [approvedReviews]);

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    // Client-side spam protection check via localStorage
    const lastSubKey = "eden_last_review_submit_ts";
    const lastSub = localStorage.getItem(lastSubKey);
    if (lastSub) {
      const elapsedMinutes = (Date.now() - Number(lastSub)) / (1000 * 60);
      if (elapsedMinutes < 10) {
        setFeedback({
          success: false,
          msg: "You have recently submitted a review. To prevent duplicates, please wait a few minutes before submitting another.",
        });
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestName,
          rating,
          reviewText,
          stayContext: stayContext || "Coastal Beachfront Stay",
          hp: honeypot,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          success: false,
          msg: data.error || "Failed to submit review.",
        });
        return;
      }

      localStorage.setItem(lastSubKey, String(Date.now()));
      setFeedback({
        success: true,
        msg:
          data.message ||
          "Thank you! Your review has been submitted and will appear on the website once approved by the property host.",
      });

      // Clear form
      setGuestName("");
      setReviewText("");
      setStayContext("");
      setRating(5);
    } catch {
      setFeedback({
        success: false,
        msg: "Network connection error. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-8" id="guest-reviews">
      {/* Header and Aggregate Rating Block */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-b border-canva-camel/20 pb-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-canva-camel block mb-1.5 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            Verified Guest Experiences
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-medium tracking-tight text-eden-ink">
            Guest Stories
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-eden-muted max-w-xl leading-relaxed">
            Real experiences shared by guests who stayed at The Eden.
          </p>
        </div>

        {/* Aggregate Score Card & Action */}
        <div className="flex flex-wrap items-center gap-4">
          {approvedReviews.length > 0 ? (
            <div className="flex items-center gap-3.5 rounded-2xl bg-eden-inset p-3.5 border border-[#C5A059]/25 shadow-sm">
              <div className="text-center pr-3 border-r border-eden-line">
                <span className="font-serif text-2xl sm:text-3xl font-bold text-eden-ink block leading-none">
                  {averageRating.toFixed(1)}
                </span>
                <span className="text-[10px] uppercase font-bold text-canva-camel tracking-wider">
                  Out of 5
                </span>
              </div>
              <div>
                <div className="flex items-center gap-1 text-[#C5A059]">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`h-4 w-4 ${s <= Math.round(averageRating)
                          ? "fill-[#C5A059] text-[#C5A059]"
                          : "text-eden-muted/40"
                        }`}
                    />
                  ))}
                </div>
                <p className="mt-1 text-[11px] font-semibold text-eden-muted">
                  {approvedReviews.length} Approved Review
                  {approvedReviews.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl bg-eden-inset px-4 py-3 border border-[#C5A059]/25 shadow-sm">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-canva-forest text-canva-camel border border-canva-camel/30 shadow-sm">
                <Sparkles className="h-4 w-4 text-[#C5A059]" />
              </div>
              <div>
                <span className="text-xs font-bold text-eden-ink block">Guestbook Open</span>
                <span className="text-[11px] text-eden-muted">Be the first to share your experience</span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setModalOpen(true);
            }}
            className="canva-btn-camel flex items-center gap-2 py-3 px-5 text-xs shadow-md cursor-pointer w-full sm:w-auto text-center justify-center"
          >
            <MessageSquarePlus className="h-4 w-4" />
            <span>Write a Review</span>
          </button>
        </div>
      </div>

      {/* Official Senja Platform Script */}
      <Script
        id="senja-platform-script"
        src="https://widget.senja.io/widget/982fa06a-033f-4abb-8a93-8a3cf1313874/platform.js"
        strategy="afterInteractive"
      />

      {/* Official Senja Testimonials Embed (kept visually hidden when 0 items so no white placeholder bar appears) */}
      <div
        aria-hidden={senjaReviewsCount === 0}
        className={`w-full transition-opacity duration-300 ${
          senjaReviewsCount > 0
            ? "block mb-8 opacity-100"
            : "h-0 overflow-hidden opacity-0 pointer-events-none"
        }`}
      >
        <div
          className="senja-embed"
          data-id="982fa06a-033f-4abb-8a93-8a3cf1313874"
          data-mode="shadow"
          data-lazyload="false"
          style={{ display: "block", width: "100%" }}
        />
      </div>

      {/* Verified Local Reviews (if host approved any locally) */}
      {approvedReviews.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 items-stretch">
          {approvedReviews.map((item) => (
            <article
              key={item.id}
              className={`glass-card rounded-[26px] p-6 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
                item.isFeatured
                  ? "border-2 border-[#C5A059]/60 shadow-lg relative bg-gradient-to-b from-canva-camel/5 to-transparent"
                  : "border border-canva-camel/20"
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-1 text-[#C5A059]">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-3.5 w-3.5 ${
                          star <= item.rating
                            ? "fill-[#C5A059] text-[#C5A059]"
                            : "text-eden-muted/30"
                        }`}
                      />
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {item.source && (
                      item.originalUrl ? (
                        <a
                          href={item.originalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-eden-inset border border-eden-line px-2.5 py-0.5 text-[10px] font-semibold text-eden-ink hover:text-[#C5A059] transition"
                          title={`Verified review on ${item.source}`}
                        >
                          <span>{item.source}</span>
                          <ExternalLink className="h-2.5 w-2.5 opacity-70" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-eden-inset border border-eden-line px-2.5 py-0.5 text-[10px] font-medium text-eden-muted">
                          {item.source}
                        </span>
                      )
                    )}

                    {item.isFeatured && (
                      <span className="rounded-full bg-[#C5A059]/20 border border-[#C5A059]/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#C5A059] flex items-center gap-1">
                        <Heart className="h-2.5 w-2.5 fill-[#C5A059]" />
                        Featured
                      </span>
                    )}
                  </div>
                </div>

                {item.imageUrl && (
                  <div className="mb-3.5 overflow-hidden rounded-2xl border border-eden-line/60 bg-black/5 aspect-[16/10] relative">
                    <CoastalImage
                      src={item.imageUrl}
                      alt={item.imageAlt || `${item.guestName}'s experience at The Eden`}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover"
                    />
                  </div>
                )}

                <Quote className="h-6 w-6 text-[#C5A059]/30 mb-2" />

                <p className="text-xs sm:text-sm leading-relaxed text-eden-ink/90 font-light italic">
                  &ldquo;{item.reviewText}&rdquo;
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-eden-line/40 flex items-center justify-between gap-3 text-xs">
                <div>
                  <h4 className="font-serif text-sm sm:text-base font-bold text-eden-ink">
                    {item.guestName}
                  </h4>
                  <p className="text-[11px] text-eden-muted">
                    {item.stayContext || "Beachfront Guest"}
                  </p>
                </div>
                <div className="text-[10px] text-eden-muted font-mono shrink-0">
                  {new Date(item.reviewDate || item.createdAt).toLocaleDateString("en-IN", {
                    month: "short",
                    year: "numeric",
                  })}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Empty State: Shown when both Senja and local reviews have 0 items */}
      {approvedReviews.length === 0 && senjaReviewsCount === 0 && (
        <div className="glass-card rounded-[32px] p-8 sm:p-12 text-center border border-canva-camel/30 bg-gradient-to-b from-canva-camel/5 via-transparent to-canva-camel/5 shadow-lg relative overflow-hidden">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-canva-forest text-canva-camel border border-canva-camel/40 shadow-md">
            <Quote className="h-6 w-6 text-[#C5A059]" />
          </div>
          <h3 className="mt-5 font-serif text-2xl sm:text-3xl font-medium tracking-tight text-eden-ink">
            A Peaceful Beachfront Sanctuary Awaits Your Story
          </h3>
          <p className="mt-2.5 max-w-xl mx-auto text-xs sm:text-sm text-eden-muted leading-relaxed">
            We welcome our guests to share their personal reflections and memories of waking up by Tudalli Beach.
            Your notes help fellow travelers discover tranquil, slow coastal living in Murudeshwar.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setModalOpen(true);
              }}
              className="canva-btn-camel py-2.5 px-6 text-xs cursor-pointer shadow-md inline-flex items-center gap-2"
            >
              <MessageSquarePlus className="h-4 w-4" />
              <span>Share Your Experience</span>
            </button>
          </div>
          <p className="mt-4 text-[11px] text-eden-muted/80">
            • Submissions are personally approved by the host before appearing on the public site •
          </p>
        </div>
      )}

      {/* Review Submission Modal Dialog */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#070D18]/75 p-3 sm:p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-modal-title"
            onClick={() => setModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 20 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="glass-card relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-[32px] p-6 sm:p-8 shadow-2xl border border-[#C5A059]/30"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close dialog"
                className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full bg-eden-inset text-eden-ink shadow-sm btn-interactive active:scale-90 hover:scale-105"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="pr-8">
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-canva-camel block mb-1">
                  Share Your Story
                </span>
                <h3
                  id="review-modal-title"
                  className="font-serif text-2xl font-bold tracking-tight text-eden-ink"
                >
                  Leave a Guest Review
                </h3>
                <p className="mt-1 text-xs text-eden-muted leading-relaxed">
                  Help future ocean lovers know what to expect at The Eden. Your review will be published upon quick owner verification.
                </p>
              </div>

              {feedback && (
                <div
                  role="status"
                  className={`mt-4 flex items-start gap-2.5 rounded-2xl p-4 text-xs font-medium ${feedback.success
                      ? "border border-emerald-300 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-200"
                      : "border border-rose-300 bg-rose-50 text-rose-950 dark:bg-rose-950/40 dark:text-rose-200"
                    }`}
                >
                  {feedback.success ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <span>{feedback.msg}</span>
                </div>
              )}

              {feedback?.success ? (
                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="canva-btn-camel py-2.5 px-6 text-xs"
                  >
                    Close Window
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitReview} className="mt-5 space-y-4">
                  {/* Honeypot field - visually hidden to trap spambots */}
                  <div style={{ display: "none" }} aria-hidden="true">
                    <input
                      type="text"
                      name="honeypot_field"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                      tabIndex={-1}
                      autoComplete="off"
                    />
                  </div>

                  {/* Star Rating Selector */}
                  <div>
                    <label
                      htmlFor={ratingId}
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-eden-soft"
                    >
                      Your Rating *
                    </label>
                    <div className="flex items-center gap-2" id={ratingId}>
                      {[1, 2, 3, 4, 5].map((star) => {
                        const active = star <= (hoverRating ?? rating);
                        return (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setRating(star)}
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(null)}
                            className="p-1 cursor-pointer transition-transform hover:scale-125 focus:outline-none"
                            aria-label={`Select ${star} star${star > 1 ? "s" : ""}`}
                          >
                            <Star
                              className={`h-7 w-7 transition-colors ${active
                                  ? "fill-[#C5A059] text-[#C5A059]"
                                  : "text-eden-muted/30 hover:text-[#C5A059]/60"
                                }`}
                            />
                          </button>
                        );
                      })}
                      <span className="ml-2 text-xs font-bold text-canva-camel">
                        {rating} of 5 Stars
                      </span>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="guest-name"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-eden-soft"
                    >
                      Guest Name(s) *
                    </label>
                    <input
                      id="guest-name"
                      type="text"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="e.g. Rahul & Sunita M."
                      className="w-full rounded-2xl border border-eden-line bg-eden-input px-4 py-2.5 text-sm text-eden-ink outline-none transition focus:border-[#C5A059] focus:ring-2 focus:ring-[#C5A059]/35"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="stay-context"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-eden-soft"
                    >
                      Stay Context (Optional)
                    </label>
                    <input
                      id="stay-context"
                      type="text"
                      value={stayContext}
                      onChange={(e) => setStayContext(e.target.value)}
                      placeholder="e.g. Couples Beach Retreat • November 2026"
                      className="w-full rounded-2xl border border-eden-line bg-eden-input px-4 py-2.5 text-sm text-eden-ink outline-none transition focus:border-[#C5A059] focus:ring-2 focus:ring-[#C5A059]/35"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="review-text"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-eden-soft"
                    >
                      Your Experience & Review *
                    </label>
                    <textarea
                      id="review-text"
                      rows={4}
                      required
                      value={reviewText}
                      onChange={(e) => setReviewText(e.target.value)}
                      placeholder="How was the private room, the doorstep beach access, the sunset views, and your stay in Bailur?"
                      className="w-full rounded-2xl border border-eden-line bg-eden-input px-4 py-2.5 text-sm text-eden-ink outline-none transition focus:border-[#C5A059] focus:ring-2 focus:ring-[#C5A059]/35"
                    />
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <span className="text-[11px] text-eden-muted flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-[#C5A059] shrink-0" />
                      Moderated for quality & authentic traveler notes.
                    </span>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="canva-btn-camel flex items-center justify-center gap-2 py-3 px-6 text-xs shadow-md cursor-pointer disabled:opacity-60"
                    >
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      <span>Submit Review</span>
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
