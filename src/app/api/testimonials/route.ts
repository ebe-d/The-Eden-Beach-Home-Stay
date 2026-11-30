import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { coupons, guestTestimonials, pricingSettings } from "@/db/schema";
import { generateClaimToken, generateUniqueCouponCode } from "@/lib/coupons";
import { dbNotConfiguredResponse } from "@/lib/api-helpers";
import {
  checkRateLimit,
  getClientIp,
  recordFailedAttempt,
} from "@/lib/rate-limiter";
import { isTrustedTestimonialMediaUrl } from "@/lib/storage";
import { testimonialCreateSchema } from "@/lib/validation";

const TESTIMONIAL_RATE_LIMIT = {
  maxAttempts: 3,
  windowSeconds: 20 * 60,
  blockDurationSeconds: 30 * 60,
};

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return dbNotConfiguredResponse();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = testimonialCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please check your testimonial details." },
      { status: 400 }
    );
  }

  // Bot honeypot trap
  if (parsed.data.hp && parsed.data.hp.trim().length > 0) {
    return NextResponse.json({
      ok: true,
      message: "Thank you! Your testimonial has been submitted for owner verification.",
    });
  }

  const clientIp = getClientIp(request);
  const rateKey = `testimonial-submit:ip:${clientIp}`;
  const rateCheck = await checkRateLimit(rateKey, TESTIMONIAL_RATE_LIMIT);
  if (!rateCheck.allowed) {
    const minutes = Math.ceil((rateCheck.retryAfterSeconds || 60) / 60);
    return NextResponse.json(
      {
        error: `You have submitted testimonials recently. Please wait ${minutes} minute${minutes > 1 ? "s" : ""} before submitting again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateCheck.retryAfterSeconds || 1800) },
      }
    );
  }

  if (
    !isTrustedTestimonialMediaUrl(parsed.data.imageUrl) ||
    !isTrustedTestimonialMediaUrl(parsed.data.videoUrl)
  ) {
    return NextResponse.json(
      { error: "Uploaded media URL could not be verified. Please re-upload your photo or video." },
      { status: 400 }
    );
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  try {
    const [pricing] = await db
      .select({
        defaultPct: pricingSettings.defaultTestimonialDiscountPercent,
      })
      .from(pricingSettings)
      .where(eq(pricingSettings.id, 1))
      .limit(1);

    const discountPercent = pricing?.defaultPct ?? 10;
    const claimToken = generateClaimToken();

    // Generate locked single-use coupon upfront so owner can approve and unlock atomically
    const result = await db.transaction(async (tx) => {
      const code = await generateUniqueCouponCode(tx as unknown as ReturnType<typeof getDb>, String(discountPercent));

      const [insertedTestimonial] = await tx
        .insert(guestTestimonials)
        .values({
          guestName: parsed.data.guestName,
          guestPhone: parsed.data.guestPhone,
          guestEmail: parsed.data.guestEmail,
          stayContext: parsed.data.stayContext || "Coastal Beachfront Stay",
          rating: parsed.data.rating,
          shortText: parsed.data.shortText,
          imageUrl: parsed.data.imageUrl,
          imagePublicId: parsed.data.imagePublicId,
          videoUrl: parsed.data.videoUrl,
          videoPublicId: parsed.data.videoPublicId,
          status: "pending", // Never public until owner approves
          isFeatured: false,
          claimToken,
          couponId: null,
        })
        .returning();

      const [createdCoupon] = await tx
        .insert(coupons)
        .values({
          code,
          discountType: "percent",
          discountValue: discountPercent,
          maxUses: 1, // Strictly 1 person / 1 booking
          usedCount: 0,
          isActive: false, // Security: Locked until owner approves testimonial!
          expiresAt: null, // Valid until claimed once approved
          source: "testimonial",
          testimonialId: insertedTestimonial.id,
          assignedGuestName: parsed.data.guestName,
          assignedGuestPhone: parsed.data.guestPhone,
          notes: `Auto-generated for ${parsed.data.guestName}'s testimonial (#${insertedTestimonial.id}). Unlocks on admin approval.`,
        })
        .returning();

      await tx
        .update(guestTestimonials)
        .set({ couponId: createdCoupon.id, updatedAt: new Date() })
        .where(eq(guestTestimonials.id, insertedTestimonial.id));

      return { testimonialId: insertedTestimonial.id };
    });

    await recordFailedAttempt(rateKey, TESTIMONIAL_RATE_LIMIT);

    return NextResponse.json(
      {
        ok: true,
        id: result.testimonialId,
        claimToken,
        discountPercent,
        message:
          "Thank you! Your testimonial has been sent to the owner for verification. Save your tracking link below—your single-use 10% discount coupon unlocks as soon as it is approved!",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Failed to save testimonial:", err);
    return NextResponse.json(
      { error: "Could not save your testimonial right now. Please try again shortly." },
      { status: 500 }
    );
  }
}
