import { NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { query, verifySessionToken } from '@/lib/db';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const globalForRateLimit = globalThis as unknown as {
  rateLimitStore?: Map<string, RateLimitBucket>;
};

function getRateLimitStore(): Map<string, RateLimitBucket> {
  if (!globalForRateLimit.rateLimitStore) {
    globalForRateLimit.rateLimitStore = new Map();
  }
  return globalForRateLimit.rateLimitStore;
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return req.headers.get('x-real-ip')?.trim() || '127.0.0.1';
}

/**
 * Fixed-window rate limiter to mitigate brute-force and automated abuse.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const store = getRateLimitStore();
  const now = Date.now();

  // Periodically prune expired buckets
  if (store.size > 2000) {
    for (const [k, v] of store.entries()) {
      if (v.resetAt <= now) store.delete(k);
    }
  }

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Extracts and verifies the authenticated user strictly from the signed
 * HTTP-only session cookie or a signed Bearer token.
 */
export async function getAuthenticatedUserId(req: NextRequest): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get('uzhavar_session')?.value;
  if (token) {
    const verified = verifySessionToken(token);
    if (verified) return verified;
  }

  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const verified = verifySessionToken(authHeader.substring(7).trim());
    if (verified) return verified;
  }

  return null;
}

/**
 * Resolves a batch UUID or human-readable batch_id only if it belongs to userId.
 */
export async function resolveOwnedBatchId(
  idOrBatchId: string,
  userId: string
): Promise<string | null> {
  const rows = await query<{ id: string }>(
    `SELECT id FROM crop_batches WHERE (id = $1 OR batch_id = $1) AND user_id = $2 LIMIT 1`,
    [idOrBatchId, userId]
  );
  return rows.length > 0 ? rows[0].id : null;
}

export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim().slice(0, maxLength);
}

export function isValidEmail(email: string): boolean {
  if (email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
