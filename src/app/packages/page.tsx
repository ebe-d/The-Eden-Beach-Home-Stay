import Link from "next/link";
import { Check, Coffee, Info, Sparkles, Tag, Users, UtensilsCrossed } from "lucide-react";
import { BookYourStayButton, CustomQuoteButton, WhatsappButton } from "@/components/WhatsappButton";
import { ScrollReveal } from "@/components/motion/ScrollReveal";
import { getPricingSettings, getSiteSettings } from "@/lib/data";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Stay Packages & Rates — Room Only & Breakfast + One Meal in Bailur, Murudeshwar",
  description:
    "Explore stay packages and transparent nightly tariffs at The Eden Beach Home Stay in Bailur, Murudeshwar: Room Only and Breakfast + One Meal, plus direct online booking with 10% coupon support.",
  path: "/packages",
});

export default async function PackagesPage() {
  const [settings, pricing] = await Promise.all([
    getSiteSettings(),
    getPricingSettings(),
  ]);

  return (
    <div className="space-y-10">
      <ScrollReveal>
        <section className="glass-card interactive-card rounded-[32px] p-6 sm:p-10 border border-[#C5A059]/25">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#C5A059]/15 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.2em] text-[#C5A059]">
            <UtensilsCrossed className="h-3.5 w-3.5" />
            Direct Stay Tariffs & Online Booking
          </span>
          <h1 className="mt-4 font-serif text-3xl sm:text-4xl lg:text-5xl font-medium tracking-tight text-eden-ink">
            Stay & Meal Packages
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-eden-muted sm:text-base">
            Simple nightly packages for our exclusive beachfront room in Bailur (up to {pricing.maxTotalGuests} guests).
            Book online directly via Razorpay—and apply a verified {pricing.defaultTestimonialDiscountPercent}% testimonial coupon at checkout.
          </p>

          <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <BookYourStayButton label="Book Online Now" variant="camel" showArrow className="w-full sm:w-auto text-center" />
            <WhatsappButton label="Ask on WhatsApp" variant="secondary" className="text-xs py-2.5 px-5 w-full sm:w-auto text-center" />
            <CustomQuoteButton label="Get a Custom Quote" className="w-full sm:w-auto text-center" />
          </div>
        </section>
      </ScrollReveal>

      {/* Main Packages */}
      <ScrollReveal>
        <section className="grid gap-6 md:grid-cols-2">
          {settings.packages.map((pkg) => {
            const isWithFood = pkg.slug === "breakfast-one-meal";
            const singleRate = isWithFood ? pricing.oneAdultWithFood : pricing.oneAdultRoomOnly;
            const doubleRate = isWithFood ? pricing.twoAdultsWithFood : pricing.twoAdultsRoomOnly;
            const child5To10Rate = isWithFood ? pricing.child5To10WithFood : pricing.child5To10RoomOnly;

            return (
              <article
                key={pkg.id}
                className="glass-card interactive-card group flex flex-col justify-between rounded-[30px] p-7 sm:p-8 hover:-translate-y-1.5 transition-all duration-300 border border-[#C5A059]/20"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-serif text-2xl sm:text-3xl font-medium text-eden-ink">{pkg.title}</h2>
                    <span className="rounded-full bg-[#C5A059] px-4 py-1 text-xs font-bold text-[#080E1A] shadow-sm">
                      {pkg.badge}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-bold uppercase tracking-wider text-[#C5A059] dark:text-[#DFBA73]">
                    {pkg.subtitle}
                  </p>
                  <p className="mt-4 text-sm leading-relaxed text-eden-muted">
                    {pkg.description}
                  </p>

                  {/* Transparent Nightly Pricing Strip */}
                  <div className="mt-5 rounded-2xl border border-[#C5A059]/30 bg-gradient-to-br from-[#C5A059]/12 via-eden-inset to-[#C5A059]/5 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-[#C5A059]">
                      <span className="inline-flex items-center gap-1.5">
                        <Tag className="h-3.5 w-3.5" />
                        Nightly Tariff
                      </span>
                      <span className="rounded-full bg-[#C5A059]/15 px-2.5 py-0.5 text-[10px]">
                        {pricing.defaultTestimonialDiscountPercent}% Coupon Eligible
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-eden-line/60 bg-eden-surface/80 p-3">
                        <div className="flex items-center gap-1 text-[11px] font-semibold text-eden-muted">
                          <Users className="h-3 w-3 text-[#C5A059]" />
                          1 Person
                        </div>
                        <div className="mt-1 font-serif text-2xl font-bold text-eden-ink">
                          ₹{singleRate.toLocaleString("en-IN")}
                          <span className="font-sans text-xs font-normal text-eden-muted"> / night</span>
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#C5A059]/40 bg-eden-surface/80 p-3">
                        <div className="flex items-center gap-1 text-[11px] font-semibold text-eden-muted">
                          <Users className="h-3 w-3 text-[#C5A059]" />
                          2 Persons
                        </div>
                        <div className="mt-1 font-serif text-2xl font-bold text-eden-ink">
                          ₹{doubleRate.toLocaleString("en-IN")}
                          <span className="font-sans text-xs font-normal text-eden-muted"> / night</span>
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] leading-relaxed text-eden-muted">
                      <strong>Children:</strong> Ages 5–10: +₹{child5To10Rate}/night • Under 5 stay free
                      {isWithFood
                        ? ` (kid meal add-on ₹${pricing.childUnder5DefaultFood}/night optional)`
                        : ""}
                      {" "}• Ages 11+ billed at adult rate.
                    </p>
                  </div>

                  <div className="mt-5 rounded-2xl bg-eden-inset p-5 transition-colors group-hover:bg-eden-surface border border-eden-line/40">
                    <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-eden-ink">
                      What&apos;s Included
                    </h3>
                    <ul className="mt-3 space-y-2.5">
                      {pkg.inclusions.map((inc, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2.5 text-sm text-eden-ink"
                        >
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#C5A059]" />
                          <span>{inc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {isWithFood && (
                    <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-[#C5A059]/10 p-4 text-xs text-eden-ink border border-[#C5A059]/20">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#C5A059]" />
                      <span>
                        {pricing.foodPolicyNote} Choose{" "}
                        <strong>Breakfast + Lunch</strong> or{" "}
                        <strong>Breakfast + Dinner</strong> during booking.
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-eden-line pt-5">
                  <BookYourStayButton
                    label="Book Now"
                    context={{ packageType: pkg.enquiryPackageValue }}
                    variant="camel"
                    showArrow
                    className="w-full sm:w-auto text-center py-2.5 px-6 text-xs"
                  />
                  <WhatsappButton
                    label="Ask on WhatsApp"
                    context={{ packageType: pkg.enquiryPackageValue }}
                    variant="secondary"
                    className="text-xs py-2.5 px-4"
                  />
                  <CustomQuoteButton
                    label="Custom Quote"
                    context={{ packageType: pkg.enquiryPackageValue }}
                    className="text-xs py-2.5 px-4"
                  />
                </div>
              </article>
            );
          })}
        </section>
      </ScrollReveal>

      {/* Optional Beverages */}
      <ScrollReveal>
        <section className="glass-card interactive-card rounded-[30px] p-6 sm:p-8 border border-[#C5A059]/20">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#C5A059]/20 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#C5A059]">
                <Coffee className="h-3.5 w-3.5" />
                Charged Separately
              </div>
              <h2 className="mt-3 font-serif text-2xl sm:text-3xl font-medium text-eden-ink">
                Optional Beverages &amp; Special Meal Requests
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-eden-muted">
                {settings.beveragesNote} {pricing.under5PolicyNote}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {["Tea", "Coffee", "Fresh Juices", "Soft Drinks"].map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-eden-line bg-eden-inset px-4 py-1.5 text-xs font-semibold text-eden-ink transition hover:border-eden-blue"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-eden-line bg-eden-inset p-5 text-xs leading-relaxed text-eden-ink sm:max-w-sm">
              <div className="flex items-center gap-2 font-bold">
                <Info className="h-4 w-4 text-eden-blue" />
                <span>Child &amp; Extra Meal Note</span>
              </div>
              <p className="mt-2 text-eden-muted">
                Optional beverages and additional custom meal requests are arranged directly with the host.
                Notify at least 1 day prior for custom meal preparation.
              </p>
              <Link
                href="/contact#enquiry-form"
                className="mt-3 inline-block font-bold text-eden-ink underline underline-offset-4 transition hover:text-eden-blue"
              >
                Send a custom package enquiry →
              </Link>
            </div>
          </div>
        </section>
      </ScrollReveal>
    </div>
  );
}

