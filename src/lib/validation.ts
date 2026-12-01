import { z } from "zod";
import {
  AVAILABILITY_STATUSES,
  COAST_DESTINATIONS,
  ENQUIRY_STATUSES,
  GALLERY_CATEGORIES,
  PACKAGE_OPTIONS,
  tryNormalizeCoastDestination,
} from "@/db/schema";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function getTodayIsoDate(): string {
  // Use IST (Asia/Kolkata) since the property is in Karnataka, India.
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}

export function isValidHttpOrLocalUrl(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export const enquiryCreateSchema = z
  .object({
    guestName: z
      .string()
      .trim()
      .min(2, "Please enter your full name (at least 2 characters).")
      .max(100, "Name cannot exceed 100 characters."),
    phone: z
      .string()
      .trim()
      .refine(
        (val) => {
          const digits = val.replace(/[^\d]/g, "");
          return digits.length >= 7 && digits.length <= 15;
        },
        { message: "Please enter a valid phone number (7 to 15 digits)." }
      ),
    email: z
      .string()
      .trim()
      .max(150)
      .optional()
      .default("")
      .refine((val) => val === "" || z.string().email().safeParse(val).success, {
        message: "Please enter a valid email address or leave it blank.",
      }),
    checkIn: z.string().regex(ISO_DATE_RE, "Select a valid check-in date."),
    checkOut: z.string().regex(ISO_DATE_RE, "Select a valid check-out date."),
    guests: z.coerce
      .number()
      .int()
      .min(1, "At least 1 guest is required.")
      .max(4, "The private room accommodates a maximum of 4 guests."),
    packageType: z.enum(PACKAGE_OPTIONS, {
      message: "Please choose one of the available stay packages.",
    }),
    addonBeds: z.coerce
      .number()
      .int()
      .min(0, "Extra sleeping arrangements cannot be negative.")
      .max(2, "Up to 2 optional extra sleeping arrangements can be requested.")
      .default(0),
    specialRequests: z
      .string()
      .trim()
      .max(1000, "Special requests must be under 1000 characters.")
      .optional()
      .default(""),
    source: z.enum(["web_form", "whatsapp_fallback"]).optional().default("web_form"),
  })
  .superRefine((data, ctx) => {
    const today = getTodayIsoDate();
    if (data.checkIn < today) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["checkIn"],
        message: "Check-in date cannot be in the past.",
      });
    }
    if (data.checkOut <= data.checkIn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["checkOut"],
        message: "Check-out date must be after check-in date.",
      });
    }
  });

export const enquiryUpdateSchema = z.object({
  status: z.enum(ENQUIRY_STATUSES).optional(),
  internalNotes: z.string().max(3000).optional(),
});

export const facilityItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(4).max(500),
  icon: z.enum([
    "ac",
    "wifi",
    "bath",
    "bed",
    "users",
    "waves",
    "beach",
    "parking",
    "car",
  ]),
  isVisible: z.boolean().default(true).optional(),
});

export const packageItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  slug: z.string().trim().min(1).max(80),
  title: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().min(2).max(180),
  description: z.string().trim().min(4).max(700),
  inclusions: z.array(z.string().trim().min(2).max(200)).min(1).max(10),
  badge: z.string().trim().min(2).max(60),
  enquiryPackageValue: z.enum(PACKAGE_OPTIONS),
  imageUrl: z
    .string()
    .trim()
    .refine((val) => val === "" || isValidHttpOrLocalUrl(val), {
      message: "Provide a valid http(s) or local image URL.",
    })
    .optional()
    .default(""),
  guestCapacityText: z.string().trim().max(120).optional().default("Up to 4 guests"),
  bedInfoText: z
    .string()
    .trim()
    .max(180)
    .optional()
    .default("1 Main Bed + Optional Extra Sleeping Arrangements"),
  supportingText: z.string().trim().max(220).optional().default(""),
  ctaLabel: z.string().trim().max(60).optional().default("Book Now"),
  detailsLabel: z.string().trim().max(60).optional().default("More Details"),
  detailsHref: z
    .string()
    .trim()
    .refine((val) => val === "" || isValidHttpOrLocalUrl(val), {
      message: "Provide a valid destination URL or relative path.",
    })
    .optional()
    .default("/stay"),
  isVisible: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
});

export const settingsUpdateSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  whatsappNumber: z
    .string()
    .trim()
    .max(30)
    .refine(
      (val) => {
        if (val === "") return true;
        const digits = val.replace(/[^\d]/g, "");
        return digits.length >= 8 && digits.length <= 15;
      },
      { message: "Leave WhatsApp blank or enter 8-15 digits including country code." }
    ),
  contactPhone: z.string().trim().max(30).default(""),
  contactEmail: z
    .string()
    .trim()
    .max(150)
    .refine((val) => val === "" || z.string().email().safeParse(val).success, {
      message: "Enter a valid contact email or leave blank.",
    }),
  addressLine: z.string().trim().min(4).max(300),
  mapLinkUrl: z
    .string()
    .trim()
    .refine(isValidHttpOrLocalUrl, { message: "Enter a valid map URL." }),
  checkInNote: z.string().trim().min(2).max(300),
  bookingDisclaimer: z.string().trim().min(5).max(500),
  facilities: z.array(facilityItemSchema).min(1).max(12),
  packages: z.array(packageItemSchema).min(1).max(8),
  beveragesNote: z.string().trim().min(5).max(500),
});

export const galleryImageSchema = z.object({
  title: z.string().trim().min(2).max(120),
  caption: z.string().trim().max(300).default(""),
  category: z.enum(GALLERY_CATEGORIES),
  imageUrl: z
    .string()
    .trim()
    .refine(isValidHttpOrLocalUrl, { message: "Provide a valid http(s) or local image URL." }),
  isStockPlaceholder: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isVisible: z.boolean().default(true),
});

export const coastGuideSchema = z.object({
  destination: z.preprocess(
    (val) =>
      typeof val === "string" ? (tryNormalizeCoastDestination(val) ?? val.trim()) : val,
    z.enum(COAST_DESTINATIONS)
  ),
  spotName: z.string().trim().min(2).max(140),
  shortDescription: z.string().trim().min(5).max(600),
  visitorNotes: z.string().trim().min(5).max(600),
  mapUrl: z
    .string()
    .trim()
    .refine(isValidHttpOrLocalUrl, { message: "Provide a valid Google Maps URL." }),
  imageUrl: z
    .string()
    .trim()
    .refine(isValidHttpOrLocalUrl, { message: "Provide a valid image URL." }),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isVisible: z.boolean().default(true),
});

export const availabilityBlockSchema = z
  .object({
    startDate: z.string().regex(ISO_DATE_RE, "Enter valid start date (YYYY-MM-DD)."),
    endDate: z.string().regex(ISO_DATE_RE, "Enter valid end date (YYYY-MM-DD)."),
    status: z.enum(AVAILABILITY_STATUSES),
    note: z.string().trim().max(300).default(""),
  })
  .superRefine((data, ctx) => {
    if (data.endDate < data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "End date must be on or after start date.",
      });
    }
  });

/**
 * Checks whether a stay [checkIn, checkOut) overlaps a manual block [blockStart, blockEnd].
 * If blockEnd === blockStart, treat the block as covering that single night [blockStart, blockStart+1).
 */
export function staysOverlapBlock(
  checkIn: string,
  checkOut: string,
  blockStart: string,
  blockEnd: string
): boolean {
  const effectiveEnd = blockEnd > blockStart ? blockEnd : nextIsoDay(blockStart);
  return checkIn < effectiveEnd && checkOut > blockStart;
}

function nextIsoDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const colorValueSchema = z.string().trim().min(2).max(50);

export const themeColorsSchema = z.object({
  primary: colorValueSchema,
  secondary: colorValueSchema,
  accent: colorValueSchema,
  accentHover: colorValueSchema.optional(),
  background: colorValueSchema,
  surface: colorValueSchema,
  surfaceElevated: colorValueSchema.optional(),
  text: colorValueSchema,
  mutedText: colorValueSchema,
  buttonBg: colorValueSchema.optional(),
  buttonText: colorValueSchema.default("#FFFFFF"),
  buttonHoverBg: colorValueSchema.optional(),
  borderColor: colorValueSchema,
});

export const themeTypographySchema = z.object({
  headingFont: z.enum(["cormorant", "playfair", "serif", "sans"]).default("cormorant"),
  headingLetterSpacing: z.enum(["normal", "tight", "wide"]).default("normal"),
});

export const themeButtonStyleSchema = z.object({
  buttonRadius: z.enum(["4px", "8px", "12px", "9999px"]).default("4px"),
  buttonStyle: z.enum(["solid", "elevated", "outlined"]).default("solid"),
});

export const themeDecorationsSchema = z.object({
  enabled: z.boolean().default(false),
  type: z
    .enum([
      "none",
      "diwali-diyas",
      "christmas-pine",
      "newyear-sparkles",
      "holi-colours",
      "summer-waves",
      "monsoon-raindrops",
      "winter-warmth",
    ])
    .default("none"),
  subtleBanner: z.boolean().default(false),
  festiveGreeting: z.string().trim().max(160).optional(),
  snowfallEnabled: z.boolean().optional().default(true),
  snowfallIntensity: z.enum(["light", "medium", "heavy"]).optional().default("medium"),
  stickersEnabled: z.boolean().optional().default(true),
  stickerIntensity: z.enum(["minimal", "normal"]).optional().default("normal"),
});

export const themeItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(4).max(500),
  category: z.enum(["preset", "festival", "season", "custom"]).default("custom"),
  colors: themeColorsSchema,
  typography: themeTypographySchema.default({
    headingFont: "cormorant",
    headingLetterSpacing: "normal",
  }),
  buttonStyle: themeButtonStyleSchema.default({
    buttonRadius: "4px",
    buttonStyle: "solid",
  }),
  decorations: themeDecorationsSchema.default({
    enabled: false,
    type: "none",
    subtleBanner: false,
    snowfallEnabled: true,
    snowfallIntensity: "medium",
    stickersEnabled: true,
    stickerIntensity: "normal",
  }),
  isCustom: z.boolean().default(true),
});

export const themeSettingsUpdateSchema = z.object({
  activeThemeId: z.string().trim().min(1).max(60),
  manualOverride: z.boolean().default(true),
  scheduledThemeId: z.string().trim().max(60).nullable().optional(),
  scheduleStartDate: z.string().trim().max(60).nullable().optional(),
  scheduleEndDate: z.string().trim().max(60).nullable().optional(),
  returnToThemeId: z.string().trim().min(1).max(60).default("default"),
});

export const pricingSettingsUpdateSchema = z.object({
  oneAdultRoomOnly: z.coerce.number().int().min(100).max(100000),
  oneAdultWithFood: z.coerce.number().int().min(100).max(100000),
  twoAdultsRoomOnly: z.coerce.number().int().min(100).max(100000),
  twoAdultsWithFood: z.coerce.number().int().min(100).max(100000),
  child5To10RoomOnly: z.coerce.number().int().min(0).max(50000),
  child5To10WithFood: z.coerce.number().int().min(0).max(50000),
  childUnder5RoomOnly: z.coerce.number().int().min(0).max(50000),
  childUnder5DefaultFood: z.coerce.number().int().min(0).max(50000),
  maxAdults: z.coerce.number().int().min(1).max(4).default(2),
  maxTotalGuests: z.coerce.number().int().min(1).max(8).default(4),
  defaultTestimonialDiscountPercent: z.coerce.number().int().min(1).max(50).default(10),
  foodPolicyNote: z.string().trim().min(5).max(500),
  under5PolicyNote: z.string().trim().min(5).max(700),
});

export const testimonialCreateSchema = z
  .object({
    guestName: z
      .string()
      .trim()
      .min(2, "Please enter your name (at least 2 characters).")
      .max(60, "Name cannot exceed 60 characters."),
    guestPhone: z
      .string()
      .trim()
      .refine(
        (val) => {
          const digits = val.replace(/[^\d]/g, "");
          return digits.length >= 7 && digits.length <= 15;
        },
        { message: "Enter a valid phone/WhatsApp number (7–15 digits) so we can send your coupon." }
      ),
    guestEmail: z
      .string()
      .trim()
      .max(150)
      .optional()
      .default("")
      .refine((val) => val === "" || z.string().email().safeParse(val).success, {
        message: "Please enter a valid email address or leave blank.",
      }),
    stayContext: z.string().trim().max(100).optional().default("Coastal Beachfront Stay"),
    rating: z.coerce.number().int().min(1).max(5).default(5),
    shortText: z
      .string()
      .trim()
      .min(10, "Please share a short testimonial (at least 10 characters).")
      .max(500, "Short testimonial must be under 500 characters."),
    imageUrl: z.string().trim().max(600).optional().default(""),
    imagePublicId: z.string().trim().max(300).optional().default(""),
    videoUrl: z.string().trim().max(600).optional().default(""),
    videoPublicId: z.string().trim().max(300).optional().default(""),
    hp: z.string().optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (!data.imageUrl && !data.videoUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["imageUrl"],
        message: "Please upload at least one photo or short video with your testimonial.",
      });
    }
  });

export const adminCouponCreateSchema = z
  .object({
    code: z
      .string()
      .trim()
      .max(32)
      .optional()
      .default("")
      .refine(
        (val) => val === "" || /^[a-zA-Z0-9_-]{4,32}$/.test(val.trim()),
        { message: "Coupon code must be 4–32 letters, numbers, dashes, or underscores." }
      ),
    discountType: z.enum(["percent", "flat"]).default("percent"),
    discountValue: z.coerce.number().int().min(1, "Discount must be at least 1."),
    maxUses: z.coerce.number().int().min(1, "Max uses must be at least 1.").max(10000).default(1),
    isActive: z.boolean().default(true),
    expiresAt: z.string().trim().nullable().optional(),
    assignedGuestName: z.string().trim().max(100).optional().default(""),
    assignedGuestPhone: z.string().trim().max(30).optional().default(""),
    notes: z.string().trim().max(500).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.discountType === "percent" && data.discountValue > 90) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "Percentage discount cannot exceed 90%.",
      });
    }
  });

export const adminCouponUpdateSchema = z
  .object({
    code: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_-]{4,32}$/, "Coupon code must be 4–32 alphanumeric characters.")
      .optional(),
    discountType: z.enum(["percent", "flat"]).optional(),
    discountValue: z.coerce.number().int().min(1).optional(),
    maxUses: z.coerce.number().int().min(1).max(10000).optional(),
    isActive: z.boolean().optional(),
    expiresAt: z.string().trim().nullable().optional(),
    assignedGuestName: z.string().trim().max(100).optional(),
    assignedGuestPhone: z.string().trim().max(30).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.discountType === "percent" && data.discountValue && data.discountValue > 90) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "Percentage discount cannot exceed 90%.",
      });
    }
  });

export const bookingCheckoutSchema = z
  .object({
    guestName: z
      .string()
      .trim()
      .min(2, "Please enter your full name (at least 2 characters).")
      .max(100),
    guestPhone: z
      .string()
      .trim()
      .refine(
        (val) => {
          const digits = val.replace(/[^\d]/g, "");
          return digits.length >= 7 && digits.length <= 15;
        },
        { message: "Please enter a valid 7–15 digit phone number." }
      ),
    guestEmail: z
      .string()
      .trim()
      .max(150)
      .optional()
      .default("")
      .refine((val) => val === "" || z.string().email().safeParse(val).success, {
        message: "Please enter a valid email address or leave blank.",
      }),
    checkIn: z.string().regex(ISO_DATE_RE, "Select a valid check-in date."),
    checkOut: z.string().regex(ISO_DATE_RE, "Select a valid check-out date."),
    adults: z.coerce.number().int().min(1).max(4).default(2),
    children5To10: z.coerce.number().int().min(0).max(3).default(0),
    childrenUnder5: z.coerce.number().int().min(0).max(3).default(0),
    includeUnder5Food: z.boolean().default(true),
    packageType: z.enum(PACKAGE_OPTIONS, {
      message: "Please select a valid stay package.",
    }),
    couponCode: z.string().trim().max(32).optional().default(""),
    specialRequests: z.string().trim().max(1000).optional().default(""),
  })
  .superRefine((data, ctx) => {
    const today = getTodayIsoDate();
    if (data.checkIn < today) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["checkIn"],
        message: "Check-in date cannot be in the past.",
      });
    }
    if (data.checkOut <= data.checkIn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["checkOut"],
        message: "Check-out date must be after check-in date.",
      });
    }
  });

