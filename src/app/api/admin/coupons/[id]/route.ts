import { NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { coupons, guestTestimonials } from "@/db/schema";
import { parsePositiveIntId, requireAdminApi } from "@/lib/api-helpers";
import { normalizeCouponCode } from "@/lib/coupons";
import { adminCouponUpdateSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id: rawId } = await props.params;
  const couponId = parsePositiveIntId(rawId);
  if (!couponId) {
    return NextResponse.json({ error: "Invalid coupon ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = adminCouponUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid coupon update." },
      { status: 400 }
    );
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  try {
    const updateData: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (parsed.data.code !== undefined) {
      const normalized = normalizeCouponCode(parsed.data.code);
      const duplicate = await db
        .select({ id: coupons.id })
        .from(coupons)
        .where(and(eq(coupons.code, normalized), ne(coupons.id, couponId)))
        .limit(1);
      if (duplicate.length > 0) {
        return NextResponse.json(
          { error: `Coupon code "${normalized}" is already in use.` },
          { status: 409 }
        );
      }
      updateData.code = normalized;
    }

    if (parsed.data.discountType !== undefined) {
      updateData.discountType = parsed.data.discountType;
    }
    if (parsed.data.discountValue !== undefined) {
      updateData.discountValue = parsed.data.discountValue;
    }
    if (parsed.data.maxUses !== undefined) {
      updateData.maxUses = parsed.data.maxUses;
    }
    if (parsed.data.isActive !== undefined) {
      updateData.isActive = parsed.data.isActive;
    }
    if (parsed.data.assignedGuestName !== undefined) {
      updateData.assignedGuestName = parsed.data.assignedGuestName;
    }
    if (parsed.data.assignedGuestPhone !== undefined) {
      updateData.assignedGuestPhone = parsed.data.assignedGuestPhone;
    }
    if (parsed.data.notes !== undefined) {
      updateData.notes = parsed.data.notes;
    }
    if (parsed.data.expiresAt !== undefined) {
      if (parsed.data.expiresAt === null || parsed.data.expiresAt === "") {
        updateData.expiresAt = null;
      } else {
        const d = new Date(parsed.data.expiresAt);
        if (Number.isNaN(d.getTime())) {
          return NextResponse.json({ error: "Invalid expiration date." }, { status: 400 });
        }
        updateData.expiresAt = d;
      }
    }

    const [updated] = await db
      .update(coupons)
      .set(updateData)
      .where(eq(coupons.id, couponId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Coupon not found." }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      coupon: {
        id: updated.id,
        code: updated.code,
        discountType: updated.discountType,
        discountValue: updated.discountValue,
        maxUses: updated.maxUses,
        usedCount: updated.usedCount,
        isActive: updated.isActive,
        expiresAt: updated.expiresAt ? updated.expiresAt.toISOString() : null,
        source: updated.source,
        testimonialId: updated.testimonialId ?? null,
        assignedGuestName: updated.assignedGuestName,
        assignedGuestPhone: updated.assignedGuestPhone,
        notes: updated.notes,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("Failed to update coupon:", err);
    return NextResponse.json(
      { error: "Failed to update coupon." },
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
  const couponId = parsePositiveIntId(rawId);
  if (!couponId) {
    return NextResponse.json({ error: "Invalid coupon ID." }, { status: 400 });
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  try {
    const deleted = await db.transaction(async (tx) => {
      const [row] = await tx
        .delete(coupons)
        .where(eq(coupons.id, couponId))
        .returning();
      if (!row) return null;

      await tx
        .update(guestTestimonials)
        .set({ couponId: null, updatedAt: new Date() })
        .where(eq(guestTestimonials.couponId, couponId));

      return row;
    });

    if (!deleted) {
      return NextResponse.json({ error: "Coupon not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete coupon." },
      { status: 500 }
    );
  }
}
