"use client";

import { useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BedDouble,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import type { PublicMediaItem } from "@/db/defaults";
import {
  PACKAGE_OPTIONS,
  type AccommodationSectionConfig,
  type PackageItem,
} from "@/db/schema";
import { AdminImageUploadPreview } from "./AdminImageUploadPreview";

export function AdminPackagesShowcaseEditor({
  sectionConfig,
  packages,
  savedPackages,
  mediaItems,
  isPublished,
  dirty,
  saving,
  publishing = false,
  inlineFeedback,
  onDismissFeedback,
  onChangeSection,
  onChangePackages,
  onMediaUploaded,
  onFeedback,
  onSaveChanges,
  onPublishLive,
}: {
  sectionConfig: AccommodationSectionConfig;
  packages: PackageItem[];
  savedPackages: PackageItem[];
  mediaItems: PublicMediaItem[];
  isPublished: boolean;
  dirty: boolean;
  saving: boolean;
  publishing?: boolean;
  inlineFeedback?: { msg: string; isError?: boolean } | null;
  onDismissFeedback?: () => void;
  onChangeSection: (next: AccommodationSectionConfig) => void;
  onChangePackages: (next: PackageItem[]) => void;
  onMediaUploaded?: (items: PublicMediaItem[]) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
  onSaveChanges: () => Promise<void>;
  onPublishLive?: () => Promise<void>;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(
    packages[0]?.id ?? null
  );
  const [removingId, setRemovingId] = useState<string | null>(null);

  function updateSection<K extends keyof AccommodationSectionConfig>(
    key: K,
    val: AccommodationSectionConfig[K]
  ) {
    onChangeSection({ ...sectionConfig, [key]: val });
  }

  function updatePackage(idx: number, patch: Partial<PackageItem>) {
    const next = [...packages];
    next[idx] = { ...next[idx], ...patch };
    onChangePackages(next);
  }

  function movePackage(idx: number, dir: -1 | 1) {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= packages.length) return;
    const next = [...packages];
    const temp = next[idx];
    next[idx] = next[targetIdx];
    next[targetIdx] = temp;
    // Synchronize sortOrder values to match the new visual order
    const reindexed = next.map((pkg, i) => ({ ...pkg, sortOrder: i + 1 }));
    onChangePackages(reindexed);
  }

  function addPackageCard() {
    const uniqueSuffix = Date.now();
    const newPkg: PackageItem = {
      id: `package-${uniqueSuffix}`,
      slug: `custom-package-${uniqueSuffix}`,
      title: "Custom Stay Package",
      subtitle: "Price on enquiry",
      description:
        "Private beachfront stay in Bailur with exclusive room access, air conditioning, Wi-Fi, and private bathroom. Prices provided upon enquiry.",
      inclusions: [
        "One private beachfront room exclusively for your group",
        "1 Main Bed + Optional Extra Sleeping Arrangements (max 4 guests)",
        "AC, Wi-Fi, and private attached bathroom",
      ],
      badge: "Price on enquiry",
      enquiryPackageValue: "Room Only",
      imageUrl: "",
      guestCapacityText: "Up to 4 guests",
      bedInfoText: "1 Main Bed + Optional Extra Sleeping Arrangements",
      supportingText: "",
      ctaLabel: "Book Now",
      detailsLabel: "More Details",
      detailsHref: "/stay",
      isVisible: true,
      sortOrder: packages.length + 1,
    };
    onChangePackages([...packages, newPkg]);
    setExpandedId(newPkg.id);
  }

  function removePackageCard(id: string) {
    if (packages.length <= 1) return;
    const next = packages
      .filter((p) => p.id !== id)
      .map((p, i) => ({ ...p, sortOrder: i + 1 }));
    onChangePackages(next);
    setRemovingId(null);
    if (expandedId === id) {
      setExpandedId(next[0]?.id ?? null);
    }
  }

  return (
    <section
      id="tailored-accommodation-editor"
      className="glass-card rounded-[28px] p-6 sm:p-8 border border-[#C5A059]/35 space-y-6"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-eden-line/60 pb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C5A059]">
            <BedDouble className="h-3.5 w-3.5" />
            Homepage Accommodation Showcase
          </span>
          <h2 className="mt-1 font-serif text-xl sm:text-2xl font-bold text-eden-ink">
            Tailored Accommodation Options
          </h2>
          <p className="mt-1 text-xs text-eden-muted">
            Manage the Stay &amp; Meal Plans section heading, action button, and package cards shown on your homepage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dirty ? (
            <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-3 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
              Unsaved changes
            </span>
          ) : !isPublished ? (
            <span className="rounded-full bg-[#C5A059]/20 border border-[#C5A059]/40 px-3 py-1 text-[11px] font-bold text-[#9A7835] dark:text-[#DFBA73]">
              Saved as Draft (Not Yet Live)
            </span>
          ) : (
            <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              Published Live
            </span>
          )}
        </div>
      </div>

      {/* Business Policy Reminder */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#C5A059]/30 bg-[#070D18] px-4 py-3 text-xs text-[#F5F2EB]/90">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#C5A059]" />
        <span>
          <strong className="text-[#DFBA73]">Enquiry-Only Pricing Policy:</strong>{" "}
          Keep package descriptions free of room, meal, extra bed, or beverage prices. Standard room capacity is{" "}
          <strong>Maximum 4 Guests</strong> with{" "}
          <strong>1 Main Bed + Optional Extra Sleeping Arrangements</strong>.
        </span>
      </div>

      {/* Section Header & Action Link Controls */}
      <div className="rounded-2xl border border-eden-line/60 bg-eden-inset/70 p-4 sm:p-5 space-y-4">
        <div className="text-xs font-bold uppercase tracking-wider text-eden-ink">
          Section Heading &amp; Link Button
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-eden-soft">
              Section Eyebrow Text *
            </label>
            <input
              type="text"
              required
              value={sectionConfig.eyebrow}
              onChange={(e) => updateSection("eyebrow", e.target.value)}
              placeholder="Stay & Meal Plans"
              className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2 text-sm text-eden-ink outline-none focus:border-[#C5A059]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-eden-soft">
              Main Section Heading *
            </label>
            <input
              type="text"
              required
              value={sectionConfig.heading}
              onChange={(e) => updateSection("heading", e.target.value)}
              placeholder="Tailored Accommodation Options"
              className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2 text-sm font-semibold text-eden-ink outline-none focus:border-[#C5A059]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-eden-soft">
              Action Button Text
            </label>
            <input
              type="text"
              value={sectionConfig.buttonText}
              onChange={(e) => updateSection("buttonText", e.target.value)}
              placeholder="View Meal Options"
              className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2 text-sm text-eden-ink outline-none focus:border-[#C5A059]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-eden-soft">
              Action Destination Link
            </label>
            <input
              type="text"
              value={sectionConfig.buttonHref}
              onChange={(e) => updateSection("buttonHref", e.target.value)}
              placeholder="/packages"
              className="w-full rounded-xl border border-eden-line bg-eden-input px-3.5 py-2 text-sm text-eden-ink outline-none focus:border-[#C5A059]"
            />
          </div>
        </div>
      </div>

      {/* Package Cards Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-eden-ink">
            Accommodation Package Cards ({packages.length})
          </h3>
          <p className="text-xs text-eden-muted">
            Edit titles, badges, sleeping arrangements, descriptions, uploaded photos, visibility, and display order.
          </p>
        </div>

        <button
          type="button"
          onClick={addPackageCard}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#070D18] px-4 py-2 text-xs font-bold text-[#DFBA73] border border-[#C5A059]/40 shadow-sm transition hover:bg-[#0E1829]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Package Card</span>
        </button>
      </div>

      {/* Package Cards List */}
      <div className="space-y-4">
        {packages.map((pkg, idx) => {
          const isExpanded = expandedId === pkg.id;
          const isVisible = pkg.isVisible !== false;
          const savedMatch = savedPackages.find((p) => p.id === pkg.id);

          return (
            <div
              key={pkg.id}
              className={`rounded-2xl border transition-all ${
                isVisible
                  ? "border-eden-line/80 bg-eden-inset/60"
                  : "border-rose-300/60 bg-eden-inset/30 opacity-75"
              }`}
            >
              {/* Card Summary Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#070D18] text-xs font-bold text-[#DFBA73] border border-[#C5A059]/40">
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif text-base font-bold text-eden-ink truncate">
                        {pkg.title || "Untitled Package"}
                      </span>
                      <span className="rounded-full bg-[#C5A059]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#9A7835] dark:text-[#DFBA73] border border-[#C5A059]/30">
                        {pkg.badge}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isVisible
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-slate-500/20 text-eden-muted"
                        }`}
                      >
                        {isVisible ? "Visible" : "Hidden"}
                      </span>
                    </div>
                    <p className="text-[11px] text-eden-muted truncate mt-0.5">
                      {pkg.guestCapacityText || "Up to 4 guests"} |{" "}
                      {pkg.bedInfoText || "1 Main Bed + Optional Extra Sleeping Arrangements"}
                    </p>
                  </div>
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => movePackage(idx, -1)}
                    title="Move up"
                    className="rounded-lg border border-eden-line bg-eden-surface p-1.5 text-eden-ink disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === packages.length - 1}
                    onClick={() => movePackage(idx, 1)}
                    title="Move down"
                    className="rounded-lg border border-eden-line bg-eden-surface p-1.5 text-eden-ink disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updatePackage(idx, { isVisible: !isVisible })}
                    title={isVisible ? "Hide card on homepage" : "Show card on homepage"}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-eden-line bg-eden-surface px-2.5 py-1.5 text-[11px] font-semibold text-eden-ink"
                  >
                    {isVisible ? (
                      <>
                        <Eye className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Live</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5 text-eden-muted" />
                        <span>Hidden</span>
                      </>
                    )}
                  </button>
                  {packages.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRemovingId(removingId === pkg.id ? null : pkg.id)
                      }
                      title="Remove package card"
                      className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : pkg.id)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#070D18] px-3 py-1.5 text-[11px] font-bold text-[#DFBA73] border border-[#C5A059]/35"
                  >
                    <span>{isExpanded ? "Collapse" : "Edit Card"}</span>
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Remove Confirmation */}
              {removingId === pkg.id && (
                <div className="mx-4 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200">
                  <span>Remove &ldquo;{pkg.title}&rdquo; card? (Won&apos;t publish until you click Publish Live.)</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setRemovingId(null)}
                      className="rounded-lg px-2.5 py-1 font-semibold hover:bg-black/5 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => removePackageCard(pkg.id)}
                      className="rounded-lg bg-rose-600 px-3 py-1 font-bold text-white hover:bg-rose-700 cursor-pointer"
                    >
                      Yes, Remove
                    </button>
                  </div>
                </div>
              )}

              {/* Expanded Card Form */}
              {isExpanded && (
                <div className="border-t border-eden-line/60 p-4 sm:p-5 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-eden-soft">
                        Package Title *
                      </label>
                      <input
                        type="text"
                        required
                        value={pkg.title}
                        onChange={(e) =>
                          updatePackage(idx, { title: e.target.value })
                        }
                        className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-sm font-semibold text-eden-ink"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-eden-soft">
                        Package Badge *
                      </label>
                      <input
                        type="text"
                        required
                        value={pkg.badge}
                        onChange={(e) =>
                          updatePackage(idx, { badge: e.target.value })
                        }
                        placeholder="Accommodation Only"
                        className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-sm text-eden-ink"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-eden-soft">
                        Display Order
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={999}
                        value={pkg.sortOrder ?? idx + 1}
                        onChange={(e) =>
                          updatePackage(idx, {
                            sortOrder: Number(e.target.value) || idx + 1,
                          })
                        }
                        className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-sm text-eden-ink"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-eden-soft">
                        Guest Capacity Description
                      </label>
                      <input
                        type="text"
                        value={pkg.guestCapacityText ?? "Up to 4 guests"}
                        onChange={(e) =>
                          updatePackage(idx, { guestCapacityText: e.target.value })
                        }
                        placeholder="Up to 4 guests"
                        className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-eden-soft">
                        Sleeping Arrangement Description
                      </label>
                      <input
                        type="text"
                        value={
                          pkg.bedInfoText ??
                          "1 Main Bed + Optional Extra Sleeping Arrangements"
                        }
                        onChange={(e) =>
                          updatePackage(idx, { bedInfoText: e.target.value })
                        }
                        placeholder="1 Main Bed + Optional Extra Sleeping Arrangements"
                        className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-eden-soft">
                        Supporting Text (e.g. Meal Summary)
                      </label>
                      <input
                        type="text"
                        value={pkg.supportingText ?? ""}
                        onChange={(e) =>
                          updatePackage(idx, { supportingText: e.target.value })
                        }
                        placeholder="Breakfast + choice of Lunch or Dinner"
                        className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-eden-soft">
                        Packages Page Subtitle *
                      </label>
                      <input
                        type="text"
                        required
                        value={pkg.subtitle}
                        onChange={(e) =>
                          updatePackage(idx, { subtitle: e.target.value })
                        }
                        className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
                      />
                    </div>
                  </div>

                  {/* Image Uploader */}
                  <div>
                    <AdminImageUploadPreview
                      label="Package Card Photograph (Leave empty to use default Room / Dining photo)"
                      value={pkg.imageUrl || ""}
                      savedValue={savedMatch?.imageUrl || ""}
                      onChange={(url) => updatePackage(idx, { imageUrl: url })}
                      previewVariant="package-card"
                      previewMeta={{
                        badge: pkg.badge,
                        title: pkg.title,
                        subtitle: [
                          pkg.guestCapacityText || "Up to 4 guests",
                          pkg.bedInfoText ||
                            "1 Main Bed + Optional Extra Sleeping Arrangements",
                          pkg.supportingText,
                        ]
                          .filter(Boolean)
                          .join(" | "),
                        caption: pkg.description,
                      }}
                      mediaItems={mediaItems}
                      onMediaUploaded={onMediaUploaded}
                      onFeedback={onFeedback}
                      uploadCategory="CMS Asset"
                      placeholder="https://... or upload an image file (leave blank for automatic fallback)"
                    />
                  </div>

                  {/* Description & Inclusions */}
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-eden-soft">
                        Package Description (Enquiry-Only, No Prices) *
                      </label>
                      <textarea
                        rows={4}
                        required
                        value={pkg.description}
                        onChange={(e) =>
                          updatePackage(idx, { description: e.target.value })
                        }
                        className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs leading-relaxed text-eden-ink"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-eden-soft">
                        Included Highlights (One per line, at least 1 required)
                      </label>
                      <textarea
                        rows={4}
                        value={pkg.inclusions.join("\n")}
                        onChange={(e) =>
                          updatePackage(idx, {
                            inclusions: e.target.value.split("\n"),
                          })
                        }
                        className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs leading-relaxed text-eden-ink"
                      />
                    </div>
                  </div>

                  {/* Card Buttons & Enquiry Mapping */}
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-eden-soft">
                        Primary Button Text
                      </label>
                      <input
                        type="text"
                        value={pkg.ctaLabel ?? "Book Now"}
                        onChange={(e) =>
                          updatePackage(idx, { ctaLabel: e.target.value })
                        }
                        className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-eden-soft">
                        Enquiry Booking Option
                      </label>
                      <select
                        value={pkg.enquiryPackageValue}
                        onChange={(e) =>
                          updatePackage(idx, {
                            enquiryPackageValue: e.target
                              .value as PackageItem["enquiryPackageValue"],
                          })
                        }
                        className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
                      >
                        {PACKAGE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-eden-soft">
                        Secondary Link Text
                      </label>
                      <input
                        type="text"
                        value={pkg.detailsLabel ?? "More Details"}
                        onChange={(e) =>
                          updatePackage(idx, { detailsLabel: e.target.value })
                        }
                        className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-eden-soft">
                        Secondary Link Destination
                      </label>
                      <input
                        type="text"
                        value={
                          pkg.detailsHref ??
                          (pkg.slug === "breakfast-one-meal"
                            ? "/packages"
                            : "/stay")
                        }
                        onChange={(e) =>
                          updatePackage(idx, { detailsHref: e.target.value })
                        }
                        className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs text-eden-ink"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Inline Feedback Banner */}
      {inlineFeedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-semibold ${
            inlineFeedback.isError
              ? "border border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200"
              : "border border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {inlineFeedback.isError ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{inlineFeedback.msg}</span>
          </div>
          {onDismissFeedback && (
            <button
              type="button"
              onClick={onDismissFeedback}
              className="cursor-pointer underline font-bold"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Dedicated Save Changes & Publish Live Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-eden-line/60 pt-5">
        <p className="text-xs text-eden-muted">
          <strong>Save Changes</strong> stores your edits &amp; uploaded images privately in the database. Click{" "}
          <strong>Publish Live</strong> when ready for public visitors to see them.
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onSaveChanges}
            disabled={saving}
            className="canva-btn-camel flex items-center gap-1.5 text-xs py-2.5 px-5 cursor-pointer disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>

          {onPublishLive && (
            <button
              type="button"
              onClick={onPublishLive}
              disabled={publishing || saving}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#070D18] px-5 py-2.5 text-xs font-bold text-[#DFBA73] border border-[#C5A059]/45 shadow-md transition hover:bg-[#0E1829] disabled:opacity-60"
            >
              {publishing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              <span>{publishing ? "Publishing..." : "Publish Live"}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
