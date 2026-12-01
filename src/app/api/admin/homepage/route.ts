import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { homepageContent } from "@/db/schema";
import { requireAdminApi, revalidateSiteCaches } from "@/lib/api-helpers";
import {
  CACHE_TAGS,
  ensurePublishedSnapshotExists,
  readHomepageContentUncached,
  upsertPublishedSnapshot,
} from "@/lib/data";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const content = await readHomepageContentUncached();
  return NextResponse.json({ content });
}

export async function PUT(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const shouldPublish = body.publish !== false;
    const db = getDb();
    await ensureCmsTablesExist(db);

    if (!shouldPublish) {
      await ensurePublishedSnapshotExists("homepage", readHomepageContentUncached);
    }

    const rawSection = body.accommodationSection;
    const accommodationSectionJson =
      rawSection && typeof rawSection === "object"
        ? {
            eyebrow: String(rawSection.eyebrow ?? "Stay & Meal Plans").trim() || "Stay & Meal Plans",
            heading:
              String(rawSection.heading ?? "Tailored Accommodation Options").trim() ||
              "Tailored Accommodation Options",
            buttonText:
              String(rawSection.buttonText ?? "View Meal Options").trim() || "View Meal Options",
            buttonHref: String(rawSection.buttonHref ?? "/packages").trim() || "/packages",
          }
        : undefined;

    const values = {
      heroTitle: body.heroTitle,
      heroSubtitle: body.heroSubtitle,
      heroImageUrl: body.heroImageUrl,
      heroSlidesJson: Array.isArray(body.heroSlides) ? body.heroSlides : [],
      welcomeHeading: body.welcomeHeading,
      welcomeText: body.welcomeText,
      welcomeImagesJson: Array.isArray(body.welcomeImages) ? body.welcomeImages : [],
      experiencesJson: Array.isArray(body.experiences) ? body.experiences : [],
      sectionsVisibilityJson: body.sectionsVisibility || {
        hero: true,
        welcome: true,
        rooms: true,
        facilities: true,
        experiences: true,
        gallery: true,
        coast: true,
        enquiry: true,
      },
      ...(accommodationSectionJson ? { accommodationSectionJson } : {}),
      isPublished: shouldPublish,
      updatedAt: new Date(),
    };

    const existing = await db
      .select({ id: homepageContent.id })
      .from(homepageContent)
      .where(eq(homepageContent.id, 1))
      .limit(1);

    if (existing.length === 0) {
      await db.insert(homepageContent).values({ id: 1, ...values });
    } else {
      await db.update(homepageContent).set(values).where(eq(homepageContent.id, 1));
    }

    const content = await readHomepageContentUncached();
    if (shouldPublish) {
      await upsertPublishedSnapshot("homepage", content);
      revalidateSiteCaches([CACHE_TAGS.homepage], ["/"]);
    }

    return NextResponse.json({ success: true, content, published: shouldPublish });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update homepage content.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
