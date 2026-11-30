import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { and, eq, lt } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { coupons, guestTestimonials, TESTIMONIAL_STATUSES } from "@/db/schema";
import { parsePositiveIntId, requireAdminApi } from "@/lib/api-helpers";
import { CACHE_TAGS } from "@/lib/data";

const updateTestimonialSchema = z.object({
  status: z.enum(TESTIMONIAL_STATUSES).optional(),
  isFeatured: z.boolean().optional(),
  guestName: z.string().trim().min(2).max(60).optional(),
  stayContext: z.string().trim().max(100).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  shortText: z.string().trim().min(5).max(500).optional(),
});

export async function PATCH(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id: rawId } = await props.params;
  const testimonialId = parsePositiveIntId(rawId);
  if (!testimonialId) {
    return NextResponse.json({ error: "Invalid testimonial ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = updateTestimonialSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed." },
      { status: 400 }
    );
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  try {
    const result = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(guestTestimonials)
        .set({
          ...parsed.data,
          updatedAt: new Date(),
        })
        .where(eq(guestTestimonials.id, testimonialId))
        .returning();

      if (!updated) {
        return null;
      }

      let couponRecord: typeof coupons.$inferSelect | null = null;
      if (updated.couponId) {
        if (parsed.data.status === "approved") {
          // Only activate if single-use coupon has not already been redeemed
          await tx
            .update(coupons)
            .set({ isActive: true, updatedAt: new Date() })
            .where(
              and(
                eq(coupons.id, updated.couponId),
                lt(coupons.usedCount, coupons.maxUses)
              )
            );
        } else if (parsed.data.status === "rejected" || parsed.data.status === "pending") {
          await tx
            .update(coupons)
            .set({ isActive: false, updatedAt: new Date() })
            .where(eq(coupons.id, updated.couponId));
        }

        const [foundCoupon] = await tx
          .select()
          .from(coupons)
          .where(eq(coupons.id, updated.couponId))
          .limit(1);
        couponRecord = foundCoupon || null;
      }

      return { updated, couponRecord };
    });

    if (!result) {
      return NextResponse.json({ error: "Testimonial not found." }, { status: 404 });
    }

    try {
      revalidateTag(CACHE_TAGS.testimonials, { expire: 0 });
    } catch {
      // Graceful
    }

    const { updated, couponRecord } = result;
    return NextResponse.json({
      ok: true,
      testimonial: {
        id: updated.id,
        guestName: updated.guestName,
        guestPhone: updated.guestPhone,
        guestEmail: updated.guestEmail,
        stayContext: updated.stayContext,
        rating: updated.rating,
        shortText: updated.shortText,
        imageUrl: updated.imageUrl || "",
        imagePublicId: updated.imagePublicId || "",
        videoUrl: updated.videoUrl || "",
        videoPublicId: updated.videoPublicId || "",
        status: updated.status,
        isFeatured: updated.isFeatured,
        claimToken: updated.claimToken,
        couponId: updated.couponId ?? null,
        couponCode: couponRecord?.code ?? null,
        couponActive: Boolean(couponRecord?.isActive),
        couponUsedCount: couponRecord?.usedCount ?? 0,
        couponMaxUses: couponRecord?.maxUses ?? 1,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("Failed to update testimonial:", err);
    return NextResponse.json(
      { error: "Failed to update testimonial." },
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
  const testimonialId = parsePositiveIntId(rawId);
  if (!testimonialId) {
    return NextResponse.json({ error: "Invalid testimonial ID." }, { status: 400 });
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  try {
    const deleted = await db.transaction(async (tx) => {
      const [row] = await tx
        .delete(guestTestimonials)
        .where(eq(guestTestimonials.id, testimonialId))
        .returning();

      if (!row) return null;

      // Deactivate unredeemed testimonial coupon when testimonial is deleted
      if (row.couponId) {
        await tx
          .update(coupons)
          .set({ isActive: false, testimonialId: null, updatedAt: new Date() })
          .where(eq(coupons.id, row.couponId));
      }

      return row;
    });

    if (!deleted) {
      return NextResponse.json({ error: "Testimonial not found." }, { status: 404 });
    }

    try {
      revalidateTag(CACHE_TAGS.testimonials, { expire: 0 });
    } catch {
      // Graceful
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete testimonial." },
      { status: 500 }
    );
  }
}
