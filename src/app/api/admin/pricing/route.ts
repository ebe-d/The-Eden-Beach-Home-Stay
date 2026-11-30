import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { pricingSettings } from "@/db/schema";
import { requireAdminApi } from "@/lib/api-helpers";
import { CACHE_TAGS, readPricingSettingsUncached } from "@/lib/data";
import { pricingSettingsUpdateSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const settings = await readPricingSettingsUncached();
  return NextResponse.json({ ok: true, pricing: settings });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = pricingSettingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid pricing settings." },
      { status: 400 }
    );
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  const existing = await db
    .select({ id: pricingSettings.id })
    .from(pricingSettings)
    .where(eq(pricingSettings.id, 1))
    .limit(1);

  const now = new Date();
  let updated;
  if (existing.length === 0) {
    [updated] = await db
      .insert(pricingSettings)
      .values({
        id: 1,
        ...parsed.data,
        updatedAt: now,
      })
      .returning();
  } else {
    [updated] = await db
      .update(pricingSettings)
      .set({
        ...parsed.data,
        updatedAt: now,
      })
      .where(eq(pricingSettings.id, 1))
      .returning();
  }

  try {
    revalidateTag(CACHE_TAGS.pricing, { expire: 0 });
  } catch {
    // Graceful
  }

  return NextResponse.json({
    ok: true,
    pricing: {
      ...updated,
      updatedAt: updated.updatedAt.toISOString(),
    },
  });
}
