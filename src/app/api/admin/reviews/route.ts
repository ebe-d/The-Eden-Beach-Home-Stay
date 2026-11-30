import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { guestReviews, REVIEW_STATUSES, REVIEW_SOURCES } from "@/db/schema";
import { requireAdminApi, revalidateSiteCaches } from "@/lib/api-helpers";
import { CACHE_TAGS } from "@/lib/data";

const createReviewSchema = z.object({
  guestName: z.string().trim().min(2, "Guest name must be at least 2 characters.").max(60),
  rating: z.coerce.number().int().min(1, "Rating must be between 1 and 5.").max(5),
  reviewText: z.string().trim().min(5, "Review text must be at least 5 characters.").max(2000),
  stayContext: z.string().trim().max(100).optional().default("Coastal Beachfront Stay"),
  status: z.enum(REVIEW_STATUSES).optional().default("approved"),
  isFeatured: z.boolean().optional().default(false),
  source: z.enum(REVIEW_SOURCES).optional().default("Direct Guest Feedback"),
  originalUrl: z.string().trim().max(500).optional().default(""),
  imageUrl: z.string().trim().max(500).optional().default(""),
  imageAlt: z.string().trim().max(200).optional().default(""),
  evidenceImageUrl: z.string().trim().max(500).optional().default(""),
  reviewDate: z.string().optional(),
});

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const db = getDb();
  await ensureCmsTablesExist(db);

  try {
    const rows = await db
      .select()
      .from(guestReviews)
      .orderBy(desc(guestReviews.reviewDate), desc(guestReviews.createdAt));

    const formatted = rows.map((r) => ({
      id: r.id,
      guestName: r.guestName,
      rating: r.rating,
      reviewText: r.reviewText,
      stayContext: r.stayContext,
      status: r.status,
      isFeatured: r.isFeatured,
      source: r.source || "Direct Guest Feedback",
      originalUrl: r.originalUrl || "",
      imageUrl: r.imageUrl || "",
      imageAlt: r.imageAlt || "",
      evidenceImageUrl: r.evidenceImageUrl || "",
      reviewDate: (r.reviewDate || r.createdAt).toISOString(),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));

    return NextResponse.json({ reviews: formatted });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch reviews.";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = createReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed." },
      { status: 400 }
    );
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  try {
    const rDate = parsed.data.reviewDate ? new Date(parsed.data.reviewDate) : new Date();

    const [inserted] = await db
      .insert(guestReviews)
      .values({
        guestName: parsed.data.guestName,
        rating: parsed.data.rating,
        reviewText: parsed.data.reviewText,
        stayContext: parsed.data.stayContext || "Coastal Beachfront Stay",
        status: parsed.data.status,
        isFeatured: parsed.data.isFeatured,
        source: parsed.data.source,
        originalUrl: parsed.data.originalUrl || "",
        imageUrl: parsed.data.imageUrl || "",
        imageAlt: parsed.data.imageAlt || "",
        evidenceImageUrl: parsed.data.evidenceImageUrl || "",
        reviewDate: Number.isNaN(rDate.getTime()) ? new Date() : rDate,
      })
      .returning();

    revalidateSiteCaches([CACHE_TAGS.reviews], ["/"]);

    return NextResponse.json({
      ok: true,
      review: {
        id: inserted.id,
        guestName: inserted.guestName,
        rating: inserted.rating,
        reviewText: inserted.reviewText,
        stayContext: inserted.stayContext,
        status: inserted.status,
        isFeatured: inserted.isFeatured,
        source: inserted.source,
        originalUrl: inserted.originalUrl,
        imageUrl: inserted.imageUrl,
        imageAlt: inserted.imageAlt,
        evidenceImageUrl: inserted.evidenceImageUrl,
        reviewDate: (inserted.reviewDate || inserted.createdAt).toISOString(),
        createdAt: inserted.createdAt.toISOString(),
        updatedAt: inserted.updatedAt.toISOString(),
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create review.";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
