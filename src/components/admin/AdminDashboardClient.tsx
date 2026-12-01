"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  BedDouble,
  BookOpen,
  CalendarOff,
  Compass,
  CreditCard,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  MessageSquare,
  Palette,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Video,
} from "lucide-react";
import { DEFAULT_PRICING_SETTINGS } from "@/db/defaults";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AdminAboutTab } from "./AdminAboutTab";
import { AdminAccountTab } from "./AdminAccountTab";
import { AdminAvailabilityTab } from "./AdminAvailabilityTab";
import { AdminBookingsTab } from "./AdminBookingsTab";
import { AdminCoastGuideTab } from "./AdminCoastGuideTab";
import { AdminContactTab } from "./AdminContactTab";
import { AdminEnquiriesTab } from "./AdminEnquiriesTab";
import { AdminFacilitiesTab } from "./AdminFacilitiesTab";
import { AdminGalleryTab } from "./AdminGalleryTab";
import { AdminHomepageTab } from "./AdminHomepageTab";
import { AdminMediaTab } from "./AdminMediaTab";
import { AdminOverviewTab } from "./AdminOverviewTab";
import { AdminReviewsTab } from "./AdminReviewsTab";
import { AdminRoomsTab } from "./AdminRoomsTab";
import { AdminSeoTab } from "./AdminSeoTab";
import { AdminSettingsTab } from "./AdminSettingsTab";
import { AdminTestimonialsTab } from "./AdminTestimonialsTab";
import { AdminThemesTab } from "./AdminThemesTab";
import type { AdminInitialData } from "./types";

export type AdminTab =
  | "overview"
  | "homepage"
  | "rooms"
  | "media"
  | "coast"
  | "about"
  | "facilities"
  | "contact"
  | "settings"
  | "seo"
  | "themes"
  | "enquiries"
  | "bookings"
  | "availability"
  | "gallery"
  | "testimonials"
  | "reviews"
  | "account";

export type AdminSection =
  | "overview"
  | "website"
  | "reservations"
  | "testimonials_hub"
  | "account";

const TAB_TO_SECTION: Record<AdminTab, AdminSection> = {
  overview: "overview",
  homepage: "website",
  rooms: "website",
  gallery: "website",
  media: "website",
  about: "website",
  coast: "website",
  facilities: "website",
  contact: "website",
  settings: "website",
  themes: "website",
  seo: "website",
  bookings: "reservations",
  enquiries: "reservations",
  availability: "reservations",
  testimonials: "testimonials_hub",
  reviews: "testimonials_hub",
  account: "account",
};

const DEFAULT_TAB_FOR_SECTION: Record<AdminSection, AdminTab> = {
  overview: "overview",
  website: "homepage",
  reservations: "bookings",
  testimonials_hub: "testimonials",
  account: "account",
};

export function AdminDashboardClient({
  initialData,
}: {
  initialData: AdminInitialData;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const activeSection: AdminSection = TAB_TO_SECTION[activeTab];
  const [currentUsername, setCurrentUsername] = useState(initialData.username);
  const [reviews, setReviews] = useState(initialData.reviews || []);
  const [testimonials, setTestimonials] = useState(initialData.testimonials || []);
  const [coupons, setCoupons] = useState(initialData.coupons || []);
  const [bookings, setBookings] = useState(initialData.bookings || []);
  const [pricing, setPricing] = useState(initialData.pricing || DEFAULT_PRICING_SETTINGS);
  const [enquiries, setEnquiries] = useState(initialData.enquiries);
  const [settings, setSettings] = useState(initialData.settings);
  const [gallery, setGallery] = useState(initialData.gallery);
  const [coastGuides, setCoastGuides] = useState(initialData.coastGuides);
  const [availability, setAvailability] = useState(initialData.availability);
  const [homepage, setHomepage] = useState(initialData.homepage);
  const [rooms, setRooms] = useState(initialData.rooms);
  const [media, setMedia] = useState(initialData.media);
  const [about, setAbout] = useState(initialData.about);
  const [seo] = useState(initialData.seo);
  const [themes] = useState(initialData.themes || []);
  const [themeSettings] = useState(initialData.themeSettings);

  const [feedback, setFeedback] = useState<{
    msg: string;
    isError?: boolean;
  } | null>(null);
  const [publishing, setPublishing] = useState(false);

  function notify(msg: string, isError = false) {
    setFeedback({ msg, isError });
    if (!isError && !msg.toLowerCase().includes("preview")) {
      router.refresh();
    }
  }

  function handleMediaUploaded(uploadedItems: typeof media) {
    if (!uploadedItems || uploadedItems.length === 0) return;
    setMedia((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      return [...uploadedItems.filter((u) => !seen.has(u.id)), ...prev];
    });
  }

  function selectSection(section: AdminSection) {
    if (section !== activeSection) {
      setActiveTab(DEFAULT_TAB_FOR_SECTION[section]);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  async function handlePublishAll() {
    setPublishing(true);
    try {
      const res = await fetch("/api/admin/publish", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Failed to publish changes.", true);
        return;
      }
      setHomepage((prev) => ({ ...prev, isPublished: true }));
      router.refresh();
      notify("All public pages refreshed with your latest edits and photos!");
    } catch {
      notify("Network error while publishing.", true);
    } finally {
      setPublishing(false);
    }
  }

  const newEnquiriesCount = enquiries.filter((e) => e.status === "New").length;
  const paidBookingsCount = bookings.filter((b) => b.paymentStatus === "paid").length;
  const pendingTestimonialsCount = testimonials.filter((t) => t.status === "pending").length;
  const pendingReviewsCount = reviews.filter((r) => r.status === "pending").length;

  const primarySections: Array<{
    id: AdminSection;
    label: string;
    subtitle: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    badgeColor?: string;
  }> = [
    {
      id: "overview",
      label: "Overview",
      subtitle: "Summary & Shortcuts",
      icon: LayoutDashboard,
    },
    {
      id: "website",
      label: "Website & Images",
      subtitle: "Text, Photos, Themes & SEO",
      icon: Globe,
    },
    {
      id: "reservations",
      label: "Payments & Booking Queries",
      subtitle: "Razorpay, Enquiries & Dates",
      icon: CreditCard,
      badge: newEnquiriesCount > 0 ? newEnquiriesCount : paidBookingsCount,
      badgeColor:
        newEnquiriesCount > 0
          ? "bg-emerald-500 text-white font-bold"
          : undefined,
    },
    {
      id: "testimonials_hub",
      label: "Testimonials & Coupons",
      subtitle: "Verify Stories & 10% Codes",
      icon: Video,
      badge:
        pendingTestimonialsCount + pendingReviewsCount > 0
          ? pendingTestimonialsCount + pendingReviewsCount
          : testimonials.length,
      badgeColor:
        pendingTestimonialsCount > 0
          ? "bg-amber-500 text-white font-bold"
          : undefined,
    },
    {
      id: "account",
      label: "Account & Security",
      subtitle: "Owner Credentials",
      icon: ShieldCheck,
    },
  ];

  const websiteSubTabs: Array<{
    id: AdminTab;
    label: string;
    icon: typeof Globe;
    badge?: number;
    badgeColor?: string;
  }> = [
    { id: "homepage", label: "Homepage", icon: Globe },
    { id: "rooms", label: "Rooms & Stay", icon: BedDouble, badge: rooms.length },
    { id: "gallery", label: "Public Gallery", icon: ImageIcon, badge: gallery.length },
    { id: "media", label: "Photo Library", icon: Sparkles, badge: media.length },
    { id: "about", label: "About Us", icon: BookOpen },
    { id: "coast", label: "Explore Coast", icon: Compass, badge: coastGuides.length },
    { id: "facilities", label: "Facilities", icon: Sparkles, badge: settings.facilities.length },
    { id: "contact", label: "Contact & Map", icon: MapPin },
    { id: "settings", label: "Packages & Policy", icon: Settings },
    { id: "themes", label: "Themes & Look", icon: Palette, badge: themes.length },
    { id: "seo", label: "Code & SEO Meta", icon: Search },
  ];

  const reservationSubTabs: Array<{
    id: AdminTab;
    label: string;
    icon: typeof CreditCard;
    badge?: number;
    badgeColor?: string;
  }> = [
    {
      id: "bookings",
      label: "Payments Received & Pricing",
      icon: CreditCard,
      badge: paidBookingsCount || bookings.length,
    },
    {
      id: "enquiries",
      label: "Booking Queries",
      icon: Inbox,
      badge: newEnquiriesCount > 0 ? newEnquiriesCount : enquiries.length,
      badgeColor: newEnquiriesCount > 0 ? "bg-emerald-500 text-white font-bold" : undefined,
    },
    {
      id: "availability",
      label: "Availability Calendar",
      icon: CalendarOff,
      badge: availability.length,
    },
  ];

  const testimonialSubTabs: Array<{
    id: AdminTab;
    label: string;
    icon: typeof Video;
    badge?: number;
    badgeColor?: string;
  }> = [
    {
      id: "testimonials",
      label: "Testimonials & 10% Coupons",
      icon: Video,
      badge: pendingTestimonialsCount > 0 ? pendingTestimonialsCount : testimonials.length,
      badgeColor: pendingTestimonialsCount > 0 ? "bg-amber-500 text-white font-bold" : undefined,
    },
    {
      id: "reviews",
      label: "Guest Text Reviews",
      icon: MessageSquare,
      badge: pendingReviewsCount > 0 ? pendingReviewsCount : reviews.length,
      badgeColor: pendingReviewsCount > 0 ? "bg-amber-500 text-white font-bold" : undefined,
    },
  ];

  const activeSubTabs =
    activeSection === "website"
      ? websiteSubTabs
      : activeSection === "reservations"
      ? reservationSubTabs
      : activeSection === "testimonials_hub"
      ? testimonialSubTabs
      : [];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Header Bar */}
      <header className="rounded-[28px] bg-[#070D18] text-white p-4 sm:p-5 border border-[#C5A059]/30 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-2xl border border-[#C5A059]/40 shadow-md bg-[#070D18]">
            <Image
              src="/brand/eden-emblem.png"
              alt="The Eden"
              width={40}
              height={40}
              className="h-full w-full object-contain p-0.5"
              priority
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-serif text-lg sm:text-xl font-bold tracking-tight text-white">
                The Eden Beach Home Stay
              </h1>
              <span className="rounded-full bg-[#C5A059]/20 border border-[#C5A059]/35 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#DFBA73]">
                CMS
              </span>
            </div>
            <p className="text-xs text-[#F5F2EB]/70">
              Signed in as <strong className="text-white">{currentUsername}</strong> • Property Owner
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ThemeToggle />
          <button
            type="button"
            onClick={handlePublishAll}
            disabled={publishing}
            className="canva-btn-camel flex items-center gap-1.5 text-xs py-2 px-4 shadow-md cursor-pointer"
            title="Flush cache so latest edits immediately appear to public visitors"
          >
            {publishing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>Publish Live</span>
          </button>
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="canva-btn-outline-white flex items-center gap-1.5 text-xs py-2 px-3.5 cursor-pointer"
          >
            <span>View Public Site</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-semibold text-white transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Feedback Toast Banner */}
      {feedback && (
        <div
          role="status"
          className={`mt-4 flex items-center justify-between rounded-2xl px-5 py-3.5 text-xs font-semibold shadow-md ${
            feedback.isError
              ? "border border-rose-300 bg-rose-50 text-rose-900"
              : "border border-[#C5A059]/40 bg-[#070D18] text-[#DFBA73]"
          }`}
        >
          <span>{feedback.msg}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="cursor-pointer underline font-bold ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Simplified 5-Section Admin Navigation */}
      <nav aria-label="Primary Admin Sections" className="mt-6 space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {primarySections.map((section) => {
            const Icon = section.icon;
            const active = activeSection === section.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => selectSection(section.id)}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition ${
                  active
                    ? "bg-[#C5A059] text-[#070D18] shadow-lg ring-2 ring-[#C5A059]/40"
                    : "glass-card border border-eden-line/60 text-eden-ink hover:border-[#C5A059]/50"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      active
                        ? "bg-[#070D18] text-[#DFBA73]"
                        : "bg-eden-inset text-[#C5A059]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold leading-tight">
                      {section.label}
                    </div>
                    <div
                      className={`truncate text-[10px] mt-0.5 ${
                        active ? "text-[#070D18]/80 font-medium" : "text-eden-muted"
                      }`}
                    >
                      {section.subtitle}
                    </div>
                  </div>
                </div>
                {typeof section.badge === "number" && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      section.badgeColor
                        ? section.badgeColor
                        : active
                        ? "bg-[#070D18]/15 text-[#070D18]"
                        : "bg-eden-inset text-eden-muted"
                    }`}
                  >
                    {section.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Contextual Inner Sub-Navigation Bar */}
        {activeSubTabs.length > 0 && (
          <div
            role="tablist"
            aria-label="Section Pages"
            className="flex flex-nowrap sm:flex-wrap gap-1.5 rounded-2xl border border-eden-line/50 bg-eden-inset/70 p-2 overflow-x-auto scroll-smooth"
          >
            {activeSubTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
                    active
                      ? "bg-[#070D18] text-[#DFBA73] shadow-sm font-bold border border-[#C5A059]/40"
                      : "text-eden-muted hover:text-eden-ink hover:bg-eden-surface/70"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {typeof tab.badge === "number" && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                        tab.badgeColor
                          ? tab.badgeColor
                          : active
                          ? "bg-[#C5A059]/25 text-[#DFBA73]"
                          : "bg-black/10 text-eden-muted"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </nav>

      {/* Active Tab Panel */}
      <main className="mt-6">
        {activeTab === "overview" && (
          <AdminOverviewTab
            enquiries={enquiries}
            rooms={rooms}
            media={media}
            coastGuides={coastGuides}
            onNavigateTab={(tab) => setActiveTab(tab as AdminTab)}
            onFeedback={notify}
          />
        )}
        {activeTab === "homepage" && (
          <AdminHomepageTab
            initialContent={homepage}
            initialSettings={settings}
            mediaItems={media}
            onMediaUploaded={handleMediaUploaded}
            onContentSaved={setHomepage}
            onSettingsSaved={setSettings}
            onPublishLive={handlePublishAll}
            publishing={publishing}
            onFeedback={notify}
          />
        )}
        {activeTab === "rooms" && (
          <AdminRoomsTab
            initialRooms={rooms}
            mediaItems={media}
            onMediaUploaded={handleMediaUploaded}
            onRoomsChange={setRooms}
            onFeedback={notify}
          />
        )}
        {activeTab === "media" && (
          <AdminMediaTab
            initialItems={media}
            onItemsChange={setMedia}
            onFeedback={notify}
          />
        )}
        {activeTab === "coast" && (
          <AdminCoastGuideTab
            guides={coastGuides}
            mediaItems={media}
            onMediaUploaded={handleMediaUploaded}
            onChange={setCoastGuides}
            onFeedback={notify}
          />
        )}
        {activeTab === "about" && (
          <AdminAboutTab
            initialAbout={about}
            mediaItems={media}
            onMediaUploaded={handleMediaUploaded}
            onAboutSaved={setAbout}
            onFeedback={notify}
          />
        )}
        {activeTab === "facilities" && (
          <AdminFacilitiesTab
            settings={settings}
            onChangeSettings={setSettings}
            onFeedback={notify}
          />
        )}
        {activeTab === "contact" && (
          <AdminContactTab
            settings={settings}
            onChangeSettings={setSettings}
            onFeedback={notify}
          />
        )}
        {activeTab === "settings" && (
          <AdminSettingsTab
            settings={settings}
            onChange={setSettings}
            onFeedback={notify}
          />
        )}
        {activeTab === "seo" && (
          <AdminSeoTab
            initialSeo={seo}
            mediaItems={media}
            onFeedback={notify}
          />
        )}
        {activeTab === "themes" && (
          <AdminThemesTab
            themes={themes}
            themeSettings={themeSettings}
            onFeedback={notify}
          />
        )}
        {activeTab === "enquiries" && (
          <AdminEnquiriesTab
            enquiries={enquiries}
            onChange={setEnquiries}
            onFeedback={notify}
          />
        )}
        {activeTab === "availability" && (
          <AdminAvailabilityTab
            blocks={availability}
            onChange={setAvailability}
            onFeedback={notify}
          />
        )}
        {activeTab === "gallery" && (
          <AdminGalleryTab
            images={gallery}
            mediaItems={media}
            onMediaUploaded={handleMediaUploaded}
            onChange={setGallery}
            onFeedback={notify}
          />
        )}
        {activeTab === "testimonials" && (
          <AdminTestimonialsTab
            testimonials={testimonials}
            coupons={coupons}
            cloudinaryReady={Boolean(initialData.cloudinaryReady)}
            onChangeTestimonials={setTestimonials}
            onChangeCoupons={setCoupons}
            onFeedback={notify}
          />
        )}
        {activeTab === "bookings" && (
          <AdminBookingsTab
            bookings={bookings}
            pricing={pricing}
            razorpayReady={Boolean(initialData.razorpayReady)}
            onChangeBookings={setBookings}
            onChangePricing={setPricing}
            onFeedback={notify}
          />
        )}
        {activeTab === "reviews" && (
          <AdminReviewsTab
            reviews={reviews}
            onChange={setReviews}
            onFeedback={notify}
          />
        )}
        {activeTab === "account" && (
          <AdminAccountTab
            currentUsername={currentUsername}
            onUsernameChanged={(newU) => {
              setCurrentUsername(newU);
              notify(`Username updated to ${newU}`);
            }}
            onFeedback={notify}
          />
        )}
      </main>
    </div>
  );
}
