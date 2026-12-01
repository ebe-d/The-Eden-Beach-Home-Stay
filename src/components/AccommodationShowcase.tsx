"use client";

import Link from "next/link";
import { ArrowRight, Bath, BedDouble, Check, Snowflake, Users, Wifi } from "lucide-react";
import {
  DEFAULT_ACCOMMODATION_SECTION,
  DEFAULT_PACKAGES,
  type PublicGalleryImage,
  type PublicHomepageContent,
  type PublicRoomItem,
  type PublicSiteSettings,
} from "@/db/defaults";
import { CoastalImage } from "./CoastalImage";
import { BookYourStayButton } from "./WhatsappButton";

export function AccommodationShowcase({
  settings,
  homepage,
  gallery,
  rooms,
}: {
  settings?: PublicSiteSettings;
  homepage?: PublicHomepageContent;
  gallery: PublicGalleryImage[];
  rooms?: PublicRoomItem[];
}) {
  const primaryRoom = rooms && rooms.length > 0 ? rooms[0] : null;

  const bedroomPhoto =
    primaryRoom?.galleryImages?.[0] ||
    primaryRoom?.imageUrl ||
    gallery.find((g) => g.category === "Beds" || g.category === "Bedroom")?.imageUrl ||
    "https://images.unsplash.com/photo-1779870458288-95fd59cd2c5b?auto=format&fit=crop&w=1400&q=80";

  const roomWidePhoto =
    primaryRoom?.imageUrl ||
    gallery.find((g) => g.id === 3)?.imageUrl ||
    "https://images.unsplash.com/photo-1770414173168-f6c666501225?auto=format&fit=crop&w=1600&q=80";

  const roomName = primaryRoom?.name || "The Eden Beachfront Sanctuary Room";
  const roomDesc =
    primaryRoom?.fullDescription ||
    primaryRoom?.shortDescription ||
    "Our property is reserved entirely for your party inside one private room by the sea. The room includes one main bed. Optional extra sleeping arrangements are available on request, accommodating up to 4 guests in total. Enjoy climate-controlled AC, complimentary Wi-Fi, and a clean attached private bathroom.";

  const bedInfo = primaryRoom?.bedInfo || "1 Main Bed + Optional Extra Sleeping Arrangements";
  const maxGuests = primaryRoom?.capacityGuests || 4;
  const pricingNote = primaryRoom?.pricingNote || "Price on Enquiry Only";

  const diningPhoto =
    primaryRoom?.galleryImages?.[1] ||
    gallery.find((g) => g.category === "Property" || g.category === "Bedroom")?.imageUrl ||
    "https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1400&q=80";

  const sectionConfig = homepage?.accommodationSection?.heading
    ? { ...DEFAULT_ACCOMMODATION_SECTION, ...homepage.accommodationSection }
    : DEFAULT_ACCOMMODATION_SECTION;

  const rawPackages =
    settings?.packages && settings.packages.length > 0
      ? settings.packages
      : DEFAULT_PACKAGES;

  const visiblePackages = rawPackages
    .map((pkg, idx) => ({ pkg, idx }))
    .filter(({ pkg }) => pkg.isVisible !== false)
    .sort((a, b) => (a.pkg.sortOrder ?? a.idx + 1) - (b.pkg.sortOrder ?? b.idx + 1))
    .map(({ pkg }) => pkg);

  return (
    <div className="space-y-8">
      {/* Featured Master Highlight (Inspired by Luxury Oceanfront Sanctuary) */}
      <div className="group relative overflow-hidden rounded-[32px] border border-[#C5A059]/30 shadow-2xl">
        <div className="relative min-h-[440px] sm:min-h-[500px] lg:min-h-[540px] w-full">
          <CoastalImage
            src={roomWidePhoto}
            alt="The Eden private beachfront room interior"
            fill
            sizes="100vw"
            className="object-cover object-center transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070D18]/95 via-[#070D18]/60 to-black/30" />

          <div className="relative z-10 flex min-h-[440px] sm:min-h-[500px] lg:min-h-[540px] flex-col justify-between p-6 sm:p-10 lg:p-14 text-white">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.2em] text-[#F5F2EB] backdrop-blur-md border border-white/20">
                Exclusive Single Booking
              </span>
              <span className="text-xs uppercase tracking-widest text-[#C5A059] font-semibold">
                {pricingNote}
              </span>
            </div>

            <div className="max-w-2xl py-6">
              <h3 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-medium tracking-tight text-white leading-[1.12]">
                {roomName}
              </h3>
              <p className="mt-3 text-xs sm:text-sm leading-relaxed text-[#F5F2EB]/90">
                {roomDesc}
              </p>

              {/* Inclusions Pill Bar */}
              <div className="mt-6 flex flex-wrap gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold text-white/95">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/40 px-2.5 sm:px-3 py-1 sm:py-1.5 backdrop-blur-md border border-white/15">
                  <Users className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#C5A059]" />
                  Max {maxGuests} Guests
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/40 px-2.5 sm:px-3 py-1 sm:py-1.5 backdrop-blur-md border border-white/15">
                  <BedDouble className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#C5A059]" />
                  {bedInfo}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/40 px-2.5 sm:px-3 py-1 sm:py-1.5 backdrop-blur-md border border-white/15">
                  <Snowflake className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#C5A059]" />
                  Air Conditioned
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/40 px-2.5 sm:px-3 py-1 sm:py-1.5 backdrop-blur-md border border-white/15">
                  <Wifi className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#C5A059]" />
                  Free Wi-Fi
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/40 px-2.5 sm:px-3 py-1 sm:py-1.5 backdrop-blur-md border border-white/15">
                  <Bath className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#C5A059]" />
                  Private Bathroom
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <BookYourStayButton
                label="Book Your Stay"
                variant="camel"
                showArrow
                className="w-full sm:w-auto"
              />
              <Link
                href="/stay"
                className="canva-btn-outline-white w-full sm:w-auto text-center"
              >
                More Details
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 2-Column Package Cards */}
      <div className="rounded-[32px] bg-[#070D18] p-6 sm:p-10 border border-[#C5A059]/30 text-white shadow-2xl">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#C5A059] block mb-1">
              {sectionConfig.eyebrow}
            </span>
            <h3 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-medium tracking-tight text-white">
              {sectionConfig.heading}
            </h3>
          </div>
          {sectionConfig.buttonText && (
            <Link
              href={sectionConfig.buttonHref || "/packages"}
              className="text-xs uppercase tracking-widest text-[#C5A059] hover:text-[#DFBA73] transition-colors flex items-center gap-1.5 font-bold"
            >
              <span>{sectionConfig.buttonText}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {visiblePackages.map((pkg) => {
            const cardImageSrc =
              pkg.imageUrl?.trim() ||
              (pkg.slug === "breakfast-one-meal"
                ? diningPhoto
                : pkg.slug === "room-only"
                ? bedroomPhoto
                : roomWidePhoto);

            const capacityText = pkg.guestCapacityText?.trim() || "Up to 4 guests";
            const bedText =
              pkg.bedInfoText?.trim() ||
              "1 Main Bed + Optional Extra Sleeping Arrangements";
            const extraSupporting =
              pkg.supportingText !== undefined
                ? pkg.supportingText.trim()
                : pkg.slug === "breakfast-one-meal"
                ? "Breakfast + choice of Lunch or Dinner"
                : "";

            const headerMetaLine = [capacityText, bedText, extraSupporting]
              .filter((part, i, arr) => Boolean(part) && arr.indexOf(part) === i)
              .join(" | ");

            const detailsHref =
              pkg.detailsHref?.trim() ||
              (pkg.slug === "breakfast-one-meal" ? "/packages" : "/stay");
            const detailsLabel = pkg.detailsLabel?.trim() || "More Details";
            const ctaLabel = pkg.ctaLabel?.trim() || "Book Now";

            return (
              <article
                key={pkg.id}
                className="overflow-hidden rounded-[24px] border border-white/10 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl"
              >
                {/* Top Half: Landscape Photograph */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-black/40">
                  <CoastalImage
                    src={cardImageSrc}
                    alt={`${pkg.title} at The Eden Beach Home Stay`}
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover transition-transform duration-700 hover:scale-108"
                  />
                  {pkg.badge && (
                    <span className="absolute top-3.5 left-3.5 rounded-full bg-black/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white backdrop-blur-md">
                      {pkg.badge}
                    </span>
                  )}
                </div>

                {/* Bottom Half: Solid Luxury Navy Block */}
                <div className="bg-[#0E1829] border-t border-[#C5A059]/20 p-5 sm:p-8 flex flex-1 flex-col justify-between text-white">
                  <div>
                    <p className="text-xs uppercase tracking-widest text-[#F5F2EB]/80 font-medium">
                      {headerMetaLine}
                    </p>
                    <h4 className="font-serif text-2xl sm:text-3xl font-medium text-white mt-1.5">
                      {pkg.title}
                    </h4>
                    <p className="mt-2.5 text-xs sm:text-sm text-[#F5F2EB]/85 leading-relaxed">
                      {pkg.description}
                    </p>

                    {pkg.inclusions && pkg.inclusions.length > 0 && (
                      <ul className="mt-4 space-y-1.5 text-xs text-[#F5F2EB]/90">
                        {pkg.inclusions.map((inc, incIdx) => (
                          <li key={incIdx} className="flex items-center gap-2">
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#C5A059]" />
                            <span>{inc}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-white/15">
                    <BookYourStayButton
                      label={ctaLabel}
                      context={{ packageType: pkg.enquiryPackageValue }}
                      showArrow
                      className="py-2.5 px-5 text-xs w-full sm:w-auto text-center"
                    />
                    <Link
                      href={detailsHref}
                      className="text-xs uppercase tracking-widest text-white hover:text-[#C5A059] transition-colors font-bold inline-flex items-center justify-center gap-1 py-1 sm:py-0"
                    >
                      <span>{detailsLabel}</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
