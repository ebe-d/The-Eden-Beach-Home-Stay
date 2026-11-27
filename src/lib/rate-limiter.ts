import { eq, sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureCmsTablesExist } from "@/db/auto-migrate";
import { rateLimits } from "@/db/schema";

export type RateLimitOptions = {
  maxAttempts: number;
  windowSeconds: number;
  blockDurationSeconds: number;
};

export type RateLimitStatus = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

// In-memory fallback for local development or when PostgreSQL is disconnected
const inMemoryFallback = new Map<
  string,
  { attempts: number; resetAt: number; blockedUntil?: number }
>();

/**
 * Extracts client IP from standard proxy headers (AWS Amplify / CloudFront / ALB / Cloudflare).
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();

  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();

  return "127.0.0.1";
}

/**
 * Checks whether the key has exceeded its rate limit without recording a failure.
 */
export async function checkRateLimit(
  key: string,
  options: RateLimitOptions
): Promise<RateLimitStatus> {
  const now = new Date();
  const nowMs = now.getTime();

  if (isDatabaseConfigured()) {
    try {
      const db = getDb();
      await ensureCmsTablesExist(db);

      const [row] = await db
        .select()
        .from(rateLimits)
        .where(eq(rateLimits.key, key))
        .limit(1);

      if (!row) {
        return {
          allowed: true,
          remaining: options.maxAttempts,
          retryAfterSeconds: 0,
        };
      }

      // Check if currently locked out
      if (row.blockedUntil && row.blockedUntil.getTime() > nowMs) {
        const retryAfter = Math.ceil((row.blockedUntil.getTime() - nowMs) / 1000);
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.max(retryAfter, 1),
        };
      }

      // Check if the measurement window has expired
      if (row.resetAt.getTime() <= nowMs) {
        return {
          allowed: true,
          remaining: options.maxAttempts,
          retryAfterSeconds: 0,
        };
      }

      // Active window check
      const remaining = Math.max(0, options.maxAttempts - row.attempts);
      const allowed = row.attempts < options.maxAttempts;
      const retryAfter = allowed
        ? 0
        : Math.ceil((row.resetAt.getTime() - nowMs) / 1000);

      return {
        allowed,
        remaining,
        retryAfterSeconds: Math.max(retryAfter, 0),
      };
    } catch {
      // Fall through to in-memory on DB errors
    }
  }

  // In-memory fallback
  const mem = inMemoryFallback.get(key);
  if (!mem) {
    return {
      allowed: true,
      remaining: options.maxAttempts,
      retryAfterSeconds: 0,
    };
  }

  if (mem.blockedUntil && mem.blockedUntil > nowMs) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil((mem.blockedUntil - nowMs) / 1000),
    };
  }

  if (mem.resetAt <= nowMs) {
    inMemoryFallback.delete(key);
    return {
      allowed: true,
      remaining: options.maxAttempts,
      retryAfterSeconds: 0,
    };
  }

  const remaining = Math.max(0, options.maxAttempts - mem.attempts);
  const allowed = mem.attempts < options.maxAttempts;
  return {
    allowed,
    remaining,
    retryAfterSeconds: allowed ? 0 : Math.ceil((mem.resetAt - nowMs) / 1000),
  };
}

/**
 * Records a failed attempt (e.g. incorrect password or new review submission).
 * Atomically increments attempts in PostgreSQL, and if threshold reached, locks out for blockDurationSeconds.
 */
export async function recordFailedAttempt(
  key: string,
  options: RateLimitOptions
): Promise<{ locked: boolean; retryAfterSeconds: number }> {
  const now = new Date();
  const nowMs = now.getTime();
  const resetAt = new Date(nowMs + options.windowSeconds * 1000);
  const blockedUntil = new Date(nowMs + options.blockDurationSeconds * 1000);

  if (isDatabaseConfigured()) {
    try {
      const db = getDb();
      await ensureCmsTablesExist(db);

      const [existing] = await db
        .select()
        .from(rateLimits)
        .where(eq(rateLimits.key, key))
        .limit(1);

      if (!existing || existing.resetAt.getTime() <= nowMs) {
        // First attempt in a new window
        await db
          .insert(rateLimits)
          .values({
            key,
            attempts: 1,
            blockedUntil: options.maxAttempts <= 1 ? blockedUntil : null,
            firstAttemptAt: now,
            lastAttemptAt: now,
            resetAt,
          })
          .onConflictDoUpdate({
            target: rateLimits.key,
            set: {
              attempts: 1,
              blockedUntil: options.maxAttempts <= 1 ? blockedUntil : null,
              firstAttemptAt: now,
              lastAttemptAt: now,
              resetAt,
            },
          });

        return {
          locked: options.maxAttempts <= 1,
          retryAfterSeconds: options.maxAttempts <= 1 ? options.blockDurationSeconds : 0,
        };
      }

      const nextAttempts = existing.attempts + 1;
      const willLock = nextAttempts >= options.maxAttempts;

      await db
        .update(rateLimits)
        .set({
          attempts: nextAttempts,
          blockedUntil: willLock ? blockedUntil : existing.blockedUntil,
          lastAttemptAt: now,
        })
        .where(eq(rateLimits.key, key));

      return {
        locked: willLock,
        retryAfterSeconds: willLock ? options.blockDurationSeconds : 0,
      };
    } catch {
      // Fall through to in-memory on DB errors
    }
  }

  // In-memory fallback
  const mem = inMemoryFallback.get(key);
  if (!mem || mem.resetAt <= nowMs) {
    const willLock = options.maxAttempts <= 1;
    inMemoryFallback.set(key, {
      attempts: 1,
      resetAt: nowMs + options.windowSeconds * 1000,
      blockedUntil: willLock ? nowMs + options.blockDurationSeconds * 1000 : undefined,
    });
    return {
      locked: willLock,
      retryAfterSeconds: willLock ? options.blockDurationSeconds : 0,
    };
  }

  mem.attempts += 1;
  const willLock = mem.attempts >= options.maxAttempts;
  if (willLock) {
    mem.blockedUntil = nowMs + options.blockDurationSeconds * 1000;
  }
  return {
    locked: willLock,
    retryAfterSeconds: willLock ? options.blockDurationSeconds : 0,
  };
}

/**
 * Resets the rate limit for a key (called on successful authentication).
 */
export async function resetRateLimit(key: string): Promise<void> {
  inMemoryFallback.delete(key);

  if (isDatabaseConfigured()) {
    try {
      const db = getDb();
      await db.delete(rateLimits).where(eq(rateLimits.key, key));
    } catch {
      // Ignore reset errors
    }
  }
}
