import { NextResponse } from 'next/server';

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Sliding/fixed-window rate limiter.
 * Supports Upstash Redis REST when UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN
 * are configured for multi-instance deployments, with a bounded in-memory fallback
 * for single-instance / local development.
 */
const MAX_LOCAL_BUCKETS = 10_000;
const localBuckets = new Map<string, Bucket>();

function pruneIfNeeded(now: number) {
  if (localBuckets.size < MAX_LOCAL_BUCKETS) return;
  for (const [key, bucket] of localBuckets) {
    if (now > bucket.resetAt) {
      localBuckets.delete(key);
    }
  }
  if (localBuckets.size >= MAX_LOCAL_BUCKETS) {
    const oldestKey = localBuckets.keys().next().value;
    if (oldestKey) localBuckets.delete(oldestKey);
  }
}

async function checkUpstashLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<boolean | null> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken) return null;

  try {
    const res = await fetch(`${redisUrl}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redisToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, windowSeconds, 'NX'],
      ]),
      signal: AbortSignal.timeout(1500),
    });

    if (!res.ok) return null;
    const results = (await res.json()) as Array<{ result?: number }>;
    const count = Number(results?.[0]?.result ?? 1);
    return count <= limit;
  } catch {
    return null;
  }
}

export async function enforceRateLimit(options: {
  key: string;
  limit: number;
  windowSeconds: number;
}): Promise<NextResponse | null> {
  const { key, limit, windowSeconds } = options;

  const distributedAllowed = await checkUpstashLimit(key, limit, windowSeconds);
  if (distributedAllowed !== null) {
    if (!distributedAllowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Please wait a moment and try again.' },
        { status: 429, headers: { 'Retry-After': String(windowSeconds) } }
      );
    }
    return null;
  }

  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  pruneIfNeeded(now);

  const existing = localBuckets.get(key);
  if (!existing || now > existing.resetAt) {
    localBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }

  if (existing.count >= limit) {
    const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return NextResponse.json(
      { error: 'Rate limit exceeded. Please wait a moment and try again.' },
      { status: 429, headers: { 'Retry-After': String(retryAfter) } }
    );
  }

  existing.count += 1;
  return null;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}