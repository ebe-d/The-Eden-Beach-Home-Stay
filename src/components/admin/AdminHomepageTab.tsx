"use client";

import { useEffect, useState } from "react";
import {
  Eye,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import {
  DEFAULT_ACCOMMODATION_SECTION,
  DEFAULT_PACKAGES,
  type PublicHomepageContent,
  type PublicMediaItem,
  type PublicSiteSettings,
} from "@/db/defaults";
import type {
  AccommodationSectionConfig,
  ExperienceItem,
  HeroSlide,
  PackageItem,
  SectionVisibility,
} from "@/db/schema";
import { CoastalImage } from "@/components/CoastalImage";
import { AdminImageUploadPreview } from "./AdminImageUploadPreview";
import { AdminPackagesShowcaseEditor } from "./AdminPackagesShowcaseEditor";

export function AdminHomepageTab({
  initialContent,
  initialSettings,
  mediaItems,
  onMediaUploaded,
  onContentSaved,
  onSettingsSaved,
  onPublishLive,
  publishing = false,
  onFeedback,
}: {
  initialContent: PublicHomepageContent;
  initialSettings: PublicSiteSettings;
  mediaItems: PublicMediaItem[];
  onMediaUploaded?: (items: PublicMediaItem[]) => void;
  onContentSaved?: (next: PublicHomepageContent) => void;
  onSettingsSaved?: (next: PublicSiteSettings) => void;
  onPublishLive?: () => Promise<void>;
  publishing?: boolean;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [content, setContent] = useState<PublicHomepageContent>({
    ...initialContent,
    accommodationSection:
      initialContent.accommodationSection || DEFAULT_ACCOMMODATION_SECTION,
  });
  const [savedContent, setSavedContent] = useState<PublicHomepageContent>(initialContent);
  const [packages, setPackages] = useState<PackageItem[]>(
    initialSettings.packages?.length
      ? initialSettings.packages
      : DEFAULT_PACKAGES
  );
  const [savedPackages, setSavedPackages] = useState<PackageItem[]>(
    initialSettings.packages?.length
      ? initialSettings.packages
      : DEFAULT_PACKAGES
  );
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [inlineFeedback, setInlineFeedback] = useState<{
    msg: string;
    isError?: boolean;
  } | null>(null);

  useEffect(() => {
    if (!dirty) {
      setContent({
        ...initialContent,
        accommodationSection:
          initialContent.accommodationSection || DEFAULT_ACCOMMODATION_SECTION,
      });
      setSavedContent(initialContent);
      const nextPkgs = initialSettings.packages?.length
        ? initialSettings.packages
        : DEFAULT_PACKAGES;
      setPackages(nextPkgs);
      setSavedPackages(nextPkgs);
    }
  }, [initialContent, initialSettings, dirty]);

  function updateField<K extends keyof PublicHomepageContent>(
    key: K,
    val: PublicHomepageContent[K]
  ) {
    setContent((prev) => ({ ...prev, [key]: val }));
    setDirty(true);
  }

  function updateVisibility(section: keyof SectionVisibility, val: boolean) {
    setContent((prev) => ({
      ...prev,
      sectionsVisibility: {
        ...prev.sectionsVisibility,
        [section]: val,
      },
    }));
    setDirty(true);
  }

  function updateExperience(idx: number, patch: Partial<ExperienceItem>) {
    const next = [...content.experiences];
    next[idx] = { ...next[idx], ...patch };
    updateField("experiences", next);
  }

  function addSlide() {
    const newSlide: HeroSlide = {
      id: `slide-${Date.now()}`,
      imageUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=80",
      title: "Coastal Solitude",
      subtitle: "Bailur, Murudeshwar",
    };
    updateField("heroSlides", [...content.heroSlides, newSlide]);
  }

  function removeSlide(idx: number) {
    updateField(
      "heroSlides",
      content.heroSlides.filter((_, i) => i !== idx)
    );
  }

  function updateAccommodationSection(nextSection: AccommodationSectionConfig) {
    setContent((prev) => ({ ...prev, accommodationSection: nextSection }));
    setDirty(true);
  }

  function updatePackages(nextPackages: PackageItem[]) {
    setPackages(nextPackages);
    setDirty(true);
  }

  async function handleSave() {
    setSaving(true);
    setInlineFeedback(null);
    try {
      const cleanedPackages = packages.map((pkg, idx) => {
        const cleanedInclusions = (pkg.inclusions || [])
          .map((line) => line.trim())
          .filter((line) => line.length >= 2);
        return {
          ...pkg,
          title: pkg.title.trim(),
          subtitle: pkg.subtitle.trim() || "Price on enquiry",
          badge: pkg.badge.trim() || "Price on enquiry",
          description: pkg.description.trim(),
          imageUrl: (pkg.imageUrl || "").trim(),
          guestCapacityText: (pkg.guestCapacityText || "Up to 4 guests").trim(),
          bedInfoText: (
            pkg.bedInfoText ||
            "1 Main Bed + Optional Extra Sleeping Arrangements"
          ).trim(),
          supportingText: (pkg.supportingText || "").trim(),
          ctaLabel: (pkg.ctaLabel || "Book Now").trim(),
          detailsLabel: (pkg.detailsLabel || "More Details").trim(),
          detailsHref: (pkg.detailsHref || "/stay").trim(),
          isVisible: pkg.isVisible !== false,
          sortOrder: typeof pkg.sortOrder === "number" ? pkg.sortOrder : idx + 1,
          inclusions:
            cleanedInclusions.length > 0
              ? cleanedInclusions
              : ["Private beachfront room stay (max 4 guests)"],
        };
      });

      // 1. Save Homepage content + Tailored Accommodation header as draft (publish: false)
      const [homeRes, settingsRes] = await Promise.all([
        fetch("/api/admin/homepage", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...content, publish: false }),
        }),
        fetch("/api/admin/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...initialSettings,
            packages: cleanedPackages,
            publish: false,
          }),
        }),
      ]);

      const homeData = await homeRes.json();
      if (!homeRes.ok) {
        const msg = homeData.error || "Failed to save homepage draft.";
        setInlineFeedback({ msg, isError: true });
        onFeedback(msg, true);
        return;
      }

      const settingsData = await settingsRes.json();
      if (!settingsRes.ok || !settingsData.settings) {
        const msg =
          settingsData.error || "Failed to save accommodation packages.";
        setInlineFeedback({ msg, isError: true });
        onFeedback(msg, true);
        return;
      }

      const savedHome: PublicHomepageContent = {
        ...homeData.content,
        isPublished: false,
      };
      setContent(savedHome);
      setSavedContent(savedHome);
      onContentSaved?.(savedHome);

      const savedNextPkgs = settingsData.settings.packages || cleanedPackages;
      setPackages(savedNextPkgs);
      setSavedPackages(savedNextPkgs);
      onSettingsSaved?.(settingsData.settings);

      setDirty(false);
      const okMsg =
        "Changes saved privately to database! Click Publish Live when ready for visitors to see them.";
      setInlineFeedback({ msg: okMsg });
      onFeedback(okMsg);
    } catch {
      const errMsg = "Network error while saving changes.";
      setInlineFeedback({ msg: errMsg, isError: true });
      onFeedback(errMsg, true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Top Header & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-eden-line/60 pb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C5A059]">
            <Globe className="h-3.5 w-3.5" />
            Homepage Content Manager
          </span>
          <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-eden-ink">
            Homepage Editor
          </h1>
          <p className="text-xs sm:text-sm text-eden-muted">
            Customize hero headline, background photography, welcome introduction, and bespoke experiences.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {dirty ? (
            <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-700">
              Unsaved changes
            </span>
          ) : !content.isPublished ? (
            <span className="rounded-full bg-[#C5A059]/20 px-3 py-1 text-xs font-bold text-[#9A7835] dark:text-[#DFBA73]">
              Draft Saved (Unpublished)
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setShowPreview(!showPreview)}
            className="canva-btn-outline-camel flex items-center gap-1.5 text-xs"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{showPreview ? "Hide Preview" : "Live Preview"}</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !dirty}
            className="canva-btn-camel flex items-center gap-1.5 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
          {onPublishLive && (
            <button
              type="button"
              onClick={onPublishLive}
              disabled={publishing || saving}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#070D18] px-4 py-2 text-xs font-bold text-[#DFBA73] border border-[#C5A059]/40 shadow-sm hover:bg-[#0E1829] disabled:opacity-50"
            >
              {publishing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>Publish Live</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Preview Pane (Toggleable) */}
      {showPreview && (
        <div className="rounded-[28px] border-2 border-[#C5A059] p-6 bg-[#070D18] text-white space-y-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#C5A059]">
              Live Preview of Hero & Welcome
            </span>
            <span className="text-xs text-slate-300">Displays real-time form state</span>
          </div>

          <div className="relative aspect-[21/9] w-full overflow-hidden rounded-2xl bg-black/60 flex items-center justify-center p-6 text-center">
            <CoastalImage
              src={content.heroImageUrl}
              alt="Hero preview"
              fill
              className="object-cover opacity-60"
            />
            <div className="relative z-10 max-w-xl mx-auto space-y-3">
              <h2 className="font-serif text-2xl sm:text-4xl font-normal text-white">
                {content.heroTitle}
              </h2>
              <p className="text-sm text-slate-200">{content.heroSubtitle}</p>
              <div className="pt-2 flex justify-center gap-3">
                <span className="canva-btn-camel text-xs">Book Your Stay</span>
                <span className="canva-btn-outline-white text-xs">WhatsApp Enquiry</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Section 1: Hero Section Settings */}
      <section className="glass-card rounded-[28px] p-6 sm:p-8 border border-eden-line/60 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-eden-ink flex items-center gap-2">
            <span>Hero Headline & Background</span>
          </h2>
          <label className="flex items-center gap-2 text-xs font-semibold text-eden-muted cursor-pointer">
            <input
              type="checkbox"
              checked={content.sectionsVisibility.hero}
              onChange={(e) => updateVisibility("hero", e.target.checked)}
              className="rounded accent-[#C5A059]"
            />
            <span>Show Hero Section</span>
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-eden-soft">
              Main Hero Headline *
            </label>
            <input
              type="text"
              value={content.heroTitle}
              onChange={(e) => updateField("heroTitle", e.target.value)}
              className="w-full rounded-2xl border border-eden-line bg-eden-input px-4 py-2.5 text-sm font-medium text-eden-ink outline-none focus:border-[#C5A059]"
              placeholder="Your Peaceful Beachfront Escape in Murdeshwar."
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-eden-soft">
              Hero Supporting Subtitle *
            </label>
            <input
              type="text"
              value={content.heroSubtitle}
              onChange={(e) => updateField("heroSubtitle", e.target.value)}
              className="w-full rounded-2xl border border-eden-line bg-eden-input px-4 py-2.5 text-sm text-eden-ink outline-none focus:border-[#C5A059]"
              placeholder="Stay by the sea. Slow down. Make memories."
            />
          </div>

          <div className="sm:col-span-2">
            <AdminImageUploadPreview
              label="Hero Main Background Photograph"
              value={content.heroImageUrl}
              savedValue={savedContent.heroImageUrl}
              onChange={(url) => updateField("heroImageUrl", url)}
              previewVariant="hero"
              previewMeta={{
                title: content.heroTitle,
                subtitle: content.heroSubtitle,
              }}
              mediaItems={mediaItems}
              onMediaUploaded={onMediaUploaded}
              onFeedback={onFeedback}
              uploadCategory="CMS Asset"
              required
            />
          </div>
        </div>

        {/* Hero Slides Management */}
        <div className="border-t border-eden-line/60 pt-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold uppercase tracking-wider text-eden-ink">
              Additional Hero Slides ({content.heroSlides.length})
            </div>
            <button
              type="button"
              onClick={addSlide}
              className="inline-flex items-center gap-1 rounded-full bg-eden-inset px-3 py-1 text-xs font-bold text-eden-ink hover:bg-eden-surface border border-eden-line"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Slide</span>
            </button>
          </div>

          <div className="space-y-4">
            {content.heroSlides.map((slide, idx) => (
              <div
                key={slide.id || idx}
                className="rounded-2xl bg-eden-inset p-4 border border-eden-line/40 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <input
                    type="text"
                    value={slide.title || ""}
                    onChange={(e) => {
                      const next = [...content.heroSlides];
                      next[idx] = { ...next[idx], title: e.target.value };
                      updateField("heroSlides", next);
                    }}
                    placeholder="Slide / Coastal Experience Feature Title"
                    className="flex-1 rounded-xl border border-eden-line bg-eden-input px-3 py-2 text-xs font-semibold text-eden-ink"
                  />
                  <button
                    type="button"
                    onClick={() => removeSlide(idx)}
                    className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl"
                    title="Remove slide"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <AdminImageUploadPreview
                  label={`Slide #${idx + 1} Feature Photograph`}
                  value={slide.imageUrl}
                  savedValue={savedContent.heroSlides?.[idx]?.imageUrl}
                  onChange={(url) => {
                    const next = [...content.heroSlides];
                    next[idx] = { ...next[idx], imageUrl: url };
                    updateField("heroSlides", next);
                  }}
                  previewVariant="hero"
                  previewMeta={{
                    title: slide.title || content.heroTitle,
                    subtitle: content.heroSubtitle,
                  }}
                  mediaItems={mediaItems}
                  onMediaUploaded={onMediaUploaded}
                  onFeedback={onFeedback}
                  uploadCategory="CMS Asset"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 2: Welcome Section Settings */}
      <section className="glass-card rounded-[28px] p-6 sm:p-8 border border-eden-line/60 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-eden-ink">
            Welcome & Introduction
          </h2>
          <label className="flex items-center gap-2 text-xs font-semibold text-eden-muted cursor-pointer">
            <input
              type="checkbox"
              checked={content.sectionsVisibility.welcome}
              onChange={(e) => updateVisibility("welcome", e.target.checked)}
              className="rounded accent-[#C5A059]"
            />
            <span>Show Welcome Section</span>
          </label>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-eden-soft">
              Welcome Section Heading *
            </label>
            <input
              type="text"
              value={content.welcomeHeading}
              onChange={(e) => updateField("welcomeHeading", e.target.value)}
              className="w-full rounded-2xl border border-eden-line bg-eden-input px-4 py-2.5 text-sm font-medium text-eden-ink outline-none focus:border-[#C5A059]"
              placeholder="Timeless Coastal Rest, Delightful Stays"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-eden-soft">
              Introduction Paragraph *
            </label>
            <textarea
              rows={4}
              value={content.welcomeText}
              onChange={(e) => updateField("welcomeText", e.target.value)}
              className="w-full rounded-2xl border border-eden-line bg-eden-input px-4 py-2.5 text-sm text-eden-ink outline-none focus:border-[#C5A059]"
              placeholder="A secluded beachfront haven on the pristine shores of Bailur..."
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2 pt-2">
            <AdminImageUploadPreview
              label="Welcome Tall Editorial Photograph"
              value={content.welcomeImages?.[0] || ""}
              savedValue={savedContent.welcomeImages?.[0] || ""}
              onChange={(url) => {
                const next = [...(content.welcomeImages || [])];
                next[0] = url;
                updateField("welcomeImages", next.filter(Boolean));
              }}
              previewVariant="welcome-tall"
              previewMeta={{
                badge: "Bailur Beach Road, Christiankeri",
                title: content.welcomeHeading || "Timeless Coastal Rest, Delightful Stays",
              }}
              mediaItems={mediaItems}
              onMediaUploaded={onMediaUploaded}
              onFeedback={onFeedback}
              uploadCategory="CMS Asset"
            />

            <AdminImageUploadPreview
              label="Welcome Inset Shoreline Photograph"
              value={content.welcomeImages?.[1] || ""}
              savedValue={savedContent.welcomeImages?.[1] || ""}
              onChange={(url) => {
                const next = [...(content.welcomeImages || [])];
                if (!next[0]) {
                  next[0] = content.heroImageUrl;
                }
                next[1] = url;
                updateField("welcomeImages", next.filter(Boolean));
              }}
              previewVariant="welcome-inset"
              previewMeta={{
                badge: "Tudalli Shore",
              }}
              mediaItems={mediaItems}
              onMediaUploaded={onMediaUploaded}
              onFeedback={onFeedback}
              uploadCategory="CMS Asset"
            />
          </div>
        </div>
      </section>

      {/* Section 2B: Tailored Accommodation Options Editor */}
      <AdminPackagesShowcaseEditor
        sectionConfig={
          content.accommodationSection || DEFAULT_ACCOMMODATION_SECTION
        }
        packages={packages}
        savedPackages={savedPackages}
        mediaItems={mediaItems}
        isPublished={content.isPublished}
        dirty={dirty}
        saving={saving}
        publishing={publishing}
        inlineFeedback={inlineFeedback}
        onDismissFeedback={() => setInlineFeedback(null)}
        onChangeSection={updateAccommodationSection}
        onChangePackages={updatePackages}
        onMediaUploaded={onMediaUploaded}
        onFeedback={onFeedback}
        onSaveChanges={handleSave}
        onPublishLive={onPublishLive}
      />

      {/* Section 3: Bespoke Experiences */}
      <section className="glass-card rounded-[28px] p-6 sm:p-8 border border-eden-line/60 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-eden-ink">
              Bespoke Experiences (Canva 50/50 Panel)
            </h2>
            <p className="text-xs text-eden-muted">
              Edit the 6 numbered experiences presented on the warm camel panel.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-eden-muted cursor-pointer">
            <input
              type="checkbox"
              checked={content.sectionsVisibility.experiences}
              onChange={(e) => updateVisibility("experiences", e.target.checked)}
              className="rounded accent-[#C5A059]"
            />
            <span>Show Experiences</span>
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {content.experiences.map((exp, idx) => (
            <div
              key={exp.id || idx}
              className="rounded-2xl border border-eden-line/60 bg-eden-inset p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#C5A059]">
                  {exp.number}
                </span>
                <input
                  type="text"
                  value={exp.badge || ""}
                  onChange={(e) => updateExperience(idx, { badge: e.target.value })}
                  placeholder="Badge text"
                  className="rounded-lg border border-eden-line bg-eden-input px-2.5 py-0.5 text-[11px] font-semibold text-eden-ink"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-eden-muted mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={exp.title}
                  onChange={(e) => updateExperience(idx, { title: e.target.value })}
                  className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-1.5 text-xs font-bold text-eden-ink"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-eden-muted mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={exp.description}
                  onChange={(e) => updateExperience(idx, { description: e.target.value })}
                  className="w-full rounded-xl border border-eden-line bg-eden-input px-3 py-1.5 text-xs text-eden-ink leading-relaxed"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 4: Section Visibility Toggles */}
      <section className="glass-card rounded-[28px] p-6 sm:p-8 border border-eden-line/60 space-y-4">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-eden-ink">
          Homepage Section Visibility & Display Controls
        </h2>
        <p className="text-xs text-eden-muted">
          Toggle which sections appear on the live homepage.
        </p>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              ["hero", "Hero Banner"],
              ["welcome", "Welcome Section"],
              ["rooms", "Accommodation Showcase"],
              ["facilities", "Facilities & Amenities"],
              ["experiences", "Bespoke Experiences"],
              ["gallery", "Photo Gallery Preview"],
              ["coast", "Explore Coast Guide"],
              ["enquiry", "Booking Enquiry Form"],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center gap-3 rounded-2xl bg-eden-inset p-3.5 border border-eden-line/40 cursor-pointer hover:bg-eden-surface transition"
            >
              <input
                type="checkbox"
                checked={content.sectionsVisibility[key]}
                onChange={(e) => updateVisibility(key, e.target.checked)}
                className="rounded accent-[#C5A059]"
              />
              <span className="text-xs font-semibold text-eden-ink">{label}</span>
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
