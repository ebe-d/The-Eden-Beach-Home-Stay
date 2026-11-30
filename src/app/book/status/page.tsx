import { Suspense } from "react";
import { BookingStatusClient } from "@/components/BookingStatusClient";
import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Booking Payment Status — The Eden Beach Home Stay",
  description: "Verify your online Razorpay booking confirmation at The Eden Beach Home Stay.",
  path: "/book/status",
});

export default function BookingStatusPage() {
  return (
    <Suspense
      fallback={
        <div className="glass-card rounded-[28px] p-10 text-center text-sm text-eden-muted">
          Checking payment verification status...
        </div>
      }
    >
      <BookingStatusClient />
    </Suspense>
  );
}
