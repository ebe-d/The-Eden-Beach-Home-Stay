import { NextResponse } from "next/server";
import { requireAdminApi, revalidateSiteCaches } from "@/lib/api-helpers";
import { CACHE_TAGS } from "@/lib/data";

export async function POST() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  // Flush all public cache tags and rendered route caches immediately
  revalidateSiteCaches(Object.values(CACHE_TAGS));

  return NextResponse.json({
    success: true,
    publishedAt: new Date().toISOString(),
    message: "Public website content successfully published and refreshed.",
  });
}
