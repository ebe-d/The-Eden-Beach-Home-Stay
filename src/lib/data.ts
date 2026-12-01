import { cacheLife, cacheTag } from "next/cache";
import { asc, desc, eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import {
  DEFAULT_ABOUT_CONTENT,
  DEFAULT_ACCOMMODATION_SECTION,
  DEFAULT_COAST_GUIDES,
  DEFAULT_GALLERY_IMAGES,
  DEFAULT_HOMEPAGE_CONTENT,
  DEFAULT_PRICING_SETTINGS,
  DEFAULT_ROOMS,
  DEFAULT_SEO_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_THEMES,
  DEFAULT_THEME_SETTINGS,
  type AdminBookingItem,
  type AdminCouponItem,
  type AdminTestimonialItem,
  type PublicAboutContent,
  type PublicAvailabilityBlock,
  type PublicCoastGuideSpot,
  type PublicGalleryImage,
  type PublicGuestReview,
  type PublicHomepageContent,
  type PublicMediaItem,
  type PublicPricingSettings,
  type PublicRoomItem,
  type PublicSeoSettings,
  type PublicSiteSettings,
  type PublicTestimonial,
  type PublicThemeItem,
  type PublicThemeSettings,
} from "@/db/defaults";
import {
  aboutContent,
  availabilityBlocks,
  bookings,
  coastGuides,
  coupons,
  enquiries,
  galleryImages,
  guestReviews,
  guestTestimonials,
  homepageContent,
  mediaItems,
  pricingSettings,
  publishedSnapshots,
  rooms,
  seoSettings,
  siteSettings,
  themeSettings,
  themes,
  GALLERY_CATEGORIES,
  normalizeCoastDestination,
  type GalleryCategory,
} from "@/db/schema";
import { resolveEffectiveThemeId } from "./theme-utils";

export const CACHE_TAGS = {
  settings: "site-settings",
  gallery: "gallery",
  coastGuides: "coast-guides",
  availability: "availability",
  homepage: "homepage",
  rooms: "rooms",
  about: "about",
  seo: "seo",
  media: "media",
  theme: "theme",
  reviews: "guest-reviews",
  pricing: "pricing-settings",
  testimonials: "guest-testimonials",
} as const;

export async function readPublishedSnapshot<T>(key: string): Promise<T | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    const db = getDb();
    await ensureCmsTablesExist(db);
    const [row] = await db
      .select()
      .from(publishedSnapshots)
      .where(eq(publishedSnapshots.key, key))
      .limit(1);
    return (row?.dataJson as T) ?? null;
  } catch {
    return null;
  }
}

export async function upsertPublishedSnapshot(key: string, data: unknown): Promise<void> {
  if (!isDatabaseConfigured()) return;
  const db = getDb();
  await ensureCmsTablesExist(db);
  await db
    .insert(publishedSnapshots)
    .values({
      key,
      dataJson: data,
      publishedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: publishedSnapshots.key,
      set: {
        dataJson: data,
        publishedAt: new Date(),
      },
    });
}

export async function ensurePublishedSnapshotExists<T>(
  key: string,
  loadLiveFallback: () => Promise<T>
): Promise<void> {
  if (!isDatabaseConfigured()) return;
  const existing = await readPublishedSnapshot<T>(key);
  if (existing !== null) return;
  const fallbackData = await loadLiveFallback();
  const db = getDb();
  await ensureCmsTablesExist(db);
  await db
    .insert(publishedSnapshots)
    .values({
      key,
      dataJson: fallbackData,
      publishedAt: new Date(),
    })
    .onConflictDoNothing();
}

export async function getSiteSettings(): Promise<PublicSiteSettings> {
  "use cache";
  cacheTag(CACHE_TAGS.settings);
  cacheLife("minutes");

  const snapshot = await readPublishedSnapshot<PublicSiteSettings>("settings");
  if (snapshot) return snapshot;

  return readSiteSettingsUncached();
}

export async function readSiteSettingsUncached(): Promise<PublicSiteSettings> {
  if (!isDatabaseConfigured()) {
    return DEFAULT_SITE_SETTINGS;
  }

  try {
    const db = getDb();
    const [row] = await db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.id, 1))
      .limit(1);

    if (!row) {
      return DEFAULT_SITE_SETTINGS;
    }

    const rawWhatsapp = row.whatsappNumber?.trim();
    const whatsappNumber =
      !rawWhatsapp || rawWhatsapp === "918050483989" || rawWhatsapp === "8050483989"
        ? process.env.WHATSAPP_NUMBER?.trim() || "916363084245"
        : rawWhatsapp;

    const rawPhone = row.contactPhone?.trim();
    const contactPhone =
      !rawPhone || rawPhone === "+91 8050483989" || rawPhone === "8050483989"
        ? "+91 6363084245"
        : rawPhone;

    return {
      businessName: row.businessName,
      whatsappNumber,
      contactPhone,
      contactEmail: row.contactEmail,
      addressLine: row.addressLine,
      mapLinkUrl: row.mapLinkUrl,
      checkInNote: row.checkInNote,
      bookingDisclaimer: row.bookingDisclaimer,
      facilities:
        Array.isArray(row.facilitiesJson) && row.facilitiesJson.length > 0
          ? row.facilitiesJson
          : DEFAULT_SITE_SETTINGS.facilities,
      packages:
        Array.isArray(row.packagesJson) && row.packagesJson.length > 0
          ? row.packagesJson.map((pkg, idx) => ({
              ...pkg,
              inclusions: Array.isArray(pkg.inclusions)
                ? pkg.inclusions.map((inc) =>
                    inc.trim() ===
                    "2 main beds (up to 2 optional add-on beds on request, max 4 guests)"
                      ? "1 Main Bed + Optional Extra Sleeping Arrangements (max 4 guests)"
                      : inc
                  )
                : [],
              guestCapacityText: pkg.guestCapacityText ?? "Up to 4 guests",
              bedInfoText:
                pkg.bedInfoText ?? "1 Main Bed + Optional Extra Sleeping Arrangements",
              isVisible: pkg.isVisible ?? true,
              sortOrder: typeof pkg.sortOrder === "number" ? pkg.sortOrder : idx + 1,
            }))
          : DEFAULT_SITE_SETTINGS.packages,
      beveragesNote: row.beveragesNote,
    };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export async function getGalleryImages(): Promise<PublicGalleryImage[]> {
  "use cache";
  cacheTag(CACHE_TAGS.gallery, CACHE_TAGS.media);
  cacheLife("minutes");

  if (!isDatabaseConfigured()) {
    return DEFAULT_GALLERY_IMAGES;
  }

  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(galleryImages)
      .where(eq(galleryImages.isVisible, true))
      .orderBy(asc(galleryImages.sortOrder), asc(galleryImages.id));

    let mediaRows: Array<typeof mediaItems.$inferSelect> = [];
    try {
      mediaRows = await db
        .select()
        .from(mediaItems)
        .orderBy(asc(mediaItems.sortOrder), desc(mediaItems.id));
    } catch {
      // Table may not exist yet
    }

    if (rows.length === 0 && mediaRows.length === 0) {
      return DEFAULT_GALLERY_IMAGES;
    }

    const combined: PublicGalleryImage[] = (
      rows.length > 0 ? rows : DEFAULT_GALLERY_IMAGES
    ).map((row) => ({
      id: row.id,
      title: row.title,
      caption: row.caption,
      category: row.category as GalleryCategory,
      imageUrl: row.imageUrl,
      isStockPlaceholder: row.isStockPlaceholder,
      sortOrder: row.sortOrder,
      isVisible: row.isVisible,
    }));

    const allowedGalleryCategories = new Set<string>(GALLERY_CATEGORIES);
    for (const m of mediaRows) {
      if (!allowedGalleryCategories.has(m.category)) {
        continue;
      }
      combined.unshift({
        id: m.id + 10000,
        title: m.title,
        caption: m.caption,
        category: m.category as GalleryCategory,
        imageUrl: m.url,
        isStockPlaceholder: false,
        sortOrder: m.sortOrder,
        isVisible: true,
      });
    }

    return combined;
  } catch {
    return DEFAULT_GALLERY_IMAGES;
  }
}

export async function getAdminGalleryImages(): Promise<PublicGalleryImage[]> {
  if (!isDatabaseConfigured()) {
    return [];
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(galleryImages)
    .orderBy(asc(galleryImages.sortOrder), asc(galleryImages.id));

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    caption: row.caption,
    category: row.category as GalleryCategory,
    imageUrl: row.imageUrl,
    isStockPlaceholder: row.isStockPlaceholder,
    sortOrder: row.sortOrder,
    isVisible: row.isVisible,
  }));
}

export async function getCoastGuides(): Promise<PublicCoastGuideSpot[]> {
  "use cache";
  cacheTag(CACHE_TAGS.coastGuides);
  cacheLife("minutes");

  if (!isDatabaseConfigured()) {
    return DEFAULT_COAST_GUIDES;
  }

  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(coastGuides)
      .orderBy(asc(coastGuides.sortOrder), asc(coastGuides.id));

    // Only fall back to DEFAULT_COAST_GUIDES when the database table is completely empty
    if (rows.length === 0) {
      return DEFAULT_COAST_GUIDES;
    }

    const defaultMap = new Map(
      DEFAULT_COAST_GUIDES.map((d) => [d.spotName.toLowerCase().trim(), d])
    );

    return rows
      .filter((row) => row.isVisible)
      .map((row) => {
        const match = defaultMap.get(row.spotName.toLowerCase().trim());
        return {
          id: row.id,
          destination: normalizeCoastDestination(row.destination),
          spotName: row.spotName,
          shortDescription: row.shortDescription,
          visitorNotes: row.visitorNotes,
          mapUrl: row.mapUrl,
          imageUrl: row.imageUrl,
          sortOrder: row.sortOrder,
          isVisible: row.isVisible,
          categoryBadge: match?.categoryBadge,
          interestingFacts: match?.interestingFacts,
          distanceFromHomestay: match?.distanceFromHomestay,
          locationArea: match?.locationArea,
        };
      });
  } catch {
    return DEFAULT_COAST_GUIDES;
  }
}

export async function getAdminCoastGuides(): Promise<PublicCoastGuideSpot[]> {
  if (!isDatabaseConfigured()) {
    return [];
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(coastGuides)
    .orderBy(asc(coastGuides.sortOrder), asc(coastGuides.id));

  return rows.map((row) => ({
    id: row.id,
    destination: normalizeCoastDestination(row.destination),
    spotName: row.spotName,
    shortDescription: row.shortDescription,
    visitorNotes: row.visitorNotes,
    mapUrl: row.mapUrl,
    imageUrl: row.imageUrl,
    sortOrder: row.sortOrder,
    isVisible: row.isVisible,
  }));
}

export async function getAvailabilityBlocks(): Promise<PublicAvailabilityBlock[]> {
  "use cache";
  cacheTag(CACHE_TAGS.availability);
  cacheLife("minutes");

  return readAvailabilityBlocksUncached();
}

export async function readAvailabilityBlocksUncached(): Promise<PublicAvailabilityBlock[]> {
  if (!isDatabaseConfigured()) {
    return [];
  }

  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(availabilityBlocks)
      .orderBy(asc(availabilityBlocks.startDate), asc(availabilityBlocks.id));

    return rows.map((row) => ({
      id: row.id,
      startDate: row.startDate,
      endDate: row.endDate,
      status: row.status,
      note: row.note,
    }));
  } catch {
    return [];
  }
}

export async function getAdminEnquiries() {
  if (!isDatabaseConfigured()) {
    return [];
  }

  const db = getDb();
  return db.select().from(enquiries).orderBy(desc(enquiries.createdAt), desc(enquiries.id));
}

export async function getHomepageContent(): Promise<PublicHomepageContent> {
  "use cache";
  cacheTag(CACHE_TAGS.homepage);
  cacheLife("minutes");

  const snapshot = await readPublishedSnapshot<PublicHomepageContent>("homepage");
  if (snapshot) return snapshot;

  return readHomepageContentUncached();
}

export async function readHomepageContentUncached(): Promise<PublicHomepageContent> {
  if (!isDatabaseConfigured()) {
    return DEFAULT_HOMEPAGE_CONTENT;
  }

  try {
    const db = getDb();
    await ensureCmsTablesExist(db);
    const [row] = await db
      .select()
      .from(homepageContent)
      .where(eq(homepageContent.id, 1))
      .limit(1);

    if (!row) {
      return DEFAULT_HOMEPAGE_CONTENT;
    }

    return {
      heroTitle: row.heroTitle,
      heroSubtitle: row.heroSubtitle,
      heroImageUrl: row.heroImageUrl,
      heroSlides:
        Array.isArray(row.heroSlidesJson) && row.heroSlidesJson.length > 0
          ? row.heroSlidesJson
          : DEFAULT_HOMEPAGE_CONTENT.heroSlides,
      welcomeHeading: row.welcomeHeading,
      welcomeText: row.welcomeText,
      welcomeImages:
        Array.isArray(row.welcomeImagesJson) && row.welcomeImagesJson.length > 0
          ? row.welcomeImagesJson
          : DEFAULT_HOMEPAGE_CONTENT.welcomeImages,
      experiences:
        Array.isArray(row.experiencesJson) && row.experiencesJson.length > 0
          ? row.experiencesJson
          : DEFAULT_HOMEPAGE_CONTENT.experiences,
      sectionsVisibility: row.sectionsVisibilityJson || DEFAULT_HOMEPAGE_CONTENT.sectionsVisibility,
      accommodationSection: row.accommodationSectionJson?.heading
        ? { ...DEFAULT_ACCOMMODATION_SECTION, ...row.accommodationSectionJson }
        : DEFAULT_ACCOMMODATION_SECTION,
      isPublished: row.isPublished,
    };
  } catch {
    return DEFAULT_HOMEPAGE_CONTENT;
  }
}

export async function getRooms(): Promise<PublicRoomItem[]> {
  "use cache";
  cacheTag(CACHE_TAGS.rooms);
  cacheLife("minutes");

  return readRoomsUncached();
}

export async function readRoomsUncached(): Promise<PublicRoomItem[]> {
  if (!isDatabaseConfigured()) {
    return DEFAULT_ROOMS;
  }

  try {
    const db = getDb();
    await ensureCmsTablesExist(db);
    const rows = await db
      .select()
      .from(rooms)
      .where(eq(rooms.isVisible, true))
      .orderBy(asc(rooms.sortOrder), asc(rooms.id));

    if (rows.length === 0) {
      return DEFAULT_ROOMS;
    }

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      shortDescription: r.shortDescription,
      fullDescription: r.fullDescription,
      capacityGuests: r.capacityGuests,
      bedInfo: r.bedInfo,
      pricingNote: r.pricingNote,
      imageUrl: r.imageUrl,
      galleryImages: Array.isArray(r.galleryImagesJson) ? r.galleryImagesJson : [],
      facilities: Array.isArray(r.facilitiesJson) ? r.facilitiesJson : [],
      isFeatured: r.isFeatured,
      isVisible: r.isVisible,
      sortOrder: r.sortOrder,
    }));
  } catch {
    return DEFAULT_ROOMS;
  }
}

export async function getAdminRooms(): Promise<PublicRoomItem[]> {
  if (!isDatabaseConfigured()) {
    return DEFAULT_ROOMS;
  }

  try {
    const db = getDb();
    await ensureCmsTablesExist(db);
    const rows = await db
      .select()
      .from(rooms)
      .orderBy(asc(rooms.sortOrder), asc(rooms.id));

    if (rows.length === 0) {
      return DEFAULT_ROOMS;
    }

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      shortDescription: r.shortDescription,
      fullDescription: r.fullDescription,
      capacityGuests: r.capacityGuests,
      bedInfo: r.bedInfo,
      pricingNote: r.pricingNote,
      imageUrl: r.imageUrl,
      galleryImages: Array.isArray(r.galleryImagesJson) ? r.galleryImagesJson : [],
      facilities: Array.isArray(r.facilitiesJson) ? r.facilitiesJson : [],
      isFeatured: r.isFeatured,
      isVisible: r.isVisible,
      sortOrder: r.sortOrder,
    }));
  } catch {
    return DEFAULT_ROOMS;
  }
}

export async function getAboutContent(): Promise<PublicAboutContent> {
  "use cache";
  cacheTag(CACHE_TAGS.about);
  cacheLife("minutes");

  return readAboutContentUncached();
}

export async function readAboutContentUncached(): Promise<PublicAboutContent> {
  if (!isDatabaseConfigured()) {
    return DEFAULT_ABOUT_CONTENT;
  }

  try {
    const db = getDb();
    await ensureCmsTablesExist(db);
    const [row] = await db
      .select()
      .from(aboutContent)
      .where(eq(aboutContent.id, 1))
      .limit(1);

    if (!row) {
      return DEFAULT_ABOUT_CONTENT;
    }

    return {
      heading: row.heading,
      intro: row.intro,
      fullDescription: row.fullDescription,
      images: Array.isArray(row.imagesJson) && row.imagesJson.length > 0
        ? row.imagesJson
        : DEFAULT_ABOUT_CONTENT.images,
      highlights: Array.isArray(row.highlightsJson) && row.highlightsJson.length > 0
        ? row.highlightsJson
        : DEFAULT_ABOUT_CONTENT.highlights,
    };
  } catch {
    return DEFAULT_ABOUT_CONTENT;
  }
}

export async function getSeoSettings(): Promise<PublicSeoSettings> {
  "use cache";
  cacheTag(CACHE_TAGS.seo);
  cacheLife("minutes");

  return readSeoSettingsUncached();
}

export async function readSeoSettingsUncached(): Promise<PublicSeoSettings> {
  if (!isDatabaseConfigured()) {
    return DEFAULT_SEO_SETTINGS;
  }

  try {
    const db = getDb();
    await ensureCmsTablesExist(db);
    const [row] = await db
      .select()
      .from(seoSettings)
      .where(eq(seoSettings.id, 1))
      .limit(1);

    if (!row) {
      return DEFAULT_SEO_SETTINGS;
    }

    return {
      metaTitle: row.metaTitle,
      metaDescription: row.metaDescription,
      keywords: row.keywords,
      ogTitle: row.ogTitle,
      ogDescription: row.ogDescription,
      ogImageUrl: row.ogImageUrl,
      canonicalUrl: row.canonicalUrl,
    };
  } catch {
    return DEFAULT_SEO_SETTINGS;
  }
}

export async function getMediaItems(): Promise<PublicMediaItem[]> {
  "use cache";
  cacheTag(CACHE_TAGS.media);
  cacheLife("minutes");

  return readMediaItemsUncached();
}

export async function readMediaItemsUncached(): Promise<PublicMediaItem[]> {
  if (!isDatabaseConfigured()) {
    return [];
  }

  try {
    const db = getDb();
    await ensureCmsTablesExist(db);
    const rows = await db
      .select()
      .from(mediaItems)
      .orderBy(desc(mediaItems.createdAt), desc(mediaItems.id));

    return rows.map((m) => ({
      id: m.id,
      title: m.title,
      caption: m.caption,
      altText: m.altText,
      url: m.url,
      storageType: m.storageType,
      publicId: m.publicId,
      category: m.category,
      isFeaturedHomepage: m.isFeaturedHomepage,
      sortOrder: m.sortOrder,
      fileSize: m.fileSize,
      mimeType: m.mimeType,
      createdAt: m.createdAt.toISOString(),
    }));
  } catch {
    return [];
  }
}

export async function getThemes(): Promise<PublicThemeItem[]> {
  "use cache";
  cacheTag(CACHE_TAGS.theme);
  cacheLife("minutes");

  return readThemesUncached();
}

export async function readThemesUncached(): Promise<PublicThemeItem[]> {
  if (!isDatabaseConfigured()) {
    return DEFAULT_THEMES;
  }

  try {
    const db = getDb();
    await ensureCmsTablesExist(db);
    const rows = await db.select().from(themes);

    if (rows.length === 0) {
      return DEFAULT_THEMES;
    }

    const dbThemeMap = new Map<string, PublicThemeItem>();
    for (const r of rows) {
      dbThemeMap.set(r.id, {
        id: r.id,
        name: r.name,
        description: r.description,
        category: (r.category as PublicThemeItem["category"]) || "custom",
        colors: r.colorsJson,
        typography: r.typographyJson,
        buttonStyle: r.buttonStyleJson,
        decorations: {
          snowfallEnabled: r.decorationsJson?.snowfallEnabled ?? true,
          snowfallIntensity: r.decorationsJson?.snowfallIntensity ?? "medium",
          stickersEnabled: r.decorationsJson?.stickersEnabled ?? true,
          stickerIntensity: r.decorationsJson?.stickerIntensity ?? "normal",
          ...r.decorationsJson,
        },
        isCustom: r.isCustom,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      });
    }

    const combined: PublicThemeItem[] = [];
    for (const preset of DEFAULT_THEMES) {
      if (dbThemeMap.has(preset.id)) {
        combined.push(dbThemeMap.get(preset.id)!);
        dbThemeMap.delete(preset.id);
      } else {
        combined.push(preset);
      }
    }

    for (const customTheme of dbThemeMap.values()) {
      combined.push(customTheme);
    }

    return combined;
  } catch {
    return DEFAULT_THEMES;
  }
}

export async function getThemeSettings(): Promise<PublicThemeSettings> {
  "use cache";
  cacheTag(CACHE_TAGS.theme);
  cacheLife("minutes");

  return readThemeSettingsUncached();
}

export async function readThemeSettingsUncached(): Promise<PublicThemeSettings> {
  if (!isDatabaseConfigured()) {
    return DEFAULT_THEME_SETTINGS;
  }

  try {
    const db = getDb();
    await ensureCmsTablesExist(db);
    const [row] = await db.select().from(themeSettings).where(eq(themeSettings.id, 1)).limit(1);

    if (!row) {
      return DEFAULT_THEME_SETTINGS;
    }

    return {
      activeThemeId: row.activeThemeId,
      manualOverride: row.manualOverride,
      scheduledThemeId: row.scheduledThemeId,
      scheduleStartDate: row.scheduleStartDate,
      scheduleEndDate: row.scheduleEndDate,
      returnToThemeId: row.returnToThemeId,
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch {
    return DEFAULT_THEME_SETTINGS;
  }
}

export async function getActiveThemeConfig(): Promise<PublicThemeItem> {
  "use cache";
  cacheTag(CACHE_TAGS.theme);
  cacheLife("minutes");

  return readActiveThemeConfigUncached();
}

export async function readActiveThemeConfigUncached(): Promise<PublicThemeItem> {
  const [themesList, settings] = await Promise.all([
    readThemesUncached(),
    readThemeSettingsUncached(),
  ]);

  const effectiveId = resolveEffectiveThemeId(settings);
  const matched = themesList.find((t) => t.id === effectiveId);
  return matched || themesList[0] || DEFAULT_THEMES[0];
}

export async function getApprovedReviews(): Promise<PublicGuestReview[]> {
  "use cache";
  cacheTag(CACHE_TAGS.reviews);
  cacheLife("minutes");

  return readApprovedReviewsUncached();
}

export async function readApprovedReviewsUncached(): Promise<PublicGuestReview[]> {
  if (!isDatabaseConfigured()) {
    return [];
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  try {
    const rows = await db
      .select()
      .from(guestReviews)
      .where(eq(guestReviews.status, "approved"))
      .orderBy(desc(guestReviews.isFeatured), desc(guestReviews.reviewDate), desc(guestReviews.createdAt));

    return rows.map((r) => ({
      id: r.id,
      guestName: r.guestName,
      rating: r.rating,
      reviewText: r.reviewText,
      stayContext: r.stayContext,
      status: r.status as "pending" | "approved" | "rejected",
      isFeatured: r.isFeatured,
      source: r.source || "Direct Guest Feedback",
      originalUrl: r.originalUrl || "",
      imageUrl: r.imageUrl || "",
      imageAlt: r.imageAlt || "",
      // Private evidence is never exposed publicly
      reviewDate: (r.reviewDate || r.createdAt).toISOString(),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  } catch {
    return [];
  }
}

export async function getAdminReviews(): Promise<PublicGuestReview[]> {
  if (!isDatabaseConfigured()) {
    return [];
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  try {
    const rows = await db
      .select()
      .from(guestReviews)
      .orderBy(desc(guestReviews.createdAt));

    return rows.map((r) => ({
      id: r.id,
      guestName: r.guestName,
      rating: r.rating,
      reviewText: r.reviewText,
      stayContext: r.stayContext,
      status: r.status as "pending" | "approved" | "rejected",
      isFeatured: r.isFeatured,
      source: r.source || "Direct Guest Feedback",
      originalUrl: r.originalUrl || "",
      imageUrl: r.imageUrl || "",
      imageAlt: r.imageAlt || "",
      evidenceImageUrl: r.evidenceImageUrl || "",
      reviewDate: (r.reviewDate || r.createdAt).toISOString(),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  } catch {
    return [];
  }
}

export async function getPricingSettings(): Promise<PublicPricingSettings> {
  "use cache";
  cacheTag(CACHE_TAGS.pricing);
  cacheLife("minutes");

  return readPricingSettingsUncached();
}

export async function readPricingSettingsUncached(): Promise<PublicPricingSettings> {
  if (!isDatabaseConfigured()) {
    return DEFAULT_PRICING_SETTINGS;
  }

  try {
    const db = getDb();
    await ensureCmsTablesExist(db);
    const [row] = await db
      .select()
      .from(pricingSettings)
      .where(eq(pricingSettings.id, 1))
      .limit(1);

    if (!row) {
      return DEFAULT_PRICING_SETTINGS;
    }

    return {
      oneAdultRoomOnly: row.oneAdultRoomOnly,
      oneAdultWithFood: row.oneAdultWithFood,
      twoAdultsRoomOnly: row.twoAdultsRoomOnly,
      twoAdultsWithFood: row.twoAdultsWithFood,
      child5To10RoomOnly: row.child5To10RoomOnly,
      child5To10WithFood: row.child5To10WithFood,
      childUnder5RoomOnly: row.childUnder5RoomOnly,
      childUnder5DefaultFood: row.childUnder5DefaultFood,
      maxAdults: row.maxAdults,
      maxTotalGuests: row.maxTotalGuests,
      defaultTestimonialDiscountPercent: row.defaultTestimonialDiscountPercent,
      foodPolicyNote: row.foodPolicyNote,
      under5PolicyNote: row.under5PolicyNote,
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch {
    return DEFAULT_PRICING_SETTINGS;
  }
}

export async function getApprovedTestimonials(): Promise<PublicTestimonial[]> {
  "use cache";
  cacheTag(CACHE_TAGS.testimonials);
  cacheLife("minutes");

  return readApprovedTestimonialsUncached();
}

export async function readApprovedTestimonialsUncached(): Promise<PublicTestimonial[]> {
  if (!isDatabaseConfigured()) {
    return [];
  }

  try {
    const db = getDb();
    await ensureCmsTablesExist(db);
    const rows = await db
      .select()
      .from(guestTestimonials)
      .where(eq(guestTestimonials.status, "approved"))
      .orderBy(desc(guestTestimonials.isFeatured), desc(guestTestimonials.createdAt));

    return rows.map((r) => ({
      id: r.id,
      guestName: r.guestName,
      stayContext: r.stayContext,
      rating: r.rating,
      shortText: r.shortText,
      imageUrl: r.imageUrl || "",
      videoUrl: r.videoUrl || "",
      status: "approved",
      isFeatured: r.isFeatured,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  } catch {
    return [];
  }
}

export async function getAdminTestimonials(): Promise<AdminTestimonialItem[]> {
  if (!isDatabaseConfigured()) {
    return [];
  }

  try {
    const db = getDb();
    await ensureCmsTablesExist(db);
    const [rows, couponRows] = await Promise.all([
      db.select().from(guestTestimonials).orderBy(desc(guestTestimonials.createdAt)),
      db.select().from(coupons),
    ]);

    const couponById = new Map(couponRows.map((c) => [c.id, c]));

    return rows.map((r) => {
      const coupon = r.couponId ? couponById.get(r.couponId) : undefined;
      return {
        id: r.id,
        guestName: r.guestName,
        guestPhone: r.guestPhone,
        guestEmail: r.guestEmail,
        stayContext: r.stayContext,
        rating: r.rating,
        shortText: r.shortText,
        imageUrl: r.imageUrl || "",
        imagePublicId: r.imagePublicId || "",
        videoUrl: r.videoUrl || "",
        videoPublicId: r.videoPublicId || "",
        status: r.status as "pending" | "approved" | "rejected",
        isFeatured: r.isFeatured,
        claimToken: r.claimToken,
        couponId: r.couponId ?? null,
        couponCode: coupon?.code ?? null,
        couponActive: Boolean(coupon?.isActive),
        couponUsedCount: coupon?.usedCount ?? 0,
        couponMaxUses: coupon?.maxUses ?? 1,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      };
    });
  } catch {
    return [];
  }
}

export async function getAdminCoupons(): Promise<AdminCouponItem[]> {
  if (!isDatabaseConfigured()) {
    return [];
  }

  try {
    const db = getDb();
    await ensureCmsTablesExist(db);
    const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));

    return rows.map((c) => ({
      id: c.id,
      code: c.code,
      discountType: c.discountType === "flat" ? "flat" : "percent",
      discountValue: c.discountValue,
      maxUses: c.maxUses,
      usedCount: c.usedCount,
      isActive: c.isActive,
      expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
      source: c.source === "testimonial" ? "testimonial" : "admin",
      testimonialId: c.testimonialId ?? null,
      assignedGuestName: c.assignedGuestName || "",
      assignedGuestPhone: c.assignedGuestPhone || "",
      notes: c.notes || "",
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    }));
  } catch {
    return [];
  }
}

export async function getAdminBookings(): Promise<AdminBookingItem[]> {
  if (!isDatabaseConfigured()) {
    return [];
  }

  try {
    const db = getDb();
    await ensureCmsTablesExist(db);
    const rows = await db.select().from(bookings).orderBy(desc(bookings.createdAt));

    return rows.map((b) => ({
      id: b.id,
      bookingRef: b.bookingRef,
      guestName: b.guestName,
      guestPhone: b.guestPhone,
      guestEmail: b.guestEmail,
      specialRequests: b.specialRequests,
      checkIn: b.checkIn,
      checkOut: b.checkOut,
      nights: b.nights,
      adults: b.adults,
      children5To10: b.children5To10,
      childrenUnder5: b.childrenUnder5,
      includeUnder5Food: b.includeUnder5Food,
      packageType: b.packageType,
      baseSubtotalInr: b.baseSubtotalInr,
      discountInr: b.discountInr,
      finalAmountInr: b.finalAmountInr,
      finalAmountPaise: b.finalAmountPaise,
      couponId: b.couponId ?? null,
      couponCode: b.couponCode || "",
      razorpayPaymentLinkId: b.razorpayPaymentLinkId || "",
      razorpayPaymentLinkUrl: b.razorpayPaymentLinkUrl || "",
      razorpayPaymentId: b.razorpayPaymentId || "",
      paymentStatus: b.paymentStatus as AdminBookingItem["paymentStatus"],
      availabilityBlockId: b.availabilityBlockId ?? null,
      expiresAt: b.expiresAt.toISOString(),
      paidAt: b.paidAt ? b.paidAt.toISOString() : null,
      createdAt: b.createdAt.toISOString(),
      updatedAt: b.updatedAt.toISOString(),
    }));
  } catch {
    return [];
  }
}
