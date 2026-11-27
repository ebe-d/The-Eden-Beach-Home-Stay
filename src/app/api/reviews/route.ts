import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { guestReviews } from "@/db/schema";
import {
  checkRateLimit,
  getClientIp,
  recordFailedAttempt,
} from "@/lib/rate-limiter";

const reviewSubmitSchema = z.object({
  guestName: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(60, "Name cannot exceed 60 characters."),
  rating: z.coerce
    .number()
    .int()
    .min(1, "Rating must be between 1 and 5 stars.")
    .max(5, "Rating must be between 1 and 5 stars."),
  reviewText: z
    .string()
    .trim()
    .min(10, "Review must be at least 10 characters long.")
    .max(1000, "Review cannot exceed 1000 characters."),
  stayContext: z
    .string()
    .trim()
    .max(100)
    .optional()
    .default("Coastal Beachfront Stay"),
  hp: z.string().optional().default(""), // Honeypot field for bot suppression
});

const REVIEW_RATE_LIMIT_OPTIONS = {
  maxAttempts: 3,
  windowSeconds: 15 * 60, // 15-minute window
  blockDurationSeconds: 15 * 60, // 15-minute throttle if exceeded
};

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = reviewSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid review data." },
      { status: 400 }
    );
  }

  // Honeypot check: bots fill hidden inputs
  if (parsed.data.hp && parsed.data.hp.trim().length > 0) {
    // Pretend success to fool bot scripts
    return NextResponse.json({
      ok: true,
      message: "Thank you for your feedback!",
    });
  }

  // Persistent server-side rate limiting by client IP (Amplify / PostgreSQL backed)
  const clientIp = getClientIp(request);
  const reviewKey = `review:ip:${clientIp}`;

  const rateCheck = await checkRateLimit(reviewKey, REVIEW_RATE_LIMIT_OPTIONS);
  if (!rateCheck.allowed) {
    const minutes = Math.ceil((rateCheck.retryAfterSeconds || 60) / 60);
    return NextResponse.json(
      {
        error: `You have submitted multiple reviews recently. Please wait ${minutes} minute${minutes > 1 ? "s" : ""} before submitting another review.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateCheck.retryAfterSeconds || 900) },
      }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database not connected. Please try again later." },
      { status: 503 }
    );
  }

  try {
    const db = getDb();
    await ensureCmsTablesExist(db);

    const [inserted] = await db
      .insert(guestReviews)
      .values({
        guestName: parsed.data.guestName,
        rating: parsed.data.rating,
        reviewText: parsed.data.reviewText,
        stayContext: parsed.data.stayContext || "Coastal Beachfront Stay",
        status: "pending", // ALWAYS pending until owner approves
        isFeatured: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();

    // Increment submission counter for this IP in PostgreSQL
    await recordFailedAttempt(reviewKey, REVIEW_RATE_LIMIT_OPTIONS);

    return NextResponse.json({
      ok: true,
      id: inserted.id,
      message:
        "Thank you! Your review has been submitted and will appear on the website once approved by the property host.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to submit review." },
      { status: 500 }
    );
  }
}
