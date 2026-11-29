import { NextResponse } from 'next/server';

interface Bucket {
  count: number;
  resetAt: number;
}

// Use Upstash Redis when configured for multi-instance deploys; otherwise fall back to a bounded Map.
const MAX_BUCKETS = 10_000;
const buckets = new Map<string, Bucket>();

function evictExpired(now: number) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [k, v] of buckets) {
    if (now > v.resetAt) buckets.delete(k);
  }
  if (buckets.size >= MAX_BUCKETS) {
    const oldest = buckets.keys().next().value;
    if (oldest) buckets.delete(oldest);
  }
}

async function checkRedisLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<boolean | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  try {
    const res = await fetch(`${url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, windowSeconds, 'NX'],
      ]),
      signal: AbortSignal.timeout(1500),
    });

    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ result?: number }>;
    return Number(rows?.[0]?.result ?? 1) <= limit;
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

  const redisAllowed = await checkRedisLimit(key, limit, windowSeconds);
  if (redisAllowed !== null) {
    if (!redisAllowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Please wait a moment and try again.' },
        { status: 429, headers: { 'Retry-After': String(windowSeconds) } }
      );
    }
    return null;
  }

  const now = Date.now();
  evictExpired(now);

  const entry = buckets.get(key);
  if (!entry || now > entry.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return null;
  }

  if (entry.count >= limit) {
    const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return NextResponse.json(
      { error: 'Rate limit exceeded. Please wait a moment and try again.' },
      { status: 429, headers: { 'Retry-After': String(retryAfter) } }
    );
  }

  entry.count += 1;
  return null;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}