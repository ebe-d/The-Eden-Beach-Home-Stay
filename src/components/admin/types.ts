import type {
  AdminBookingItem,
  AdminCouponItem,
  AdminTestimonialItem,
  PublicAboutContent,
  PublicAvailabilityBlock,
  PublicCoastGuideSpot,
  PublicGalleryImage,
  PublicGuestReview,
  PublicHomepageContent,
  PublicMediaItem,
  PublicPricingSettings,
  PublicRoomItem,
  PublicSeoSettings,
  PublicSiteSettings,
  PublicThemeItem,
  PublicThemeSettings,
} from "@/db/defaults";

export type AdminEnquiryRow = {
  id: number;
  guestName: string;
  phone: string;
  email: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  packageType: string;
  addonBeds: number;
  specialRequests: string;
  status: string;
  internalNotes: string;
  source: string;
  createdAt: string;
  updatedAt: string;
};

export type AdminInitialData = {
  username: string;
  enquiries: AdminEnquiryRow[];
  settings: PublicSiteSettings;
  gallery: PublicGalleryImage[];
  coastGuides: PublicCoastGuideSpot[];
  availability: PublicAvailabilityBlock[];
  homepage: PublicHomepageContent;
  rooms: PublicRoomItem[];
  media: PublicMediaItem[];
  about: PublicAboutContent;
  seo: PublicSeoSettings;
  themes: PublicThemeItem[];
  themeSettings: PublicThemeSettings;
  reviews?: PublicGuestReview[];
  testimonials?: AdminTestimonialItem[];
  coupons?: AdminCouponItem[];
  bookings?: AdminBookingItem[];
  pricing?: PublicPricingSettings;
  razorpayReady?: boolean;
  cloudinaryReady?: boolean;
};

