import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { guestReviews, REVIEW_STATUSES, REVIEW_SOURCES } from "@/db/schema";
import { parsePositiveIntId, requireAdminApi, revalidateSiteCaches } from "@/lib/api-helpers";
import { CACHE_TAGS } from "@/lib/data";

const updateReviewSchema = z.object({
  status: z.enum(REVIEW_STATUSES).optional(),
  isFeatured: z.boolean().optional(),
  guestName: z.string().trim().min(2, "Guest name must be at least 2 characters.").max(60).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  reviewText: z.string().trim().min(5, "Review text must be at least 5 characters.").max(2000).optional(),
  stayContext: z.string().trim().max(100).optional(),
  source: z.enum(REVIEW_SOURCES).optional(),
  originalUrl: z.string().trim().max(500).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  imageAlt: z.string().trim().max(200).optional(),
  evidenceImageUrl: z.string().trim().max(500).optional(),
  reviewDate: z.string().optional(),
});

export async function PATCH(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id: rawId } = await props.params;
  const reviewId = parsePositiveIntId(rawId);
  if (!reviewId) {
    return NextResponse.json({ error: "Invalid review ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = updateReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed." },
      { status: 400 }
    );
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  try {
    const { reviewDate, ...restData } = parsed.data;
    const updatePayload: Partial<typeof guestReviews.$inferInsert> = {
      ...restData,
      updatedAt: new Date(),
    };

    if (reviewDate) {
      const parsedDate = new Date(reviewDate);
      if (!Number.isNaN(parsedDate.getTime())) {
        updatePayload.reviewDate = parsedDate;
      }
    }

    const [updated] = await db
      .update(guestReviews)
      .set(updatePayload)
      .where(eq(guestReviews.id, reviewId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Review not found." }, { status: 404 });
    }

    // Instantly invalidate public website cache so approved/unapproved reviews update live
    revalidateSiteCaches([CACHE_TAGS.reviews], ["/"]);

    return NextResponse.json({
      ok: true,
      review: {
        id: updated.id,
        guestName: updated.guestName,
        rating: updated.rating,
        reviewText: updated.reviewText,
        stayContext: updated.stayContext,
        status: updated.status,
        isFeatured: updated.isFeatured,
        source: updated.source || "Direct Guest Feedback",
        originalUrl: updated.originalUrl || "",
        imageUrl: updated.imageUrl || "",
        imageAlt: updated.imageAlt || "",
        evidenceImageUrl: updated.evidenceImageUrl || "",
        reviewDate: (updated.reviewDate || updated.createdAt).toISOString(),
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update review.";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id: rawId } = await props.params;
  const reviewId = parsePositiveIntId(rawId);
  if (!reviewId) {
    return NextResponse.json({ error: "Invalid review ID." }, { status: 400 });
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  try {
    await db.delete(guestReviews).where(eq(guestReviews.id, reviewId));

    revalidateSiteCaches([CACHE_TAGS.reviews], ["/"]);

    return NextResponse.json({ ok: true, id: reviewId });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete review.";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
