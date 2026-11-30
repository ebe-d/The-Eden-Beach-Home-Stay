import { Suspense } from "react";
import { TestimonialsPageClient } from "@/components/TestimonialsPageClient";
import { getApprovedTestimonials, getPricingSettings } from "@/lib/data";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Guest Testimonials & 10% Reward Coupons — The Eden Beach Home Stay",
  description:
    "Watch verified guest stay videos and photos at The Eden Beach Home Stay in Murudeshwar, and share your own stay story to unlock a 10% discount coupon.",
  path: "/testimonials",
});

export default async function TestimonialsPage() {
  const [testimonials, pricing] = await Promise.all([
    getApprovedTestimonials(),
    getPricingSettings(),
  ]);

  return (
    <Suspense
      fallback={
        <div className="glass-card rounded-[28px] p-8 text-center text-sm text-eden-muted">
          Loading guest testimonials...
        </div>
      }
    >
      <TestimonialsPageClient
        testimonials={testimonials}
        defaultDiscountPercent={pricing.defaultTestimonialDiscountPercent}
      />
    </Suspense>
  );
}
