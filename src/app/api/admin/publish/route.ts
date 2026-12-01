import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { homepageContent } from "@/db/schema";
import { requireAdminApi, revalidateSiteCaches } from "@/lib/api-helpers";
import {
  CACHE_TAGS,
  readHomepageContentUncached,
  readSiteSettingsUncached,
  upsertPublishedSnapshot,
} from "@/lib/data";

export async function POST() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const db = getDb();
  await db
    .update(homepageContent)
    .set({ isPublished: true, updatedAt: new Date() })
    .where(eq(homepageContent.id, 1));

  const [homepage, settings] = await Promise.all([
    readHomepageContentUncached(),
    readSiteSettingsUncached(),
  ]);

  await Promise.all([
    upsertPublishedSnapshot("homepage", homepage),
    upsertPublishedSnapshot("settings", settings),
  ]);

  // Flush all public cache tags and rendered route caches immediately
  revalidateSiteCaches(Object.values(CACHE_TAGS));

  return NextResponse.json({
    success: true,
    publishedAt: new Date().toISOString(),
    message: "Public website content successfully published and refreshed.",
  });
}
