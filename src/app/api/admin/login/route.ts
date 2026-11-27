import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN_COOKIE_NAME,
  createSessionToken,
  shouldUseSecureCookie,
  verifyAdminCredentials,
} from "@/lib/auth";
import {
  checkRateLimit,
  getClientIp,
  recordFailedAttempt,
  resetRateLimit,
} from "@/lib/rate-limiter";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required."),
  password: z.string().min(1, "Password is required."),
});

const LOGIN_RATE_LIMIT_OPTIONS = {
  maxAttempts: 5,
  windowSeconds: 15 * 60, // 15-minute rolling window
  blockDurationSeconds: 15 * 60, // 15-minute lockout on 5 consecutive failures
};

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Username and password required." },
      { status: 400 }
    );
  }

  const clientIp = getClientIp(request);
  const normalizedUser = parsed.data.username.toLowerCase();
  const ipKey = `login:ip:${clientIp}`;
  const userKey = `login:user:${normalizedUser}`;

  // Server-side check across Lambda instances (PostgreSQL-backed)
  const [ipCheck, userCheck] = await Promise.all([
    checkRateLimit(ipKey, LOGIN_RATE_LIMIT_OPTIONS),
    checkRateLimit(userKey, LOGIN_RATE_LIMIT_OPTIONS),
  ]);

  if (!ipCheck.allowed || !userCheck.allowed) {
    const retryAfter = Math.max(
      ipCheck.retryAfterSeconds,
      userCheck.retryAfterSeconds,
      60
    );
    const minutes = Math.ceil(retryAfter / 60);
    return NextResponse.json(
      {
        error: `Too many failed login attempts. For security, your account or IP is temporarily locked. Please try again in ${minutes} minute${minutes > 1 ? "s" : ""}.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfter) },
      }
    );
  }

  const verification = await verifyAdminCredentials(
    parsed.data.username,
    parsed.data.password
  );

  if (!verification.ok) {
    const [ipFail, userFail] = await Promise.all([
      recordFailedAttempt(ipKey, LOGIN_RATE_LIMIT_OPTIONS),
      recordFailedAttempt(userKey, LOGIN_RATE_LIMIT_OPTIONS),
    ]);

    const isLocked = ipFail.locked || userFail.locked;
    const msg = isLocked
      ? "Too many failed login attempts. Access is locked for 15 minutes."
      : verification.reason || "Invalid credentials.";
    return NextResponse.json({ error: msg }, { status: 401 });
  }

  // Successful login clears any recorded failed attempts
  await Promise.all([
    resetRateLimit(ipKey),
    resetRateLimit(userKey),
  ]);

  const token = createSessionToken(parsed.data.username);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(request),
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return response;
}
