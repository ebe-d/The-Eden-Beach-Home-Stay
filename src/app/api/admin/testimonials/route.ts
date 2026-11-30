import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/api-helpers";
import { getAdminTestimonials } from "@/lib/data";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const testimonials = await getAdminTestimonials();
  return NextResponse.json({ ok: true, testimonials });
}
