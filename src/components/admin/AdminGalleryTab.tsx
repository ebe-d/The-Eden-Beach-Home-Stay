"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { CoastalImage } from "@/components/CoastalImage";
import type { PublicGalleryImage, PublicMediaItem } from "@/db/defaults";
import { GALLERY_CATEGORIES, type GalleryCategory } from "@/db/schema";
import { AdminImageUploadPreview } from "./AdminImageUploadPreview";

export function AdminGalleryTab({
  images,
  mediaItems = [],
  onMediaUploaded,
  onChange,
  onFeedback,
}: {
  images: PublicGalleryImage[];
  mediaItems?: PublicMediaItem[];
  onMediaUploaded?: (items: PublicMediaItem[]) => void;
  onChange: (next: PublicGalleryImage[]) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [savedImageUrl, setSavedImageUrl] = useState("");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [category, setCategory] = useState<GalleryCategory>("Bedroom");
  const [imageUrl, setImageUrl] = useState("");
  const [isStockPlaceholder, setIsStockPlaceholder] = useState(false);
  const [sortOrder, setSortOrder] = useState(images.length + 1);
  const [busy, setBusy] = useState(false);

  function startEditImage(img: PublicGalleryImage) {
    setEditingId(img.id);
    setTitle(img.title);
    setCaption(img.caption);
    setCategory(img.category);
    setImageUrl(img.imageUrl);
    setSavedImageUrl(img.imageUrl);
    setIsStockPlaceholder(img.isStockPlaceholder);
    setSortOrder(img.sortOrder);
  }

  function resetForm() {
    setEditingId(null);
    setSavedImageUrl("");
    setTitle("");
    setCaption("");
    setCategory("Bedroom");
    setImageUrl("");
    setIsStockPlaceholder(false);
    setSortOrder(images.length + 1);
  }

  async function addImage(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const endpoint = editingId ? `/api/admin/gallery/${editingId}` : "/api/admin/gallery";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          caption,
          category,
          imageUrl,
          isStockPlaceholder,
          sortOrder,
          isVisible: true,
        }),
      });
      const data = (await res.json()) as {
        image?: PublicGalleryImage;
        error?: string;
      };
      if (!res.ok || !data.image) {
        onFeedback(data.error || "Could not save gallery image.", true);
        return;
      }

      if (editingId) {
        onChange(images.map((item) => (item.id === editingId ? data.image! : item)));
        onFeedback("Gallery photo updated and published live.");
      } else {
        onChange([...images, data.image]);
        onFeedback("Photo added to public gallery and published live.");
      }
      resetForm();
    } catch {
      onFeedback("Network error while adding image.", true);
    } finally {
      setBusy(false);
    }
  }

  async function patchImage(
    id: number,
    patch: Partial<PublicGalleryImage>
  ) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/gallery/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as {
        image?: PublicGalleryImage;
        error?: string;
      };
      if (!res.ok || !data.image) {
        onFeedback(data.error || "Failed to update image.", true);
        return;
      }
      onChange(images.map((img) => (img.id === id ? data.image! : img)));
      onFeedback("Updated gallery image.");
    } catch {
      onFeedback("Network error while updating image.", true);
    } finally {
      setBusy(false);
    }
  }

  async function deleteImage(id: number) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/gallery/${id}`, { method: "DELETE" });
      if (!res.ok) {
        onFeedback("Could not delete image.", true);
        return;
      }
      onChange(images.filter((img) => img.id !== id));
      onFeedback("Deleted gallery image.");
    } catch {
      onFeedback("Network error while deleting image.", true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={addImage}
        className="glass-card rounded-[26px] p-6 space-y-4"
      >
        <h3 className="text-lg font-bold text-eden-ink">
          Add Photo by URL
        </h3>
        <p className="text-xs text-eden-muted">
          Paste a direct image URL (`https://...`). Uncheck &ldquo;Temporary Stock
          Preview&rdquo; when adding real photos of The Eden – Beach Homestay.
        </p>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-eden-soft">
              Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Beachfront Room Morning View"
              className="w-full rounded-2xl border border-eden-line bg-eden-input px-3.5 py-2 text-sm text-eden-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-eden-soft">
              Category *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as GalleryCategory)}
              className="w-full rounded-2xl border border-eden-line bg-eden-input px-3.5 py-2 text-sm text-eden-ink"
            >
              {GALLERY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <AdminImageUploadPreview
              label="Gallery Photo Upload & Card Preview"
              value={imageUrl}
              savedValue={editingId ? savedImageUrl : undefined}
              onChange={setImageUrl}
              previewVariant="gallery-card"
              previewMeta={{
                badge: category,
                title: title || "Coastal Stay Photo",
                caption: caption || "Caption shown beneath photo in gallery",
              }}
              mediaItems={mediaItems}
              onMediaUploaded={onMediaUploaded}
              onFeedback={onFeedback}
              uploadCategory="CMS Asset"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-eden-soft">
              Caption
            </label>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Short description shown under the photo"
              className="w-full rounded-2xl border border-eden-line bg-eden-input px-3.5 py-2 text-sm text-eden-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-eden-soft">
              Display Order
            </label>
            <input
              type="number"
              min={0}
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              className="w-full rounded-2xl border border-eden-line bg-eden-input px-3.5 py-2 text-sm text-eden-ink"
            />
          </div>
          <div className="flex items-end">
            <label className="flex cursor-pointer items-center gap-2 rounded-2xl bg-eden-inset px-3.5 py-2.5 text-xs font-semibold text-eden-ink">
              <input
                type="checkbox"
                checked={isStockPlaceholder}
                onChange={(e) => setIsStockPlaceholder(e.target.checked)}
              />
              Mark as Stock Preview
            </label>
          </div>
        </div>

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
            <span>{editingId ? "Save Gallery Changes" : "Save & Publish to Gallery"}</span>
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-full border border-eden-line bg-eden-inset px-4 py-2 text-xs font-semibold text-eden-ink hover:bg-eden-surface"
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {images.map((img) => (
          <article
            key={img.id}
            className="glass-card overflow-hidden rounded-[24px]"
          >
            <div className="relative aspect-[16/10] w-full">
              <CoastalImage
                src={img.imageUrl}
                alt={img.title}
                fill
                sizes="(max-width: 1024px) 50vw, 33vw"
                className="object-cover"
              />
              <span className="absolute left-3 top-3 rounded-full bg-[#142033]/85 px-2.5 py-1 text-[10px] font-bold text-white">
                {img.category}
              </span>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <h4 className="font-bold text-eden-ink">{img.title}</h4>
                <p className="mt-0.5 text-xs text-eden-muted">{img.caption}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    patchImage(img.id, {
                      isStockPlaceholder: !img.isStockPlaceholder,
                    })
                  }
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold ${
                    img.isStockPlaceholder
                      ? "bg-[#F5B69E]/45 text-eden-ink"
                      : "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-200"
                  }`}
                >
                  {img.isStockPlaceholder
                    ? "Stock Preview (Click to mark Actual)"
                    : "Actual Property Photo"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => startEditImage(img)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#C5A059]/40 bg-[#C5A059]/10 px-3 py-1 text-[11px] font-semibold text-eden-ink hover:bg-[#C5A059]/20"
                >
                  <Pencil className="h-3 w-3" /> Edit / Swap Photo
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    patchImage(img.id, { isVisible: !img.isVisible })
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-eden-line bg-eden-inset px-3 py-1 text-[11px] font-semibold text-eden-ink"
                >
                  {img.isVisible ? (
                    <>
                      <Eye className="h-3 w-3" /> Visible
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3 w-3" /> Hidden
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => deleteImage(img.id)}
                  className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-full bg-rose-50 px-3 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                >
                  <Trash2 className="h-3 w-3" /> Delete
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

