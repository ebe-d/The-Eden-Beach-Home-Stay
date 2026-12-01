"use client";

import { useState } from "react";
import {
  Bath,
  BedDouble,
  Check,
  Eye,
  FolderOpen,
  Loader2,
  MapPin,
  RotateCcw,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import type { PublicMediaItem } from "@/db/defaults";
import { CoastalImage } from "@/components/CoastalImage";

export type PlacementPreviewVariant =
  | "hero"
  | "welcome-tall"
  | "welcome-inset"
  | "room-card"
  | "package-card"
  | "gallery-card"
  | "coast-card"
  | "about-card";

type PlacementPreviewMeta = {
  title?: string;
  subtitle?: string;
  badge?: string;
  caption?: string;
  bedInfo?: string;
  maxGuests?: number;
};

export function AdminImageUploadPreview({
  label,
  value,
  savedValue,
  onChange,
  previewVariant,
  previewMeta,
  mediaItems = [],
  onMediaUploaded,
  onFeedback,
  uploadCategory = "CMS Asset",
  placeholder = "https://... or upload an image file",
  required = false,
}: {
  label: string;
  value: string;
  savedValue?: string;
  onChange: (nextUrl: string) => void;
  previewVariant: PlacementPreviewVariant;
  previewMeta?: PlacementPreviewMeta;
  mediaItems?: PublicMediaItem[];
  onMediaUploaded?: (items: PublicMediaItem[]) => void;
  onFeedback?: (msg: string, isError?: boolean) => void;
  uploadCategory?: string;
  placeholder?: string;
  required?: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);

  const isDirtyChange =
    typeof savedValue === "string" &&
    value.trim().length > 0 &&
    value.trim() !== savedValue.trim();

  async function handleFileSelect(files: FileList | null) {
    if (!files || files.length === 0) return;
    const file = files[0];
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("category", uploadCategory);

      const res = await fetch("/api/admin/media/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        items?: PublicMediaItem[];
        error?: string;
      };
      if (!res.ok || !data.items || data.items.length === 0) {
        onFeedback?.(data.error || "Could not upload image.", true);
        return;
      }

      const uploaded = data.items[0];
      onChange(uploaded.url);
      onMediaUploaded?.(data.items);
      onFeedback?.(
        "Photo uploaded into preview! Inspect how it looks below, then click Save to publish it live."
      );
    } catch {
      onFeedback?.("Network error while uploading image.", true);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-eden-line/60 bg-eden-inset/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-bold uppercase tracking-wider text-eden-soft">
          {label} {required ? "*" : ""}
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <label
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#C5A059] px-3.5 py-1.5 text-[11px] font-bold text-[#070D18] shadow-sm transition hover:bg-[#DFBA73] ${
              uploading ? "opacity-60 pointer-events-none" : ""
            }`}
          >
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              disabled={uploading}
              onChange={(e) => {
                void handleFileSelect(e.target.files);
                e.currentTarget.value = "";
              }}
              className="hidden"
            />
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            <span>{uploading ? "Uploading..." : "Upload Image"}</span>
          </label>

          {mediaItems.length > 0 && (
            <button
              type="button"
              onClick={() => setShowLibrary((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-eden-line bg-eden-surface px-3 py-1.5 text-[11px] font-semibold text-eden-ink hover:border-[#C5A059]"
            >
              <FolderOpen className="h-3.5 w-3.5 text-[#C5A059]" />
              <span>{showLibrary ? "Hide Library" : `Choose Uploaded (${mediaItems.length})`}</span>
            </button>
          )}

          {isDirtyChange && savedValue !== undefined && (
            <button
              type="button"
              onClick={() => onChange(savedValue)}
              className="inline-flex items-center gap-1 rounded-full border border-eden-line bg-eden-surface px-2.5 py-1.5 text-[11px] font-semibold text-eden-muted hover:text-eden-ink"
              title="Revert to saved image"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Revert</span>
            </button>
          )}
        </div>
      </div>

      {/* URL field (supports manual URL alongside upload/library pick) */}
      <input
        type="text"
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2 text-xs text-eden-ink outline-none focus:border-[#C5A059]"
      />

      {/* Media Library Quick Picker Drawer */}
      {showLibrary && mediaItems.length > 0 && (
        <div className="rounded-2xl border border-eden-line bg-eden-surface p-3 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-eden-muted">
            Select a photo from your library to preview it in place
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 gap-2 max-h-48 overflow-y-auto pr-1">
            {mediaItems.map((m) => {
              const selected = value.trim() === m.url.trim();
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onChange(m.url);
                    setShowLibrary(false);
                  }}
                  className={`group relative aspect-[4/3] overflow-hidden rounded-xl border-2 text-left transition ${
                    selected
                      ? "border-[#C5A059] ring-2 ring-[#C5A059]/30"
                      : "border-eden-line/60 hover:border-[#C5A059]"
                  }`}
                  title={m.title}
                >
                  <CoastalImage
                    src={m.url}
                    alt={m.title}
                    fill
                    sizes="120px"
                    className="object-cover"
                  />
                  {selected && (
                    <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#C5A059] text-[#070D18]">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                  <span className="absolute inset-x-0 bottom-0 truncate bg-black/70 px-1.5 py-0.5 text-[9px] text-white">
                    {m.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Contextual Live Placement Preview */}
      {value.trim().length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-eden-ink">
              <Eye className="h-3.5 w-3.5 text-[#C5A059]" />
              Live Placement Preview (How it will appear on site)
            </span>
            {isDirtyChange && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/40 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                <Sparkles className="h-3 w-3" />
                Staged Change — Save to Publish Live
              </span>
            )}
          </div>

          <PlacementMockup
            url={value}
            variant={previewVariant}
            meta={previewMeta}
          />
        </div>
      )}
    </div>
  );
}

function PlacementMockup({
  url,
  variant,
  meta,
}: {
  url: string;
  variant: PlacementPreviewVariant;
  meta?: PlacementPreviewMeta;
}) {
  if (variant === "hero") {
    return (
      <div className="relative h-56 sm:h-64 w-full overflow-hidden rounded-[22px] border border-[#C5A059]/35 bg-[#070D18] text-white shadow-lg">
        <CoastalImage
          src={url}
          alt={meta?.title || "Hero background preview"}
          fill
          sizes="(max-width: 768px) 100vw, 720px"
          className="object-cover object-center opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070D18] via-[#070D18]/60 to-black/35" />
        <div className="relative z-10 flex h-full flex-col justify-between p-5">
          <div className="inline-flex w-fit items-center gap-2 rounded-full bg-black/45 border border-[#C5A059]/40 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#C5A059]">
            The Eden Beach Home Stay • Bailur
          </div>
          <div className="max-w-lg space-y-1.5">
            <h4 className="font-serif text-xl sm:text-2xl font-medium leading-tight text-white line-clamp-2">
              {meta?.title || "Your Peaceful Beachfront Escape in Murdeshwar."}
            </h4>
            <p className="font-serif text-xs sm:text-sm italic text-[#F5F2EB]/90 line-clamp-1">
              {meta?.subtitle || "Stay by the sea. Slow down. Make memories."}
            </p>
            <div className="pt-1 flex gap-2">
              <span className="rounded-full bg-[#C5A059] px-3 py-1 text-[10px] font-bold text-[#070D18]">
                Book Now
              </span>
              <span className="rounded-full border border-white/30 bg-black/30 px-3 py-1 text-[10px] font-semibold text-white">
                WhatsApp Enquiry
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (variant === "welcome-tall" || variant === "about-card") {
    return (
      <div className="max-w-xs">
        <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[22px] border border-[#C5A059]/35 bg-[#070D18] shadow-lg">
          <CoastalImage
            src={url}
            alt={meta?.title || "Editorial showcase preview"}
            fill
            sizes="320px"
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 text-white">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#C5A059]">
              {meta?.badge || "Bailur Beach Road, Christiankeri"}
            </span>
            <p className="font-serif text-base font-medium leading-snug mt-0.5 line-clamp-2">
              {meta?.title || "Your quiet oceanfront haven in coastal Karnataka."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (variant === "welcome-inset") {
    return (
      <div className="max-w-xs">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-white/20 bg-[#070D18] shadow-md">
          <CoastalImage
            src={url}
            alt={meta?.title || "Tudalli shoreline inset preview"}
            fill
            sizes="280px"
            className="object-cover"
          />
          <span className="absolute bottom-2.5 left-2.5 rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md">
            {meta?.badge || "Tudalli Shore"}
          </span>
        </div>
      </div>
    );
  }

  if (variant === "room-card") {
    return (
      <div className="relative min-h-[220px] w-full overflow-hidden rounded-[22px] border border-[#C5A059]/35 bg-[#070D18] text-white shadow-lg">
        <CoastalImage
          src={url}
          alt={meta?.title || "Room showcase preview"}
          fill
          sizes="(max-width: 768px) 100vw, 640px"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070D18]/95 via-[#070D18]/60 to-black/25" />
        <div className="relative z-10 flex min-h-[220px] flex-col justify-between p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-widest backdrop-blur-md border border-white/20">
              {meta?.badge || "Exclusive Single Booking"}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C5A059]">
              Room Sanctuary Preview
            </span>
          </div>
          <div className="space-y-2">
            <h4 className="font-serif text-xl sm:text-2xl font-medium text-white">
              {meta?.title || "The Eden Beachfront Sanctuary Room"}
            </h4>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold text-white/90">
              <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 border border-white/15">
                <Users className="h-3 w-3 text-[#C5A059]" />
                Max {meta?.maxGuests || 4} Guests
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 border border-white/15">
                <BedDouble className="h-3 w-3 text-[#C5A059]" />
                {meta?.bedInfo || "1 Main Bed"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 border border-white/15">
                <Bath className="h-3 w-3 text-[#C5A059]" />
                Private Bath
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (variant === "coast-card") {
    return (
      <div className="max-w-xs">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[20px] border border-[#C5A059]/35 bg-[#070D18] text-white shadow-md">
          <CoastalImage
            src={url}
            alt={meta?.title || "Coast destination card preview"}
            fill
            sizes="320px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
          <div className="absolute bottom-3 left-3.5 right-3.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#C5A059]">
              <MapPin className="h-3 w-3" />
              {meta?.badge || "Murdeshwar"}
            </span>
            <h4 className="font-serif text-base font-bold text-white leading-tight line-clamp-1">
              {meta?.title || "Coastal Attraction"}
            </h4>
            {meta?.caption && (
              <p className="text-[11px] text-[#F5F2EB]/80 line-clamp-1 mt-0.5">
                {meta.caption}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (variant === "package-card") {
    return (
      <div className="max-w-sm">
        <div className="overflow-hidden rounded-[22px] border border-[#C5A059]/35 bg-[#0E1829] text-white shadow-lg">
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-black/40">
            <CoastalImage
              src={url}
              alt={meta?.title || "Package card preview"}
              fill
              sizes="360px"
              className="object-cover"
            />
            {meta?.badge && (
              <span className="absolute top-3 left-3 rounded-full bg-black/60 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur-md">
                {meta.badge}
              </span>
            )}
          </div>
          <div className="border-t border-[#C5A059]/20 p-4 space-y-1">
            <p className="text-[10px] uppercase tracking-wider text-[#F5F2EB]/75">
              {meta?.subtitle || "Up to 4 guests | 1 Main Bed + Optional Extra Sleeping Arrangements"}
            </p>
            <h4 className="font-serif text-lg font-medium text-white truncate">
              {meta?.title || "Package Option"}
            </h4>
            {meta?.caption && (
              <p className="text-xs text-[#F5F2EB]/80 line-clamp-2">{meta.caption}</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // gallery-card (default)
  return (
    <div className="max-w-sm">
      <div className="overflow-hidden rounded-[22px] border border-[#C5A059]/30 bg-eden-surface shadow-md">
        <div className="relative aspect-[4/3] w-full bg-eden-inset">
          <CoastalImage
            src={url}
            alt={meta?.title || "Gallery card preview"}
            fill
            sizes="360px"
            className="object-cover"
          />
          {meta?.badge && (
            <span className="absolute top-2.5 left-2.5 rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#DFBA73] backdrop-blur-md">
              {meta.badge}
            </span>
          )}
        </div>
        <div className="p-3.5">
          <div className="text-sm font-bold text-eden-ink truncate">
            {meta?.title || "Gallery Photograph"}
          </div>
          {meta?.caption && (
            <p className="mt-1 text-xs text-eden-muted line-clamp-2">
              {meta.caption}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
