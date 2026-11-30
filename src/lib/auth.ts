import crypto from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { adminUsers } from "@/db/schema";
import { resolveEnvOrSecret } from "./env-config";

export const ADMIN_COOKIE_NAME = "eden_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

// Rate-limiting / brute-force tracker for login attempts
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

type FailedAttempt = {
  count: number;
  lockedUntil?: number;
};

const failedLoginTracker = new Map<string, FailedAttempt>();

export function checkLoginRateLimit(identifier: string): {
  allowed: boolean;
  retryAfterSeconds?: number;
  attemptsLeft: number;
} {
  const key = identifier.trim().toLowerCase();
  const now = Date.now();
  const record = failedLoginTracker.get(key);

  if (!record) {
    return { allowed: true, attemptsLeft: MAX_FAILED_ATTEMPTS };
  }

  if (record.lockedUntil && record.lockedUntil > now) {
    const retryAfterSeconds = Math.ceil((record.lockedUntil - now) / 1000);
    return { allowed: false, retryAfterSeconds, attemptsLeft: 0 };
  }

  if (record.lockedUntil && record.lockedUntil <= now) {
    failedLoginTracker.delete(key);
    return { allowed: true, attemptsLeft: MAX_FAILED_ATTEMPTS };
  }

  const attemptsLeft = Math.max(0, MAX_FAILED_ATTEMPTS - record.count);
  return { allowed: true, attemptsLeft };
}

export function recordFailedLogin(identifier: string): {
  locked: boolean;
  attemptsLeft: number;
  retryAfterSeconds?: number;
} {
  const key = identifier.trim().toLowerCase();
  const now = Date.now();
  const record = failedLoginTracker.get(key) || { count: 0 };
  record.count += 1;

  if (record.count >= MAX_FAILED_ATTEMPTS) {
    record.lockedUntil = now + LOCKOUT_DURATION_MS;
    failedLoginTracker.set(key, record);
    return {
      locked: true,
      attemptsLeft: 0,
      retryAfterSeconds: Math.ceil(LOCKOUT_DURATION_MS / 1000),
    };
  }

  failedLoginTracker.set(key, record);
  return {
    locked: false,
    attemptsLeft: MAX_FAILED_ATTEMPTS - record.count,
  };
}

export function resetFailedLogin(identifier: string): void {
  const key = identifier.trim().toLowerCase();
  failedLoginTracker.delete(key);
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function isValidScryptHash(storedHash: string): boolean {
  const parts = storedHash.trim().split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hexDigest] = parts;
  return Boolean(
    salt &&
    hexDigest &&
    /^[0-9a-f]+$/i.test(salt) &&
    /^[0-9a-f]+$/i.test(hexDigest) &&
    hexDigest.length % 2 === 0 &&
    hexDigest.length >= 64
  );
}

export function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  const trimmed = storedHash.trim();
  if (!isValidScryptHash(trimmed)) return false;
  const [, salt, hexDigest] = trimmed.split(":");
  const expected = Buffer.from(hexDigest, "hex");
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function shouldUseSecureCookie(request: Request): boolean {
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto) {
    return forwardedProto === "https";
  }
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return process.env.NODE_ENV === "production";
  }
}

function resolveAuthConfig(key: string): string | undefined {
  return resolveEnvOrSecret(key);
}

function getSessionSecret(): string | null {
  const secret = resolveAuthConfig("ADMIN_SESSION_SECRET")?.trim();
  if (secret && secret.length >= 16) return secret;
  // Fallback safely to a deterministic session secret derived from credentials if hosting provider strips ADMIN_SESSION_SECRET
  const fallbackSource =
    resolveAuthConfig("ADMIN_PASSWORD_HASH") ||
    resolveAuthConfig("ADMIN_PASSWORD") ||
    resolveAuthConfig("DATABASE_URL");
  if (fallbackSource && fallbackSource.length >= 8) {
    return crypto.createHash("sha256").update(`eden_admin_session_${fallbackSource}`).digest("hex");
  }
  return null;
}

export function isAdminAuthConfigured(): {
  configured: boolean;
  reason?: string;
} {
  if (!getSessionSecret()) {
    return {
      configured: false,
      reason:
        "ADMIN_SESSION_SECRET is missing or too short (minimum 16 characters) in environment variables.",
    };
  }
  const envHash = resolveAuthConfig("ADMIN_PASSWORD_HASH")?.trim();
  const hasValidEnvHash = Boolean(envHash && isValidScryptHash(envHash));
  const hasEnvPassword = Boolean(resolveAuthConfig("ADMIN_PASSWORD")?.length);

  if (envHash && !hasValidEnvHash && !hasEnvPassword && !isDatabaseConfigured()) {
    return {
      configured: false,
      reason:
        'ADMIN_PASSWORD_HASH must use scrypt format (run "npm run admin:hash -- your-password"), or clear it and set ADMIN_PASSWORD.',
    };
  }

  if (!hasValidEnvHash && !hasEnvPassword && !isDatabaseConfigured()) {
    return {
      configured: false,
      reason:
        "Set ADMIN_PASSWORD_HASH or ADMIN_PASSWORD (and DATABASE_URL) in environment variables.",
    };
  }
  return { configured: true };
}

export async function verifyAdminCredentials(
  username: string,
  password: string
): Promise<{ ok: boolean; reason?: string }> {
  const authStatus = isAdminAuthConfigured();
  if (!authStatus.configured) {
    return { ok: false, reason: authStatus.reason };
  }

  const normalizedInput = username.trim().toLowerCase();

  // Never permit legacy hardcoded default credentials
  if (password === "12345678") {
    return { ok: false, reason: "Invalid username or password." };
  }

  // 1. Check AWS Secret / Environment-configured owner credentials first so rotating AWS Secrets takes immediate effect
  const envUsername = (resolveAuthConfig("ADMIN_USERNAME")?.trim() || "owner").toLowerCase();
  const envHash = resolveAuthConfig("ADMIN_PASSWORD_HASH")?.trim();
  const envPass = resolveAuthConfig("ADMIN_PASSWORD");
  const hasValidEnvHash = Boolean(envHash && isValidScryptHash(envHash));
  const hasEnvPassword = Boolean(envPass && envPass.length > 0);

  if (safeStringEqual(normalizedInput, envUsername) && (hasValidEnvHash || hasEnvPassword)) {
    if (hasValidEnvHash && envHash) {
      return verifyPasswordScrypt(password, envHash)
        ? { ok: true }
        : { ok: false, reason: "Invalid username or password." };
    }
    if (hasEnvPassword && envPass) {
      return safeStringEqual(password, envPass)
        ? { ok: true }
        : { ok: false, reason: "Invalid username or password." };
    }
  }

  // 2. Fallback to PostgreSQL admin_users table when env/AWS credentials are not overriding this username
  if (isDatabaseConfigured()) {
    try {
      const db = getDb();
      const [user] = await db
        .select()
        .from(adminUsers)
        .where(eq(adminUsers.username, normalizedInput))
        .limit(1);
      if (user && verifyPasswordScrypt(password, user.passwordHash)) {
        return { ok: true };
      }
    } catch {
      // Table may not be migrated yet; fall through to configuration checks
    }
  }

  if (envHash && !isValidScryptHash(envHash) && !(envPass && envPass.length > 0)) {
    return {
      ok: false,
      reason:
        'ADMIN_PASSWORD_HASH is not in scrypt format ("scrypt:..."). Generate one with `npm run admin:hash -- "your-password"` or clear it and set ADMIN_PASSWORD.',
    };
  }

  return { ok: false, reason: "Invalid username or password." };
}

function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createSessionToken(username: string, sessionVersion = 1): string {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET is not configured.");
  }
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = Buffer.from(
    JSON.stringify({ sub: username.trim().toLowerCase(), v: sessionVersion, exp })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): {
  valid: boolean;
  username?: string;
  sessionVersion?: number;
} {
  if (!token) return { valid: false };
  const secret = getSessionSecret();
  if (!secret) return { valid: false };

  const parts = token.split(".");
  if (parts.length !== 2) return { valid: false };
  const [payload, sig] = parts;
  if (!payload || !sig) return { valid: false };

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  if (!safeStringEqual(sig, expectedSig)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { sub?: string; exp?: number; v?: number };
    if (!parsed.sub || typeof parsed.exp !== "number") {
      return { valid: false };
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return { valid: false };
    }
    return { valid: true, username: parsed.sub, sessionVersion: parsed.v ?? 1 };
  } catch {
    return { valid: false };
  }
}

export async function getAdminSession(): Promise<{
  authenticated: boolean;
  username?: string;
}> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const verified = verifySessionToken(token);
  if (!verified.valid || !verified.username) {
    return { authenticated: false };
  }

  // If PostgreSQL is configured, verify that sessionVersion matches active DB user
  if (isDatabaseConfigured()) {
    try {
      const db = getDb();
      const [user] = await db
        .select()
        .from(adminUsers)
        .where(eq(adminUsers.username, verified.username.toLowerCase()))
        .limit(1);

      // If record exists and has sessionVersion, invalidate session if versions mismatch
      if (user && typeof user.sessionVersion === "number") {
        if (verified.sessionVersion !== undefined && user.sessionVersion !== verified.sessionVersion) {
          return { authenticated: false };
        }
        return { authenticated: true, username: user.username };
      }
    } catch {
      // Fallback gracefully if database table not yet populated
    }
  }

  return { authenticated: true, username: verified.username };
}

export async function updateOwnerCredentials(
  currentUsername: string,
  currentPassword: string,
  newUsername?: string,
  newPassword?: string
): Promise<{
  ok: boolean;
  reason?: string;
  updatedUsername?: string;
  newToken?: string;
}> {
  // 1. Verify current credentials strictly
  const currentVerification = await verifyAdminCredentials(
    currentUsername,
    currentPassword
  );
  if (!currentVerification.ok) {
    return { ok: false, reason: "Current password does not match." };
  }

  if (newPassword && newPassword === "12345678") {
    return { ok: false, reason: "That default password is blocked for security. Choose a unique password." };
  }

  const envUsername = (resolveAuthConfig("ADMIN_USERNAME")?.trim() || "owner").toLowerCase();
  const envHash = resolveAuthConfig("ADMIN_PASSWORD_HASH")?.trim();
  const envPass = resolveAuthConfig("ADMIN_PASSWORD");
  const isEnvControlled =
    currentUsername.toLowerCase() === envUsername &&
    (Boolean(envHash && isValidScryptHash(envHash)) || Boolean(envPass && envPass.length > 0));
  if (isEnvControlled && newPassword && newPassword.length > 0) {
    return {
      ok: false,
      reason:
        "Owner password is controlled by your AWS Secret / environment variable (ADMIN_PASSWORD or ADMIN_PASSWORD_HASH). Update it in AWS Amplify Secrets or .env.local and redeploy.",
    };
  }

  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      reason: "PostgreSQL database is required to store updated owner credentials.",
    };
  }

  const db = getDb();
  const targetUsername = (newUsername?.trim() || currentUsername).trim();
  if (targetUsername.length < 2) {
    return { ok: false, reason: "Username must be at least 2 characters long." };
  }

  let targetHash: string | undefined;
  if (newPassword && newPassword.length > 0) {
    if (newPassword.length < 12) {
      return { ok: false, reason: "New password must be at least 12 characters long." };
    }
    targetHash = hashPasswordScrypt(newPassword);
  }

  try {
    // Check if user exists in admin_users table
    const [existingUser] = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.username, currentUsername.toLowerCase()))
      .limit(1);

    const nextSessionVersion = ((existingUser?.sessionVersion ?? 1) + 1);

    if (existingUser) {
      await db
        .update(adminUsers)
        .set({
          username: targetUsername.toLowerCase(),
          passwordHash: targetHash || existingUser.passwordHash,
          sessionVersion: nextSessionVersion,
          updatedAt: new Date(),
        })
        .where(eq(adminUsers.id, existingUser.id));
    } else {
      // First time saving owner to PostgreSQL from environment credentials
      const envHash = process.env.ADMIN_PASSWORD_HASH?.trim();
      const initialHash = targetHash || (envHash && isValidScryptHash(envHash) ? envHash : hashPasswordScrypt(currentPassword));
      await db.insert(adminUsers).values({
        username: targetUsername.toLowerCase(),
        passwordHash: initialHash,
        sessionVersion: nextSessionVersion,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    // Generate fresh session token with incremented sessionVersion (invalidates all other sessions)
    const newToken = createSessionToken(targetUsername, nextSessionVersion);
    return {
      ok: true,
      updatedUsername: targetUsername,
      newToken,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : "Failed to update credentials in database.",
    };
  }
}

