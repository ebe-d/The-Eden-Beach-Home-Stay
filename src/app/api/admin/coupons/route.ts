import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { coupons } from "@/db/schema";
import { requireAdminApi } from "@/lib/api-helpers";
import { generateUniqueCouponCode, normalizeCouponCode } from "@/lib/coupons";
import { getAdminCoupons } from "@/lib/data";
import { adminCouponCreateSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const list = await getAdminCoupons();
  return NextResponse.json({ ok: true, coupons: list });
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

  const parsed = adminCouponCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid coupon settings." },
      { status: 400 }
    );
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  try {
    let code = normalizeCouponCode(parsed.data.code);
    if (code) {
      const existing = await db
        .select({ id: coupons.id })
        .from(coupons)
        .where(eq(coupons.code, code))
        .limit(1);
      if (existing.length > 0) {
        return NextResponse.json(
          { error: `Coupon code "${code}" already exists. Choose a different code.` },
          { status: 409 }
        );
      }
    } else {
      const prefix =
        parsed.data.discountType === "percent"
          ? String(parsed.data.discountValue)
          : "EDEN";
      code = await generateUniqueCouponCode(db, prefix);
    }

    let expiresAt: Date | null = null;
    if (parsed.data.expiresAt && parsed.data.expiresAt.trim().length > 0) {
      const parsedDate = new Date(parsed.data.expiresAt);
      if (Number.isNaN(parsedDate.getTime())) {
        return NextResponse.json(
          { error: "Invalid expiration date/time." },
          { status: 400 }
        );
      }
      expiresAt = parsedDate;
    }

    const [created] = await db
      .insert(coupons)
      .values({
        code,
        discountType: parsed.data.discountType,
        discountValue: parsed.data.discountValue,
        maxUses: parsed.data.maxUses,
        usedCount: 0,
        isActive: parsed.data.isActive,
        expiresAt,
        source: "admin",
        assignedGuestName: parsed.data.assignedGuestName,
        assignedGuestPhone: parsed.data.assignedGuestPhone,
        notes: parsed.data.notes,
      })
      .returning();

    return NextResponse.json(
      {
        ok: true,
        coupon: {
          id: created.id,
          code: created.code,
          discountType: created.discountType,
          discountValue: created.discountValue,
          maxUses: created.maxUses,
          usedCount: created.usedCount,
          isActive: created.isActive,
          expiresAt: created.expiresAt ? created.expiresAt.toISOString() : null,
          source: created.source,
          testimonialId: created.testimonialId ?? null,
          assignedGuestName: created.assignedGuestName,
          assignedGuestPhone: created.assignedGuestPhone,
          notes: created.notes,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Failed to create coupon:", err);
    return NextResponse.json(
      { error: "Could not create coupon code." },
      { status: 500 }
    );
  }
}
