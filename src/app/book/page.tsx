import { Suspense } from "react";
import { connection } from "next/server";
import { BookingCheckoutClient } from "@/components/BookingCheckoutClient";
import {
  getAvailabilityBlocks,
  getPricingSettings,
  getSiteSettings,
} from "@/lib/data";
import { isRazorpayConfigured } from "@/lib/razorpay";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Book Now — The Eden Beach Home Stay | Instant Razorpay Booking",
  description:
    "Check availability, apply verified 10% guest testimonial discount coupons, and book your beachfront stay at The Eden Beach Home Stay in Murudeshwar securely via Razorpay.",
  path: "/book",
});

async function BookContentLoader() {
  await connection();
  const [pricing, availabilityBlocks, settings] = await Promise.all([
    getPricingSettings(),
    getAvailabilityBlocks(),
    getSiteSettings(),
  ]);

  return (
    <BookingCheckoutClient
      pricing={pricing}
      availabilityBlocks={availabilityBlocks}
      whatsappNumber={settings.whatsappNumber}
      bookingDisclaimer={settings.bookingDisclaimer}
      razorpayReady={isRazorpayConfigured()}
    />
  );
}

export default function BookPage() {
  return (
    <Suspense
      fallback={
        <div className="glass-card rounded-[28px] p-10 text-center text-sm text-eden-muted">
          Loading booking calculator and live availability...
        </div>
      }
    >
      <BookContentLoader />
    </Suspense>
  );
}
