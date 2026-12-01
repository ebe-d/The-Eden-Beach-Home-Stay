"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import type { PublicCoastGuideSpot, PublicMediaItem } from "@/db/defaults";
import {
  COAST_DESTINATIONS,
  normalizeCoastDestination,
  type CoastDestination,
} from "@/db/schema";
import { AdminImageUploadPreview } from "./AdminImageUploadPreview";

export function AdminCoastGuideTab({
  guides,
  mediaItems = [],
  onMediaUploaded,
  onChange,
  onFeedback,
}: {
  guides: PublicCoastGuideSpot[];
  mediaItems?: PublicMediaItem[];
  onMediaUploaded?: (items: PublicMediaItem[]) => void;
  onChange: (next: PublicCoastGuideSpot[]) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingVisible, setEditingVisible] = useState(true);
  const [destination, setDestination] = useState<CoastDestination>("Murdeshwar");
  const [spotName, setSpotName] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [visitorNotes, setVisitorNotes] = useState("");
  const [mapUrl, setMapUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [savedImageUrl, setSavedImageUrl] = useState("");
  const [sortOrder, setSortOrder] = useState(guides.length + 1);
  const [busy, setBusy] = useState(false);
  const [formFeedback, setFormFeedback] = useState<{
    msg: string;
    isError?: boolean;
  } | null>(null);

  function reportInline(msg: string, isError = false) {
    setFormFeedback({ msg, isError });
    onFeedback(msg, isError);
  }

  function startEdit(spot: PublicCoastGuideSpot) {
    setEditingId(spot.id);
    setEditingVisible(spot.isVisible);
    setDestination(normalizeCoastDestination(spot.destination));
    setSpotName(spot.spotName);
    setShortDescription(spot.shortDescription);
    setVisitorNotes(spot.visitorNotes);
    setMapUrl(spot.mapUrl);
    setImageUrl(spot.imageUrl);
    setSavedImageUrl(spot.imageUrl);
    setSortOrder(spot.sortOrder);
    setFormFeedback(null);
  }

  function resetForm(preserveFeedback = false) {
    setEditingId(null);
    setEditingVisible(true);
    setSpotName("");
    setShortDescription("");
    setVisitorNotes("");
    setMapUrl("");
    setImageUrl("");
    setSavedImageUrl("");
    setSortOrder(guides.length + 1);
    if (!preserveFeedback) {
      setFormFeedback(null);
    }
  }

  async function saveSpot(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormFeedback(null);
    try {
      const endpoint = editingId
        ? `/api/admin/coast-guides/${editingId}`
        : "/api/admin/coast-guides";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destination: normalizeCoastDestination(destination),
          spotName,
          shortDescription,
          visitorNotes,
          mapUrl,
          imageUrl,
          sortOrder,
          isVisible: editingId ? editingVisible : true,
        }),
      });
      const data = (await res.json()) as {
        guide?: PublicCoastGuideSpot;
        error?: string;
      };
      if (!res.ok || !data.guide) {
        reportInline(data.error || "Failed to save guide item.", true);
        return;
      }

      const savedGuide: PublicCoastGuideSpot = {
        ...data.guide,
        destination: normalizeCoastDestination(data.guide.destination),
      };

      if (editingId) {
        onChange(guides.map((g) => (g.id === editingId ? savedGuide : g)));
        reportInline(`Saved changes to "${savedGuide.spotName}".`);
      } else {
        onChange([...guides, savedGuide]);
        reportInline(`Added "${savedGuide.spotName}" to Explore Coast.`);
      }
      resetForm(true);
    } catch {
      reportInline("Network error while saving guide item.", true);
    } finally {
      setBusy(false);
    }
  }

  async function toggleVisible(spot: PublicCoastGuideSpot) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/coast-guides/${spot.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isVisible: !spot.isVisible }),
      });
      const data = (await res.json()) as { guide?: PublicCoastGuideSpot; error?: string };
      if (!res.ok || !data.guide) {
        reportInline(data.error || "Could not toggle visibility.", true);
        return;
      }
      const updatedGuide: PublicCoastGuideSpot = {
        ...data.guide,
        destination: normalizeCoastDestination(data.guide.destination),
      };
      onChange(guides.map((g) => (g.id === spot.id ? updatedGuide : g)));
      reportInline(
        `"${updatedGuide.spotName}" is now ${updatedGuide.isVisible ? "visible" : "hidden"} on the public site.`
      );
    } catch {
      reportInline("Network error while updating visibility.", true);
    } finally {
      setBusy(false);
    }
  }

  async function deleteSpot(id: number) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/coast-guides/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        reportInline("Could not delete coastal stop.", true);
        return;
      }
      onChange(guides.filter((g) => g.id !== id));
      reportInline("Removed coastal guide stop.");
    } catch {
      reportInline("Network error while deleting coastal stop.", true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={saveSpot}
        className="glass-card rounded-[26px] p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-eden-ink">
            {editingId ? "Edit Coastal Guide Entry" : "Add Coastal Guide Entry"}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={() => resetForm()}
              className="rounded-full border border-eden-line bg-eden-inset px-3.5 py-1 text-xs font-semibold text-eden-ink"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <p className="text-xs text-eden-muted">
          Keep descriptions practical and avoid guessing exact travel durations, distances,
          or opening times.
        </p>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-eden-soft">
              Destination Town *
            </label>
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value as CoastDestination)}
              className="w-full rounded-2xl border border-eden-line bg-eden-input px-3.5 py-2 text-sm text-eden-ink"
            >
              {COAST_DESTINATIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-eden-soft">
              Attraction / Spot Name *
            </label>
            <input
              type="text"
              required
              value={spotName}
              onChange={(e) => setSpotName(e.target.value)}
              className="w-full rounded-2xl border border-eden-line bg-eden-input px-3.5 py-2 text-sm text-eden-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-eden-soft">
              Sort Order
            </label>
            <input
              type="number"
              min={0}
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              className="w-full rounded-2xl border border-eden-line bg-eden-input px-3.5 py-2 text-sm text-eden-ink"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <AdminImageUploadPreview
              label="Destination Photograph"
              value={imageUrl}
              savedValue={editingId ? savedImageUrl : undefined}
              onChange={setImageUrl}
              previewVariant="coast-card"
              previewMeta={{
                badge: destination,
                title: spotName || "Coastal Destination Preview",
                caption: shortDescription,
              }}
              mediaItems={mediaItems}
              onMediaUploaded={onMediaUploaded}
              onFeedback={onFeedback}
              uploadCategory="CMS Asset"
              required
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-eden-soft">
              Google Maps URL *
            </label>
            <input
              type="url"
              required
              value={mapUrl}
              onChange={(e) => setMapUrl(e.target.value)}
              className="w-full rounded-2xl border border-eden-line bg-eden-input px-3.5 py-2 text-sm text-eden-ink"
            />
          </div>
          <div className="col-span-full">
            <label className="mb-1 block text-xs font-semibold text-eden-soft">
              Short Description *
            </label>
            <textarea
              rows={2}
              required
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              className="w-full rounded-2xl border border-eden-line bg-eden-input px-3.5 py-2 text-sm text-eden-ink"
            />
          </div>
          <div className="col-span-full">
            <label className="mb-1 block text-xs font-semibold text-eden-soft">
              Practical Visitor Notes *
            </label>
            <textarea
              rows={2}
              required
              value={visitorNotes}
              onChange={(e) => setVisitorNotes(e.target.value)}
              className="w-full rounded-2xl border border-eden-line bg-eden-input px-3.5 py-2 text-sm text-eden-ink"
            />
          </div>
        </div>

        {formFeedback && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-semibold ${
              formFeedback.isError
                ? "border border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200"
                : "border border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200"
            }`}
          >
            <div className="flex items-center gap-2">
              {formFeedback.isError ? (
                <AlertCircle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span>{formFeedback.msg}</span>
            </div>
            <button
              type="button"
              onClick={() => setFormFeedback(null)}
              className="cursor-pointer underline font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-eden-btn px-5 py-2.5 text-sm font-semibold text-eden-btn-ink transition hover:bg-eden-btn-hover"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : editingId ? (
              <Save className="h-4 w-4" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            {busy
              ? "Saving..."
              : editingId
              ? "Update Coastal Stop"
              : "Add Coastal Stop"}
          </button>

          {editingId && imageUrl.trim() !== savedImageUrl.trim() && (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
              Unsaved photo selection — click Update Coastal Stop to save.
            </span>
          )}
        </div>
      </form>

      <div className="grid gap-4 md:grid-cols-2">
        {guides.map((spot) => (
          <article
            key={spot.id}
            className="glass-card rounded-[24px] p-5 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className="rounded-full bg-[#C5A059]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#C5A059] border border-[#C5A059]/30">
                  {spot.destination}
                </span>
                <h4 className="mt-1.5 text-base font-bold text-eden-ink">
                  {spot.spotName}
                </h4>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => startEdit(spot)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-eden-line bg-eden-inset px-3 py-1 text-xs font-semibold text-eden-ink"
                >
                  <Pencil className="h-3 w-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => toggleVisible(spot)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-eden-line bg-eden-inset px-3 py-1 text-xs font-semibold text-eden-ink"
                >
                  {spot.isVisible ? (
                    <>
                      <Eye className="h-3 w-3" /> Live
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3 w-3" /> Hidden
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => deleteSpot(spot.id)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-eden-muted">
              {spot.shortDescription}
            </p>
            <p className="rounded-xl bg-eden-inset p-2.5 text-xs text-eden-ink">
              <strong>Visitor Notes:</strong> {spot.visitorNotes}
            </p>
            <a
              href={spot.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-eden-soft underline"
            >
              <MapPin className="h-3 w-3" /> Map Link
            </a>
          </article>
        ))}
      </div>
    </div>
  );
}

