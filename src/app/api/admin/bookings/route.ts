import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { BOOKING_PAYMENT_STATUSES, bookings } from "@/db/schema";
import { parsePositiveIntId, requireAdminApi } from "@/lib/api-helpers";
import { getAdminBookings } from "@/lib/data";

const bookingPatchSchema = z.object({
  id: z.coerce.number().int().positive(),
  paymentStatus: z.enum(BOOKING_PAYMENT_STATUSES),
});

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const list = await getAdminBookings();
  return NextResponse.json({ ok: true, bookings: list });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = bookingPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid booking update." },
      { status: 400 }
    );
  }

  const bookingId = parsePositiveIntId(String(parsed.data.id));
  if (!bookingId) {
    return NextResponse.json({ error: "Invalid booking ID." }, { status: 400 });
  }

  const db = getDb();
  await ensureCmsTablesExist(db);

  const [updated] = await db
    .update(bookings)
    .set({
      paymentStatus: parsed.data.paymentStatus,
      updatedAt: new Date(),
    })
    .where(eq(bookings.id, bookingId))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    booking: {
      ...updated,
      expiresAt: updated.expiresAt.toISOString(),
      paidAt: updated.paidAt ? updated.paidAt.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    },
  });
}
