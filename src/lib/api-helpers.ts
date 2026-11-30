import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { getAdminSession } from "./auth";

const PUBLIC_REVALIDATE_PATHS = [
  "/",
  "/stay",
  "/packages",
  "/gallery",
  "/testimonials",
  "/explore-the-coast",
  "/book",
  "/contact",
  "/admin",
] as const;

export function revalidateSiteCaches(tags: string[], extraPaths: string[] = []): void {
  const uniqueTags = new Set(tags);
  // Media and gallery share items inside getGalleryImages(), so keep both invalidated together
  if (uniqueTags.has("media")) uniqueTags.add("gallery");
  if (uniqueTags.has("gallery")) uniqueTags.add("media");

  for (const tag of uniqueTags) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch {
      // Ignore outside Next.js request lifecycle (e.g. CLI verification scripts)
    }
  }

  try {
    revalidatePath("/", "layout");
  } catch {
    // Ignore outside Next.js request lifecycle
  }

  const uniquePaths = new Set([...PUBLIC_REVALIDATE_PATHS, ...extraPaths]);
  for (const p of uniquePaths) {
    try {
      revalidatePath(p);
    } catch {
      // Ignore outside Next.js request lifecycle
    }
  }
}

export function dbNotConfiguredResponse() {
  return NextResponse.json(
    {
      error:
        "PostgreSQL database is not configured yet. Please set DATABASE_URL and run database migrations.",
    },
    { status: 503 }
  );
}

export async function requireAdminApi(): Promise<
  | { ok: true; username: string }
  | { ok: false; response: NextResponse }
> {
  const session = await getAdminSession();
  if (!session.authenticated || !session.username) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unauthorized. Please sign in as the property owner." },
        { status: 401 }
      ),
    };
  }
  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      response: dbNotConfiguredResponse(),
    };
  }
  return { ok: true, username: session.username };
}

export function parsePositiveIntId(raw: string): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

