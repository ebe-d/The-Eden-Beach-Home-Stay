import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export type FacilityItem = {
  id: string;
  title: string;
  description: string;
  icon: "ac" | "wifi" | "bath" | "bed" | "users" | "waves" | "beach" | "parking" | "car";
  isVisible?: boolean;
};

export type PackageItem = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  inclusions: string[];
  badge: string;
  enquiryPackageValue: "Room Only" | "Breakfast + Lunch" | "Breakfast + Dinner";
  imageUrl?: string;
  guestCapacityText?: string;
  bedInfoText?: string;
  supportingText?: string;
  ctaLabel?: string;
  detailsLabel?: string;
  detailsHref?: string;
  isVisible?: boolean;
  sortOrder?: number;
};

export type AccommodationSectionConfig = {
  eyebrow: string;
  heading: string;
  buttonText: string;
  buttonHref: string;
};

export const GALLERY_CATEGORIES = [
  "Bedroom",
  "Beds",
  "Bathroom",
  "Property",
  "Beachfront Views",
  "Nearby Coast",
] as const;

export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];

export const ENQUIRY_STATUSES = [
  "New",
  "Contacted",
  "Confirmed",
  "Cancelled",
] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const PACKAGE_OPTIONS = [
  "Room Only",
  "Breakfast + Lunch",
  "Breakfast + Dinner",
] as const;

export type PackageOption = (typeof PACKAGE_OPTIONS)[number];

export const COAST_DESTINATIONS = [
  "Bhatkal",
  "Murdeshwar",
  "Honnavar",
  "Kumta",
  "Gokarna",
] as const;

export type CoastDestination = (typeof COAST_DESTINATIONS)[number];

const LEGACY_COAST_DESTINATION_MAP: Record<string, CoastDestination> = {
  bhatkal: "Bhatkal",
  "bhatkal and nearby attractions": "Bhatkal",
  murdeshwar: "Murdeshwar",
  murudeshwar: "Murdeshwar",
  honnavar: "Honnavar",
  "honnavar and kasarkod": "Honnavar",
  kumta: "Kumta",
  "kumta and western ghats": "Kumta",
  gokarna: "Gokarna",
  "gokarna beaches and temples": "Gokarna",
  "longer day trips": "Gokarna",
};

/** Maps legacy Explore Coast destination strings to a canonical COAST_DESTINATIONS value, or null if unrecognized. */
export function tryNormalizeCoastDestination(value: string): CoastDestination | null {
  const trimmed = value.trim();
  if ((COAST_DESTINATIONS as readonly string[]).includes(trimmed)) {
    return trimmed as CoastDestination;
  }

  const lower = trimmed.toLowerCase();
  if (LEGACY_COAST_DESTINATION_MAP[lower]) {
    return LEGACY_COAST_DESTINATION_MAP[lower];
  }
  if (lower.includes("bhatkal")) return "Bhatkal";
  if (lower.includes("murudeshwar") || lower.includes("murdeshwar")) return "Murdeshwar";
  if (lower.includes("honnavar") || lower.includes("kasarkod")) return "Honnavar";
  if (lower.includes("kumta") || lower.includes("western ghats")) return "Kumta";
  if (lower.includes("gokarna")) return "Gokarna";
  return null;
}

/** Normalizes any stored destination string to a canonical COAST_DESTINATIONS value for rendering/editing. */
export function normalizeCoastDestination(
  value: string,
  fallback: CoastDestination = "Gokarna"
): CoastDestination {
  return tryNormalizeCoastDestination(value) ?? fallback;
}

export const AVAILABILITY_STATUSES = [
  "Unavailable",
  "Confirmed Hold",
  "Maintenance",
] as const;

export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

export const siteSettings = pgTable("site_settings", {
  id: integer("id").primaryKey().default(1),
  businessName: text("business_name").notNull(),
  whatsappNumber: text("whatsapp_number").notNull().default(""),
  contactPhone: text("contact_phone").notNull().default(""),
  contactEmail: text("contact_email").notNull().default(""),
  addressLine: text("address_line").notNull(),
  mapLinkUrl: text("map_link_url").notNull(),
  checkInNote: text("check_in_note").notNull(),
  bookingDisclaimer: text("booking_disclaimer").notNull(),
  facilitiesJson: jsonb("facilities_json").$type<FacilityItem[]>().notNull(),
  packagesJson: jsonb("packages_json").$type<PackageItem[]>().notNull(),
  beveragesNote: text("beverages_note").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const enquiries = pgTable("enquiries", {
  id: serial("id").primaryKey(),
  guestName: text("guest_name").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull().default(""),
  checkIn: text("check_in").notNull(),
  checkOut: text("check_out").notNull(),
  guests: integer("guests").notNull(),
  packageType: text("package_type").notNull(),
  addonBeds: integer("addon_beds").notNull().default(0),
  specialRequests: text("special_requests").notNull().default(""),
  status: text("status").notNull().default("New"),
  internalNotes: text("internal_notes").notNull().default(""),
  source: text("source").notNull().default("web_form"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const galleryImages = pgTable("gallery_images", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  caption: text("caption").notNull().default(""),
  category: text("category").notNull(),
  imageUrl: text("image_url").notNull(),
  isStockPlaceholder: boolean("is_stock_placeholder").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  isVisible: boolean("is_visible").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const coastGuides = pgTable("coast_guides", {
  id: serial("id").primaryKey(),
  destination: text("destination").notNull(),
  spotName: text("spot_name").notNull(),
  shortDescription: text("short_description").notNull(),
  visitorNotes: text("visitor_notes").notNull(),
  mapUrl: text("map_url").notNull(),
  imageUrl: text("image_url").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isVisible: boolean("is_visible").notNull().default(true),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const availabilityBlocks = pgTable("availability_blocks", {
  id: serial("id").primaryKey(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  status: text("status").notNull().default("Unavailable"),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const adminUsers = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  sessionVersion: integer("session_version").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const REVIEW_SOURCES = [
  "Direct Guest Feedback",
  "Google Maps",
  "TripAdvisor",
  "Booking.com",
  "Facebook",
  "Other",
] as const;
export type ReviewSource = (typeof REVIEW_SOURCES)[number];

export const guestReviews = pgTable("guest_reviews", {
  id: serial("id").primaryKey(),
  guestName: text("guest_name").notNull(),
  rating: integer("rating").notNull().default(5),
  reviewText: text("review_text").notNull(),
  stayContext: text("stay_context").notNull().default("Coastal Beachfront Stay"),
  status: text("status").notNull().default("pending"),
  isFeatured: boolean("is_featured").notNull().default(false),
  source: text("source").notNull().default("Direct Guest Feedback"),
  originalUrl: text("original_url").notNull().default(""),
  imageUrl: text("image_url").notNull().default(""),
  imageAlt: text("image_alt").notNull().default(""),
  evidenceImageUrl: text("evidence_image_url").notNull().default(""),
  reviewDate: timestamp("review_date").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  attempts: integer("attempts").notNull().default(1),
  blockedUntil: timestamp("blocked_until"),
  firstAttemptAt: timestamp("first_attempt_at").defaultNow().notNull(),
  lastAttemptAt: timestamp("last_attempt_at").defaultNow().notNull(),
  resetAt: timestamp("reset_at").notNull(),
});

export type HeroSlide = {
  id: string;
  imageUrl: string;
  title?: string;
  subtitle?: string;
};

export type ExperienceItem = {
  id: string;
  number: string;
  title: string;
  description: string;
  badge?: string;
  imageUrl?: string;
};

export type SectionVisibility = {
  hero: boolean;
  welcome: boolean;
  rooms: boolean;
  facilities: boolean;
  experiences: boolean;
  gallery: boolean;
  coast: boolean;
  enquiry: boolean;
};

export const homepageContent = pgTable("homepage_content", {
  id: integer("id").primaryKey().default(1),
  heroTitle: text("hero_title").notNull(),
  heroSubtitle: text("hero_subtitle").notNull(),
  heroImageUrl: text("hero_image_url").notNull(),
  heroSlidesJson: jsonb("hero_slides_json").$type<HeroSlide[]>().notNull().default([]),
  welcomeHeading: text("welcome_heading").notNull(),
  welcomeText: text("welcome_text").notNull(),
  welcomeImagesJson: jsonb("welcome_images_json").$type<string[]>().notNull().default([]),
  experiencesJson: jsonb("experiences_json").$type<ExperienceItem[]>().notNull().default([]),
  sectionsVisibilityJson: jsonb("sections_visibility_json").$type<SectionVisibility>().notNull(),
  accommodationSectionJson: jsonb("accommodation_section_json").$type<AccommodationSectionConfig>(),
  isPublished: boolean("is_published").notNull().default(true),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const rooms = pgTable("rooms", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  shortDescription: text("short_description").notNull(),
  fullDescription: text("full_description").notNull().default(""),
  capacityGuests: integer("capacity_guests").notNull().default(4),
  bedInfo: text("bed_info").notNull().default("1 Main Bed + Optional Extra Sleeping Arrangements"),
  pricingNote: text("pricing_note").notNull().default("Prices provided upon enquiry"),
  imageUrl: text("image_url").notNull(),
  galleryImagesJson: jsonb("gallery_images_json").$type<string[]>().notNull().default([]),
  facilitiesJson: jsonb("facilities_json").$type<string[]>().notNull().default([]),
  isFeatured: boolean("is_featured").notNull().default(true),
  isVisible: boolean("is_visible").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(1),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const mediaItems = pgTable("media_items", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  caption: text("caption").notNull().default(""),
  altText: text("alt_text").notNull().default(""),
  url: text("url").notNull(),
  storageType: text("storage_type").notNull().default("local"),
  publicId: text("public_id").notNull().default(""),
  category: text("category").notNull().default("General"),
  isFeaturedHomepage: boolean("is_featured_homepage").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  fileSize: integer("file_size").notNull().default(0),
  mimeType: text("mime_type").notNull().default("image/jpeg"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const aboutContent = pgTable("about_content", {
  id: integer("id").primaryKey().default(1),
  heading: text("heading").notNull(),
  intro: text("intro").notNull(),
  fullDescription: text("full_description").notNull(),
  imagesJson: jsonb("images_json").$type<string[]>().notNull().default([]),
  highlightsJson: jsonb("highlights_json").$type<Array<{ title: string; desc: string }>>().notNull().default([]),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const seoSettings = pgTable("seo_settings", {
  id: integer("id").primaryKey().default(1),
  metaTitle: text("meta_title").notNull(),
  metaDescription: text("meta_description").notNull(),
  keywords: text("keywords").notNull().default(""),
  ogTitle: text("og_title").notNull().default(""),
  ogDescription: text("og_description").notNull().default(""),
  ogImageUrl: text("og_image_url").notNull().default(""),
  canonicalUrl: text("canonical_url").notNull().default(""),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type ThemeColors = {
  primary: string;
  secondary: string;
  accent: string;
  accentHover?: string;
  background: string;
  surface: string;
  surfaceElevated?: string;
  text: string;
  mutedText: string;
  buttonBg?: string;
  buttonText: string;
  buttonHoverBg?: string;
  borderColor: string;
};

export type ThemeTypography = {
  headingFont: "cormorant" | "playfair" | "serif" | "sans";
  headingLetterSpacing: "normal" | "tight" | "wide";
};

export type ThemeButtonStyle = {
  buttonRadius: "4px" | "8px" | "12px" | "9999px";
  buttonStyle: "solid" | "elevated" | "outlined";
};

export type SnowfallIntensity = "light" | "medium" | "heavy";
export type StickerIntensity = "minimal" | "normal";

export type ThemeDecorations = {
  enabled: boolean;
  type:
    | "none"
    | "diwali-diyas"
    | "christmas-pine"
    | "newyear-sparkles"
    | "holi-colours"
    | "summer-waves"
    | "monsoon-raindrops"
    | "winter-warmth";
  subtleBanner: boolean;
  festiveGreeting?: string;
  // Christmas Winter Wonderland settings
  snowfallEnabled?: boolean;
  snowfallIntensity?: SnowfallIntensity;
  stickersEnabled?: boolean;
  stickerIntensity?: StickerIntensity;
};

export type ThemeItem = {
  id: string;
  name: string;
  description: string;
  category: "preset" | "festival" | "season" | "custom";
  colors: ThemeColors;
  typography: ThemeTypography;
  buttonStyle: ThemeButtonStyle;
  decorations: ThemeDecorations;
  isCustom: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export const themes = pgTable("themes", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull().default("preset"),
  colorsJson: jsonb("colors_json").$type<ThemeColors>().notNull(),
  typographyJson: jsonb("typography_json").$type<ThemeTypography>().notNull(),
  buttonStyleJson: jsonb("button_style_json").$type<ThemeButtonStyle>().notNull(),
  decorationsJson: jsonb("decorations_json").$type<ThemeDecorations>().notNull(),
  isCustom: boolean("is_custom").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const themeSettings = pgTable("theme_settings", {
  id: integer("id").primaryKey().default(1),
  activeThemeId: text("active_theme_id").notNull().default("default"),
  manualOverride: boolean("manual_override").notNull().default(true),
  scheduledThemeId: text("scheduled_theme_id"),
  scheduleStartDate: text("schedule_start_date"),
  scheduleEndDate: text("schedule_end_date"),
  returnToThemeId: text("return_to_theme_id").notNull().default("default"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const pricingSettings = pgTable("pricing_settings", {
  id: integer("id").primaryKey().default(1),
  oneAdultRoomOnly: integer("one_adult_room_only").notNull().default(2000),
  oneAdultWithFood: integer("one_adult_with_food").notNull().default(2500),
  twoAdultsRoomOnly: integer("two_adults_room_only").notNull().default(2500),
  twoAdultsWithFood: integer("two_adults_with_food").notNull().default(3000),
  child5To10RoomOnly: integer("child_5_to_10_room_only").notNull().default(300),
  child5To10WithFood: integer("child_5_to_10_with_food").notNull().default(500),
  childUnder5RoomOnly: integer("child_under_5_room_only").notNull().default(0),
  childUnder5DefaultFood: integer("child_under_5_default_food").notNull().default(300),
  maxAdults: integer("max_adults").notNull().default(2),
  maxTotalGuests: integer("max_total_guests").notNull().default(4),
  defaultTestimonialDiscountPercent: integer("default_testimonial_discount_percent")
    .notNull()
    .default(10),
  foodPolicyNote: text("food_policy_note")
    .notNull()
    .default("Food = Breakfast + 1 meal (choice of Lunch or Dinner). Additional meals will be charged accordingly."),
  under5PolicyNote: text("under_5_policy_note")
    .notNull()
    .default(
      "Children below 5 years stay at no charge; default kid food is ₹300/night when dining with food. Any additional meal needs must be informed 1 day prior and extra charges discussed directly with the owner."
    ),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const TESTIMONIAL_STATUSES = ["pending", "approved", "rejected"] as const;
export type TestimonialStatus = (typeof TESTIMONIAL_STATUSES)[number];

export const COUPON_DISCOUNT_TYPES = ["percent", "flat"] as const;
export type CouponDiscountType = (typeof COUPON_DISCOUNT_TYPES)[number];

export const COUPON_SOURCES = ["testimonial", "admin"] as const;
export type CouponSource = (typeof COUPON_SOURCES)[number];

export const BOOKING_PAYMENT_STATUSES = [
  "created",
  "paid",
  "failed",
  "expired",
  "cancelled",
] as const;
export type BookingPaymentStatus = (typeof BOOKING_PAYMENT_STATUSES)[number];

export const coupons = pgTable("coupons", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  discountType: text("discount_type").notNull().default("percent"),
  discountValue: integer("discount_value").notNull().default(10),
  maxUses: integer("max_uses").notNull().default(1),
  usedCount: integer("used_count").notNull().default(0),
  isActive: boolean("is_active").notNull().default(false),
  expiresAt: timestamp("expires_at"),
  source: text("source").notNull().default("admin"),
  testimonialId: integer("testimonial_id"),
  assignedGuestName: text("assigned_guest_name").notNull().default(""),
  assignedGuestPhone: text("assigned_guest_phone").notNull().default(""),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const guestTestimonials = pgTable("guest_testimonials", {
  id: serial("id").primaryKey(),
  guestName: text("guest_name").notNull(),
  guestPhone: text("guest_phone").notNull().default(""),
  guestEmail: text("guest_email").notNull().default(""),
  stayContext: text("stay_context").notNull().default("Coastal Beachfront Stay"),
  rating: integer("rating").notNull().default(5),
  shortText: text("short_text").notNull(),
  imageUrl: text("image_url").notNull().default(""),
  imagePublicId: text("image_public_id").notNull().default(""),
  videoUrl: text("video_url").notNull().default(""),
  videoPublicId: text("video_public_id").notNull().default(""),
  status: text("status").notNull().default("pending"),
  isFeatured: boolean("is_featured").notNull().default(false),
  claimToken: text("claim_token").notNull().unique(),
  couponId: integer("coupon_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const bookings = pgTable("bookings", {
  id: serial("id").primaryKey(),
  bookingRef: text("booking_ref").notNull().unique(),
  guestName: text("guest_name").notNull(),
  guestPhone: text("guest_phone").notNull(),
  guestEmail: text("guest_email").notNull().default(""),
  specialRequests: text("special_requests").notNull().default(""),
  checkIn: text("check_in").notNull(),
  checkOut: text("check_out").notNull(),
  nights: integer("nights").notNull(),
  adults: integer("adults").notNull().default(2),
  children5To10: integer("children_5_to_10").notNull().default(0),
  childrenUnder5: integer("children_under_5").notNull().default(0),
  includeUnder5Food: boolean("include_under_5_food").notNull().default(true),
  packageType: text("package_type").notNull(),
  baseSubtotalInr: integer("base_subtotal_inr").notNull(),
  discountInr: integer("discount_inr").notNull().default(0),
  finalAmountInr: integer("final_amount_inr").notNull(),
  finalAmountPaise: integer("final_amount_paise").notNull(),
  couponId: integer("coupon_id"),
  couponCode: text("coupon_code").notNull().default(""),
  razorpayPaymentLinkId: text("razorpay_payment_link_id").notNull().default(""),
  razorpayPaymentLinkUrl: text("razorpay_payment_link_url").notNull().default(""),
  razorpayPaymentId: text("razorpay_payment_id").notNull().default(""),
  razorpaySignature: text("razorpay_signature").notNull().default(""),
  paymentStatus: text("payment_status").notNull().default("created"),
  availabilityBlockId: integer("availability_block_id"),
  expiresAt: timestamp("expires_at").notNull(),
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const publishedSnapshots = pgTable("published_snapshots", {
  key: text("key").primaryKey(),
  dataJson: jsonb("data_json").$type<unknown>().notNull(),
  publishedAt: timestamp("published_at").defaultNow().notNull(),
});

