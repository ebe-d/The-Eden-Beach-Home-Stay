"use client";

import { useMemo, useState, useRef } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  Filter,
  Heart,
  ImageIcon,
  Loader2,
  Lock,
  MessageSquare,
  Plus,
  Quote,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UploadCloud,
  X,
  XCircle,
} from "lucide-react";
import type { PublicGuestReview } from "@/db/defaults";
import { REVIEW_SOURCES, type ReviewSource } from "@/db/schema";
import { CoastalImage } from "@/components/CoastalImage";

export function AdminReviewsTab({
  reviews,
  onChange,
  onFeedback,
}: {
  reviews: PublicGuestReview[];
  onChange: (next: PublicGuestReview[]) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [ratingFilter, setRatingFilter] = useState<string>("All");
  const [sourceFilter, setSourceFilter] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  // Editor Modal State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<PublicGuestReview | null>(null);
  const [modalTab, setModalTab] = useState<"edit" | "preview">("edit");
  const [saving, setSaving] = useState(false);

  // Form Fields
  const [formGuestName, setFormGuestName] = useState("");
  const [formRating, setFormRating] = useState(5);
  const [formReviewDate, setFormReviewDate] = useState("");
  const [formSource, setFormSource] = useState<ReviewSource>("Direct Guest Feedback");
  const [formOriginalUrl, setFormOriginalUrl] = useState("");
  const [formStayContext, setFormStayContext] = useState("Coastal Beachfront Stay");
  const [formStatus, setFormStatus] = useState<"pending" | "approved" | "rejected">("approved");
  const [formIsFeatured, setFormIsFeatured] = useState(false);
  const [formReviewText, setFormReviewText] = useState("");
  const [formImageUrl, setFormImageUrl] = useState("");
  const [formImageAlt, setFormImageAlt] = useState("");
  const [formEvidenceImageUrl, setFormEvidenceImageUrl] = useState("");

  // Upload States
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);

  // Separate quick card preview modal
  const [previewItem, setPreviewItem] = useState<PublicGuestReview | null>(null);

  const reviewPhotoInputRef = useRef<HTMLInputElement>(null);
  const evidenceInputRef = useRef<HTMLInputElement>(null);

  const pendingCount = reviews.filter((r) => r.status === "pending").length;
  const approvedCount = reviews.filter((r) => r.status === "approved").length;
  const rejectedCount = reviews.filter((r) => r.status === "rejected").length;

  const filteredReviews = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reviews.filter((r) => {
      if (statusFilter !== "All" && r.status !== statusFilter) return false;
      if (ratingFilter !== "All" && r.rating !== Number(ratingFilter)) return false;
      if (sourceFilter !== "All" && (r.source || "Direct Guest Feedback") !== sourceFilter) return false;
      if (q) {
        const hay = `${r.guestName} ${r.reviewText} ${r.stayContext} ${r.source || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reviews, statusFilter, ratingFilter, sourceFilter, search]);

  function openCreateModal() {
    setEditingReview(null);
    setFormGuestName("");
    setFormRating(5);
    setFormReviewDate(new Date().toISOString().split("T")[0]);
    setFormSource("Direct Guest Feedback");
    setFormOriginalUrl("");
    setFormStayContext("Coastal Beachfront Stay");
    setFormStatus("approved");
    setFormIsFeatured(false);
    setFormReviewText("");
    setFormImageUrl("");
    setFormImageAlt("");
    setFormEvidenceImageUrl("");
    setModalTab("edit");
    setEditorOpen(true);
  }

  function openEditModal(item: PublicGuestReview) {
    setEditingReview(item);
    setFormGuestName(item.guestName);
    setFormRating(item.rating);
    const dateStr = item.reviewDate || item.createdAt;
    setFormReviewDate(dateStr ? new Date(dateStr).toISOString().split("T")[0] : new Date().toISOString().split("T")[0]);
    setFormSource((item.source as ReviewSource) || "Direct Guest Feedback");
    setFormOriginalUrl(item.originalUrl || "");
    setFormStayContext(item.stayContext || "Coastal Beachfront Stay");
    setFormStatus(item.status);
    setFormIsFeatured(Boolean(item.isFeatured));
    setFormReviewText(item.reviewText);
    setFormImageUrl(item.imageUrl || "");
    setFormImageAlt(item.imageAlt || "");
    setFormEvidenceImageUrl(item.evidenceImageUrl || "");
    setModalTab("edit");
    setEditorOpen(true);
  }

  async function handleUploadFile(file: File, isEvidence: boolean) {
    if (isEvidence) setUploadingEvidence(true);
    else setUploadingPhoto(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("category", isEvidence ? "Review Evidence" : "Reviews");

      const res = await fetch("/api/admin/media/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        onFeedback(data.error || "Image upload failed.", true);
        return;
      }

      if (data.items && data.items.length > 0) {
        const permanentUrl = data.items[0].url;
        if (isEvidence) {
          setFormEvidenceImageUrl(permanentUrl);
          onFeedback("Private verification screenshot uploaded!");
        } else {
          setFormImageUrl(permanentUrl);
          if (!formImageAlt) {
            setFormImageAlt(`${formGuestName || "Guest"} stay photo`);
          }
          onFeedback("Review photo uploaded successfully!");
        }
      }
    } catch {
      onFeedback("Network error while uploading image.", true);
    } finally {
      if (isEvidence) setUploadingEvidence(false);
      else setUploadingPhoto(false);
    }
  }

  async function handleSaveReview(e: React.FormEvent) {
    e.preventDefault();
    if (!formGuestName.trim()) {
      onFeedback("Please enter a guest name.", true);
      return;
    }
    if (!formReviewText.trim()) {
      onFeedback("Please enter the review text.", true);
      return;
    }

    setSaving(true);
    const payload = {
      guestName: formGuestName.trim(),
      rating: formRating,
      reviewDate: formReviewDate ? new Date(formReviewDate).toISOString() : new Date().toISOString(),
      source: formSource,
      originalUrl: formOriginalUrl.trim(),
      stayContext: formStayContext.trim() || "Coastal Beachfront Stay",
      status: formStatus,
      isFeatured: formIsFeatured,
      reviewText: formReviewText.trim(),
      imageUrl: formImageUrl.trim(),
      imageAlt: formImageAlt.trim(),
      evidenceImageUrl: formEvidenceImageUrl.trim(),
    };

    try {
      if (editingReview) {
        // Edit existing review
        const res = await fetch(`/api/admin/reviews/${editingReview.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          onFeedback(data.error || "Failed to update review.", true);
          return;
        }

        onChange(reviews.map((r) => (r.id === editingReview.id ? { ...r, ...data.review } : r)));
        onFeedback(`Review from ${formGuestName} updated successfully.`);
      } else {
        // Create new genuine review
        const res = await fetch("/api/admin/reviews", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          onFeedback(data.error || "Failed to add review.", true);
          return;
        }

        onChange([data.review, ...reviews]);
        onFeedback(`Genuine review from ${formGuestName} added and saved!`);
      }

      setEditorOpen(false);
    } catch {
      onFeedback("Network error while saving review.", true);
    } finally {
      setSaving(false);
    }
  }

  async function handlePatchQuick(id: number, patch: Partial<PublicGuestReview>) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/reviews/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });

      const data = await res.json();
      if (!res.ok) {
        onFeedback(data.error || "Failed to update review status.", true);
        return;
      }

      onChange(reviews.map((r) => (r.id === id ? { ...r, ...data.review } : r)));
      onFeedback(
        patch.status === "approved"
          ? "Review approved and published to live website!"
          : patch.status === "rejected"
          ? "Review marked as rejected."
          : patch.isFeatured !== undefined
          ? patch.isFeatured
            ? "Review marked as Featured!"
            : "Review un-featured."
          : "Review updated."
      );
    } catch {
      onFeedback("Network error while updating review.", true);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteReview(id: number) {
    if (!confirm("Are you sure you want to permanently delete this guest review? This action cannot be undone.")) {
      return;
    }
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/reviews/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        onFeedback(data.error || "Failed to delete review.", true);
        return;
      }
      onChange(reviews.filter((r) => r.id !== id));
      onFeedback("Review deleted successfully.");
    } catch {
      onFeedback("Network error while deleting review.", true);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Banner with Stats & Add Button */}
      <div className="glass-card rounded-[28px] p-6 border border-[#C5A059]/25 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C5A059]/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#C5A059] border border-[#C5A059]/30">
            <MessageSquare className="h-3.5 w-3.5" />
            Guest Reviews & Verification
          </span>
          <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-eden-ink">
            Authentic Guest Feedback & Stories
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-eden-muted max-w-xl leading-relaxed">
            Manage genuine reviews, verified external feedback (Google Maps, TripAdvisor), and photo evidence.
            Reviews marked as approved appear on the live website.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={openCreateModal}
            className="canva-btn-camel flex items-center gap-2 py-2.5 px-5 text-xs shadow-md cursor-pointer rounded-full font-bold"
          >
            <Plus className="h-4 w-4" />
            <span>Add Genuine Review</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="glass-card rounded-[24px] p-4 sm:p-5 border border-eden-line/60 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Status Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStatusFilter("All")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === "All"
                  ? "bg-[#C5A059] text-[#080E1A] shadow-md font-bold"
                  : "bg-eden-inset text-eden-ink hover:bg-eden-surface border border-eden-line"
              }`}
            >
              All ({reviews.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("approved")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === "approved"
                  ? "bg-emerald-600 text-white shadow-md font-bold"
                  : "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/20 border border-emerald-500/20"
              }`}
            >
              Approved ({approvedCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("pending")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === "pending"
                  ? "bg-amber-600 text-white shadow-md font-bold"
                  : "bg-amber-500/10 text-amber-800 dark:text-amber-200 hover:bg-amber-500/20 border border-amber-500/20"
              }`}
            >
              Pending Moderation ({pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("rejected")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === "rejected"
                  ? "bg-rose-600 text-white shadow-md font-bold"
                  : "bg-rose-500/10 text-rose-800 dark:text-rose-200 hover:bg-rose-500/20 border border-rose-500/20"
              }`}
            >
              Rejected ({rejectedCount})
            </button>
          </div>

          {/* Rating & Source Dropdown Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-xs text-eden-muted">
              <Filter className="h-3.5 w-3.5" />
              <span>Rating:</span>
            </div>
            <select
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value)}
              className="rounded-xl border border-eden-line bg-eden-input px-3 py-1.5 text-xs text-eden-ink outline-none"
            >
              <option value="All">All Ratings</option>
              <option value="5">5 Stars</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
              <option value="2">2 Stars</option>
              <option value="1">1 Star</option>
            </select>

            <div className="flex items-center gap-1.5 text-xs text-eden-muted ml-2">
              <span>Source:</span>
            </div>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="rounded-xl border border-eden-line bg-eden-input px-3 py-1.5 text-xs text-eden-ink outline-none"
            >
              <option value="All">All Sources</option>
              {REVIEW_SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-eden-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by guest name, review text, stay notes, or platform..."
            className="w-full rounded-2xl border border-eden-line bg-eden-input py-2.5 pl-10 pr-4 text-xs sm:text-sm text-eden-ink outline-none focus:border-[#C5A059]"
          />
        </div>
      </div>

      {/* Reviews Cards List */}
      {filteredReviews.length === 0 ? (
        <div className="glass-card rounded-[28px] p-10 text-center border border-eden-line/60 space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#C5A059]/10 text-[#C5A059] border border-[#C5A059]/25">
            <Sparkles className="h-6 w-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="font-serif text-lg sm:text-xl font-bold text-eden-ink">
              {reviews.length === 0
                ? "No Genuine Reviews Yet"
                : "No Reviews Match Your Current Filter"}
            </h3>
            <p className="text-xs sm:text-sm text-eden-muted leading-relaxed">
              {reviews.length === 0
                ? "The guestbook is completely clean with zero fake entries. You can add genuine guest reviews manually or wait for incoming guest submissions."
                : "Try resetting your search query or switching filters to view all reviews."}
            </p>
          </div>
          {reviews.length === 0 && (
            <button
              type="button"
              onClick={openCreateModal}
              className="canva-btn-camel inline-flex items-center gap-2 py-2.5 px-5 text-xs rounded-full font-bold shadow-md"
            >
              <Plus className="h-4 w-4" />
              <span>Add Your First Genuine Review</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-5">
          {filteredReviews.map((r) => {
            const isBusy = busyId === r.id;
            return (
              <article
                key={r.id}
                className={`glass-card rounded-[26px] p-5 sm:p-6 transition-all duration-200 border ${
                  r.status === "pending"
                    ? "border-amber-400/50 bg-amber-500/5"
                    : r.status === "approved"
                    ? "border-emerald-500/30"
                    : "border-rose-300/40 opacity-75"
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                  <div className="space-y-3 flex-1 min-w-0">
                    {/* Header line: Guest name, source, status, featured */}
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="font-serif text-lg sm:text-xl font-bold text-eden-ink">
                        {r.guestName}
                      </h3>

                      {/* Source badge with link if provided */}
                      {r.source && (
                        r.originalUrl ? (
                          <a
                            href={r.originalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-eden-inset border border-eden-line px-2.5 py-0.5 text-[10px] font-semibold text-eden-ink hover:text-[#C5A059] transition"
                            title={`Verified on ${r.source}`}
                          >
                            <span>{r.source}</span>
                            <ExternalLink className="h-2.5 w-2.5 opacity-70" />
                          </a>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-eden-inset border border-eden-line px-2.5 py-0.5 text-[10px] font-semibold text-eden-muted">
                            {r.source}
                          </span>
                        )
                      )}

                      {/* Status Badge */}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          r.status === "approved"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                            : r.status === "rejected"
                            ? "bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30"
                            : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                        }`}
                      >
                        {r.status}
                      </span>

                      {/* Featured Badge */}
                      {r.isFeatured && (
                        <span className="rounded-full bg-[#C5A059]/20 text-[#C5A059] border border-[#C5A059]/40 px-2 py-0.5 text-[10px] font-bold uppercase flex items-center gap-1">
                          <Heart className="h-2.5 w-2.5 fill-[#C5A059]" />
                          Featured
                        </span>
                      )}
                    </div>

                    {/* Star Rating and Date */}
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <div className="flex items-center gap-1 text-[#C5A059]">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`h-4 w-4 ${
                              s <= r.rating ? "fill-[#C5A059] text-[#C5A059]" : "text-eden-muted/30"
                            }`}
                          />
                        ))}
                        <span className="ml-1 text-xs font-bold text-eden-muted">
                          ({r.rating} / 5)
                        </span>
                      </div>
                      <span className="text-eden-muted">•</span>
                      <span className="text-eden-muted">
                        Review Date: {new Date(r.reviewDate || r.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                      {r.stayContext && (
                        <>
                          <span className="text-eden-muted">•</span>
                          <span className="text-xs text-eden-soft font-medium">{r.stayContext}</span>
                        </>
                      )}
                    </div>

                    {/* Review Narrative */}
                    <p className="text-xs sm:text-sm leading-relaxed text-eden-ink/90 italic bg-eden-inset/40 p-3.5 rounded-2xl border border-eden-line/40">
                      &ldquo;{r.reviewText}&rdquo;
                    </p>

                    {/* Photos & Evidence Thumbnails */}
                    <div className="flex flex-wrap items-center gap-4 pt-1">
                      {/* Public Review Photo */}
                      {r.imageUrl && (
                        <div className="flex items-center gap-2 bg-eden-inset p-2 rounded-xl border border-eden-line">
                          <div className="relative h-12 w-16 overflow-hidden rounded-lg bg-black/10">
                            <CoastalImage
                              src={r.imageUrl}
                              alt={r.imageAlt || "Review photo"}
                              fill
                              sizes="64px"
                              className="object-cover"
                            />
                          </div>
                          <div className="text-[11px] pr-2">
                            <span className="font-bold text-eden-ink block">Public Photo</span>
                            <span className="text-eden-muted truncate max-w-[120px] block">
                              {r.imageAlt || "Attached image"}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Private Evidence Screenshot */}
                      {r.evidenceImageUrl && (
                        <div className="flex items-center gap-2 bg-amber-500/10 dark:bg-amber-950/30 p-2 rounded-xl border border-amber-500/30">
                          <div className="relative h-12 w-16 overflow-hidden rounded-lg bg-black/10">
                            <CoastalImage
                              src={r.evidenceImageUrl}
                              alt="Review evidence"
                              fill
                              sizes="64px"
                              className="object-cover"
                            />
                          </div>
                          <div className="text-[11px] pr-2">
                            <span className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                              <Lock className="h-3 w-3" />
                              Private Evidence
                            </span>
                            <span className="text-amber-700/80 dark:text-amber-400/80 block">
                              Verified external proof
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex flex-wrap lg:flex-col items-stretch gap-2 shrink-0 lg:w-40 pt-3 lg:pt-0 border-t lg:border-t-0 border-eden-line/40">
                    {r.status !== "approved" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handlePatchQuick(r.id, { status: "approved" })}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-semibold shadow-sm transition active:scale-95 cursor-pointer"
                      >
                        {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                        <span>Approve</span>
                      </button>
                    )}

                    {r.status !== "rejected" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handlePatchQuick(r.id, { status: "rejected" })}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200 border border-rose-300 dark:border-rose-700/50 px-3 py-1.5 text-xs font-semibold transition active:scale-95 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handlePatchQuick(r.id, { isFeatured: !r.isFeatured })}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition active:scale-95 cursor-pointer ${
                        r.isFeatured
                          ? "bg-[#C5A059] text-white border-[#C5A059]"
                          : "bg-eden-inset text-eden-ink hover:bg-eden-surface border-eden-line"
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${r.isFeatured ? "fill-white" : ""}`} />
                      <span>{r.isFeatured ? "Featured" : "Mark Featured"}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEditModal(r)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-eden-inset hover:bg-eden-surface text-eden-ink border border-eden-line px-3 py-1.5 text-xs font-semibold transition active:scale-95 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5 text-eden-muted" />
                      <span>Edit Details</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPreviewItem(r)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-eden-inset hover:bg-eden-surface text-eden-ink border border-eden-line px-3 py-1.5 text-xs font-semibold transition active:scale-95 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5 text-eden-muted" />
                      <span>Public Preview</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteReview(r.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-transparent hover:bg-rose-500/10 text-rose-600 px-3 py-1 text-xs font-semibold transition cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Review Modal */}
      {editorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-4 backdrop-blur-sm animate-fade-in"
        >
          <div className="glass-card relative flex flex-col h-[94vh] w-full max-w-3xl overflow-hidden rounded-[32px] border border-[#C5A059]/35 bg-eden-surface shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-eden-line/60 p-4 sm:px-6 bg-eden-inset">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#042E09] text-[#B28051]">
                  <Edit3 className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-serif text-lg sm:text-xl font-bold text-eden-ink">
                    {editingReview ? `Edit Review #${editingReview.id}` : "Add Genuine Guest Review"}
                  </h3>
                  <p className="text-xs text-eden-muted">
                    {editingReview
                      ? "Edit guest testimonial, star rating, source attribution, and attached photos."
                      : "Manually log a genuine review received from Google Maps, TripAdvisor, or direct feedback."}
                  </p>
                </div>
              </div>

              {/* View/Edit Switcher */}
              <div className="flex items-center gap-2">
                <div className="flex items-center rounded-xl bg-eden-surface p-1 border border-eden-line/60">
                  <button
                    type="button"
                    onClick={() => setModalTab("edit")}
                    className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                      modalTab === "edit"
                        ? "bg-[#C5A059] text-white shadow-sm"
                        : "text-eden-muted hover:text-eden-ink"
                    }`}
                  >
                    Edit Details
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalTab("preview")}
                    className={`rounded-lg px-3 py-1 text-xs font-bold transition flex items-center gap-1 ${
                      modalTab === "preview"
                        ? "bg-[#C5A059] text-white shadow-sm"
                        : "text-eden-muted hover:text-eden-ink"
                    }`}
                  >
                    <Eye className="h-3 w-3" />
                    <span>Card Preview</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="p-2 text-eden-muted hover:text-eden-ink rounded-full hover:bg-black/5"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-7">
              {modalTab === "edit" ? (
                <form id="review-editor-form" onSubmit={handleSaveReview} className="space-y-6">
                  {/* Row 1: Guest Name & Rating */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-eden-soft mb-1">
                        Guest Name(s) *
                      </label>
                      <input
                        type="text"
                        required
                        value={formGuestName}
                        onChange={(e) => setFormGuestName(e.target.value)}
                        placeholder="e.g. Ramesh & Sneha K."
                        className="w-full rounded-2xl border border-eden-line bg-eden-input px-4 py-2 text-sm text-eden-ink outline-none focus:border-[#C5A059]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-eden-soft mb-1">
                        Star Rating (1 to 5) *
                      </label>
                      <div className="flex items-center gap-2 pt-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setFormRating(star)}
                            className="p-1 cursor-pointer transition-transform hover:scale-125 focus:outline-none"
                          >
                            <Star
                              className={`h-6 w-6 transition-colors ${
                                star <= formRating
                                  ? "fill-[#C5A059] text-[#C5A059]"
                                  : "text-eden-muted/30 hover:text-[#C5A059]/60"
                              }`}
                            />
                          </button>
                        ))}
                        <span className="ml-2 text-xs font-bold text-[#C5A059]">
                          {formRating} of 5 Stars
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Source, Original URL, Date */}
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-eden-soft mb-1">
                        Review Source Platform *
                      </label>
                      <select
                        value={formSource}
                        onChange={(e) => setFormSource(e.target.value as ReviewSource)}
                        className="w-full rounded-2xl border border-eden-line bg-eden-input px-3.5 py-2 text-xs text-eden-ink outline-none focus:border-[#C5A059]"
                      >
                        {REVIEW_SOURCES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-eden-soft mb-1">
                        Original Review Link (Optional)
                      </label>
                      <input
                        type="url"
                        value={formOriginalUrl}
                        onChange={(e) => setFormOriginalUrl(e.target.value)}
                        placeholder="https://maps.google.com/..."
                        className="w-full rounded-2xl border border-eden-line bg-eden-input px-3.5 py-2 text-xs text-eden-ink outline-none focus:border-[#C5A059]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-eden-soft mb-1">
                        Review Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={formReviewDate}
                        onChange={(e) => setFormReviewDate(e.target.value)}
                        className="w-full rounded-2xl border border-eden-line bg-eden-input px-3.5 py-2 text-xs text-eden-ink outline-none focus:border-[#C5A059]"
                      />
                    </div>
                  </div>

                  {/* Row 3: Stay Context & Status Controls */}
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-eden-soft mb-1">
                        Stay Context Description
                      </label>
                      <input
                        type="text"
                        value={formStayContext}
                        onChange={(e) => setFormStayContext(e.target.value)}
                        placeholder="e.g. Couples Beach Retreat • November 2026"
                        className="w-full rounded-2xl border border-eden-line bg-eden-input px-4 py-2 text-xs text-eden-ink outline-none focus:border-[#C5A059]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-eden-soft mb-1">
                        Publication Status
                      </label>
                      <select
                        value={formStatus}
                        onChange={(e) => setFormStatus(e.target.value as any)}
                        className="w-full rounded-2xl border border-eden-line bg-eden-input px-3.5 py-2 text-xs text-eden-ink outline-none focus:border-[#C5A059]"
                      >
                        <option value="approved">Approved (Live on Site)</option>
                        <option value="pending">Pending Moderation</option>
                        <option value="rejected">Rejected (Unpublished)</option>
                      </select>
                    </div>
                  </div>

                  {/* Featured Toggle */}
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      id="form-is-featured"
                      type="checkbox"
                      checked={formIsFeatured}
                      onChange={(e) => setFormIsFeatured(e.target.checked)}
                      className="h-4 w-4 rounded border-eden-line accent-[#C5A059]"
                    />
                    <label htmlFor="form-is-featured" className="text-xs font-semibold text-eden-ink cursor-pointer">
                      Mark as Featured Review (prominently highlighted on homepage)
                    </label>
                  </div>

                  {/* Review Text */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-eden-soft mb-1">
                      Guest Review Narrative *
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={formReviewText}
                      onChange={(e) => setFormReviewText(e.target.value)}
                      placeholder="Write or paste the guest's authentic review here..."
                      className="w-full rounded-2xl border border-eden-line bg-eden-input p-3.5 text-xs sm:text-sm text-eden-ink outline-none focus:border-[#C5A059] leading-relaxed"
                    />
                  </div>

                  {/* PART 3: Photo Management */}
                  <div className="p-4 sm:p-5 rounded-2xl border border-eden-line bg-eden-inset space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <ImageIcon className="h-4 w-4 text-[#C5A059]" />
                        <span className="text-xs font-bold uppercase tracking-wider text-eden-ink">
                          Guest Stay Photo (Publicly Displayed on Review Card)
                        </span>
                      </div>
                      <span className="text-[11px] text-eden-muted">Optional</span>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 items-start">
                      <div className="space-y-3">
                        <input
                          type="file"
                          ref={reviewPhotoInputRef}
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleUploadFile(file, false);
                          }}
                        />

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={uploadingPhoto}
                            onClick={() => reviewPhotoInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-eden-surface border border-eden-line px-3.5 py-2 text-xs font-semibold text-eden-ink hover:border-[#C5A059] transition cursor-pointer"
                          >
                            {uploadingPhoto ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5 text-[#C5A059]" />}
                            <span>{formImageUrl ? "Replace Photo" : "Upload Image"}</span>
                          </button>

                          {formImageUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                setFormImageUrl("");
                                setFormImageAlt("");
                              }}
                              className="text-xs text-rose-600 hover:underline px-2"
                            >
                              Remove
                            </button>
                          )}
                        </div>

                        <div>
                          <label className="block text-[11px] text-eden-muted mb-1 font-semibold">
                            Or paste permanent Image URL
                          </label>
                          <input
                            type="text"
                            value={formImageUrl}
                            onChange={(e) => setFormImageUrl(e.target.value)}
                            placeholder="https://... or /uploads/..."
                            className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-1.5 text-xs text-eden-ink"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] text-eden-muted mb-1 font-semibold">
                            Image Alt Text (Accessibility)
                          </label>
                          <input
                            type="text"
                            value={formImageAlt}
                            onChange={(e) => setFormImageAlt(e.target.value)}
                            placeholder="e.g. Ocean view from Tudalli Beach stay"
                            className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-1.5 text-xs text-eden-ink"
                          />
                        </div>
                      </div>

                      {/* Photo Thumbnail Preview */}
                      <div className="flex items-center justify-center border border-dashed border-eden-line/80 rounded-2xl h-36 bg-black/5 overflow-hidden relative">
                        {formImageUrl ? (
                          <CoastalImage
                            src={formImageUrl}
                            alt={formImageAlt || "Uploaded review photo"}
                            fill
                            sizes="200px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="text-center p-3 text-eden-muted">
                            <ImageIcon className="h-6 w-6 mx-auto mb-1 opacity-50" />
                            <span className="text-[11px] block">No photo uploaded</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* PART 2 & PART 5: Private Verification Evidence */}
                  <div className="p-4 sm:p-5 rounded-2xl border border-amber-500/30 bg-amber-500/5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Lock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                        <span className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200">
                          Private Owner Evidence Screenshot (Never Shown to Visitors)
                        </span>
                      </div>
                      <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-300">
                        Internal Verification
                      </span>
                    </div>

                    <p className="text-xs text-amber-800/80 dark:text-amber-300/80 leading-relaxed">
                      Upload a screenshot of the genuine external review (Google Maps, TripAdvisor review, guest WhatsApp feedback) to prove authenticity. This file is kept completely private for owner records and will never be rendered to public visitors.
                    </p>

                    <div className="grid gap-4 sm:grid-cols-2 items-start">
                      <div className="space-y-3">
                        <input
                          type="file"
                          ref={evidenceInputRef}
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleUploadFile(file, true);
                          }}
                        />

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={uploadingEvidence}
                            onClick={() => evidenceInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-eden-surface border border-eden-line px-3.5 py-2 text-xs font-semibold text-eden-ink hover:border-amber-500 transition cursor-pointer"
                          >
                            {uploadingEvidence ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />}
                            <span>{formEvidenceImageUrl ? "Replace Screenshot" : "Upload Evidence"}</span>
                          </button>

                          {formEvidenceImageUrl && (
                            <button
                              type="button"
                              onClick={() => setFormEvidenceImageUrl("")}
                              className="text-xs text-rose-600 hover:underline px-2"
                            >
                              Remove
                            </button>
                          )}
                        </div>

                        <div>
                          <label className="block text-[11px] text-eden-muted mb-1 font-semibold">
                            Or paste Evidence Image URL
                          </label>
                          <input
                            type="text"
                            value={formEvidenceImageUrl}
                            onChange={(e) => setFormEvidenceImageUrl(e.target.value)}
                            placeholder="https://... or /uploads/..."
                            className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-1.5 text-xs text-eden-ink"
                          />
                        </div>
                      </div>

                      {/* Evidence Thumbnail Preview */}
                      <div className="flex items-center justify-center border border-dashed border-amber-500/30 rounded-2xl h-36 bg-black/5 overflow-hidden relative">
                        {formEvidenceImageUrl ? (
                          <CoastalImage
                            src={formEvidenceImageUrl}
                            alt="Private evidence screenshot"
                            fill
                            sizes="200px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="text-center p-3 text-eden-muted">
                            <Lock className="h-6 w-6 mx-auto mb-1 opacity-50" />
                            <span className="text-[11px] block">No verification screenshot</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </form>
              ) : (
                /* In-Modal Public Card Preview */
                <div className="space-y-4 max-w-lg mx-auto py-2">
                  <div className="flex items-center justify-between border-b border-eden-line/60 pb-2">
                    <span className="text-xs font-bold text-eden-muted uppercase tracking-wider">
                      Live Visitor Card Simulation
                    </span>
                    <span className="text-xs font-bold text-[#C5A059]">
                      Status: {formStatus}
                    </span>
                  </div>

                  <article
                    className={`glass-card rounded-[26px] p-6 flex flex-col justify-between transition-all duration-300 shadow-xl ${
                      formIsFeatured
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
                                star <= formRating
                                  ? "fill-[#C5A059] text-[#C5A059]"
                                  : "text-eden-muted/30"
                              }`}
                            />
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {formSource && (
                            formOriginalUrl ? (
                              <span
                                className="inline-flex items-center gap-1 rounded-full bg-eden-inset border border-eden-line px-2.5 py-0.5 text-[10px] font-semibold text-eden-ink"
                              >
                                <span>{formSource}</span>
                                <ExternalLink className="h-2.5 w-2.5 opacity-70" />
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-full bg-eden-inset border border-eden-line px-2.5 py-0.5 text-[10px] font-medium text-eden-muted">
                                {formSource}
                              </span>
                            )
                          )}

                          {formIsFeatured && (
                            <span className="rounded-full bg-[#C5A059]/20 border border-[#C5A059]/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#C5A059] flex items-center gap-1">
                              <Heart className="h-2.5 w-2.5 fill-[#C5A059]" />
                              Featured
                            </span>
                          )}
                        </div>
                      </div>

                      {formImageUrl && (
                        <div className="mb-3.5 overflow-hidden rounded-2xl border border-eden-line/60 bg-black/5 aspect-[16/10] relative">
                          <CoastalImage
                            src={formImageUrl}
                            alt={formImageAlt || "Attached review photo"}
                            fill
                            sizes="400px"
                            className="object-cover"
                          />
                        </div>
                      )}

                      <Quote className="h-6 w-6 text-[#C5A059]/30 mb-2" />

                      <p className="text-xs sm:text-sm leading-relaxed text-eden-ink/90 font-light italic">
                        &ldquo;{formReviewText || "Your review text preview will appear here."}&rdquo;
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-eden-line/40 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <h4 className="font-serif text-sm sm:text-base font-bold text-eden-ink">
                          {formGuestName || "Guest Name"}
                        </h4>
                        <p className="text-[11px] text-eden-muted">
                          {formStayContext || "Beachfront Guest"}
                        </p>
                      </div>
                      <div className="text-[10px] text-eden-muted font-mono shrink-0">
                        {formReviewDate
                          ? new Date(formReviewDate).toLocaleDateString("en-IN", {
                              month: "short",
                              year: "numeric",
                            })
                          : new Date().toLocaleDateString("en-IN", {
                              month: "short",
                              year: "numeric",
                            })}
                      </div>
                    </div>
                  </article>
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="flex items-center justify-between border-t border-eden-line/60 p-4 sm:px-6 bg-eden-inset">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-full bg-eden-surface border border-eden-line px-4 py-2 text-xs font-semibold text-eden-ink hover:bg-eden-inset transition"
              >
                Cancel
              </button>

              <button
                type="submit"
                form="review-editor-form"
                disabled={saving || uploadingPhoto || uploadingEvidence}
                className="canva-btn-camel py-2.5 px-6 text-xs flex items-center gap-2 shadow-md rounded-full font-bold cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>{editingReview ? "Save Changes" : "Publish Genuine Review"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Standalone Card Preview Modal */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in"
        >
          <div className="glass-card relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[32px] p-6 sm:p-8 shadow-2xl border border-[#C5A059]/35 bg-eden-surface">
            <button
              type="button"
              onClick={() => setPreviewItem(null)}
              className="absolute right-5 top-5 p-2 text-eden-muted hover:text-eden-ink rounded-full hover:bg-black/5"
            >
              <X className="h-5 w-5" />
            </button>

            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#C5A059] block mb-1">
              Public Website Preview
            </span>
            <h3 className="font-serif text-xl font-bold text-eden-ink mb-4">
              Review Card View
            </h3>

            <article
              className={`glass-card rounded-[26px] p-6 flex flex-col justify-between transition-all duration-300 shadow-xl ${
                previewItem.isFeatured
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
                          star <= previewItem.rating
                            ? "fill-[#C5A059] text-[#C5A059]"
                            : "text-eden-muted/30"
                        }`}
                      />
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {previewItem.source && (
                      previewItem.originalUrl ? (
                        <a
                          href={previewItem.originalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-eden-inset border border-eden-line px-2.5 py-0.5 text-[10px] font-semibold text-eden-ink hover:text-[#C5A059] transition"
                        >
                          <span>{previewItem.source}</span>
                          <ExternalLink className="h-2.5 w-2.5 opacity-70" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-eden-inset border border-eden-line px-2.5 py-0.5 text-[10px] font-medium text-eden-muted">
                          {previewItem.source}
                        </span>
                      )
                    )}

                    {previewItem.isFeatured && (
                      <span className="rounded-full bg-[#C5A059]/20 border border-[#C5A059]/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#C5A059] flex items-center gap-1">
                        <Heart className="h-2.5 w-2.5 fill-[#C5A059]" />
                        Featured
                      </span>
                    )}
                  </div>
                </div>

                {previewItem.imageUrl && (
                  <div className="mb-3.5 overflow-hidden rounded-2xl border border-eden-line/60 bg-black/5 aspect-[16/10] relative">
                    <CoastalImage
                      src={previewItem.imageUrl}
                      alt={previewItem.imageAlt || "Review photo"}
                      fill
                      sizes="400px"
                      className="object-cover"
                    />
                  </div>
                )}

                <Quote className="h-6 w-6 text-[#C5A059]/30 mb-2" />

                <p className="text-xs sm:text-sm leading-relaxed text-eden-ink/90 font-light italic">
                  &ldquo;{previewItem.reviewText}&rdquo;
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-eden-line/40 flex items-center justify-between gap-3 text-xs">
                <div>
                  <h4 className="font-serif text-sm sm:text-base font-bold text-eden-ink">
                    {previewItem.guestName}
                  </h4>
                  <p className="text-[11px] text-eden-muted">
                    {previewItem.stayContext || "Beachfront Guest"}
                  </p>
                </div>
                <div className="text-[10px] text-eden-muted font-mono shrink-0">
                  {new Date(previewItem.reviewDate || previewItem.createdAt).toLocaleDateString("en-IN", {
                    month: "short",
                    year: "numeric",
                  })}
                </div>
              </div>
            </article>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="canva-btn-camel py-2 px-5 text-xs rounded-full font-bold"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
