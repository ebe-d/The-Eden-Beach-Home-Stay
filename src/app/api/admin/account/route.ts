import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN_COOKIE_NAME,
  shouldUseSecureCookie,
  updateOwnerCredentials,
} from "@/lib/auth";
import { requireAdminApi } from "@/lib/api-helpers";

const accountUpdateSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required."),
    newUsername: z
      .string()
      .trim()
      .min(2, "Username must be at least 2 characters.")
      .max(50, "Username too long.")
      .optional()
      .or(z.literal("")),
    newPassword: z
      .string()
      .min(12, "New password must be at least 12 characters.")
      .optional()
      .or(z.literal("")),
    confirmPassword: z.string().optional().or(z.literal("")),
  })
  .refine(
    (data) => {
      if (data.newPassword && data.newPassword.length > 0) {
        return Boolean(data.confirmPassword && data.newPassword === data.confirmPassword);
      }
      return true;
    },
    {
      message: "New password and confirmation password must match.",
      path: ["confirmPassword"],
    }
  );

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = accountUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed." },
      { status: 400 }
    );
  }

  const { currentPassword, newUsername, newPassword } = parsed.data;

  // Make sure at least username or password is being changed
  if (!newUsername && !newPassword) {
    return NextResponse.json(
      { error: "Provide a new username or a new password to update." },
      { status: 400 }
    );
  }

  const result = await updateOwnerCredentials(
    auth.username,
    currentPassword,
    newUsername || undefined,
    newPassword || undefined
  );

  if (!result.ok || !result.newToken) {
    return NextResponse.json(
      { error: result.reason || "Could not update credentials." },
      { status: 400 }
    );
  }

  const response = NextResponse.json({
    ok: true,
    username: result.updatedUsername,
    message: "Owner credentials securely updated.",
  });

  // Re-issue cookie with refreshed session version so this session stays active while all previous sessions are invalidated
  response.cookies.set(ADMIN_COOKIE_NAME, result.newToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(request),
    path: "/",
    maxAge: 60 * 60 * 12,
  });

  return response;
}
