import crypto from 'node:crypto';
import { createClient, User } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

export interface AuthContext {
  user: User;
  token: string;
}

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return { url, anonKey };
}

/**
 * Creates a request-scoped Supabase client acting as the authenticated user
 * so Row Level Security (RLS) applies automatically.
 */
export function createUserScopedSupabase(token: string) {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) {
    throw new Error('Supabase environment variables are not configured');
  }

  return createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      headers: { Authorization: `Bearer ${token}` },
    },
  });
}

/**
 * Creates a privileged Supabase Admin client (server-only).
 * Returns null if SUPABASE_SERVICE_ROLE_KEY is missing.
 */
export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * Constant-time string comparison via fixed-length SHA-256 digests.
 */
export function secureStringEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

/**
 * Checks whether an email matches the server-configured ADMIN_EMAIL.
 */
export function isConfiguredAdminEmail(email?: string | null): boolean {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail || !email) return false;
  return secureStringEqual(email.trim().toLowerCase(), adminEmail);
}

/**
 * Verifies the Bearer JWT on an incoming API request.
 * Returns either { auth } or a ready-to-return 401/500 NextResponse.
 */
export async function authenticateRequest(
  request: Request
): Promise<{ auth: AuthContext; errorResponse?: never } | { auth?: never; errorResponse: NextResponse }> {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      ),
    };
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length > 4096) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Invalid authorization token' },
        { status: 401 }
      ),
    };
  }

  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) {
    console.error('Supabase env configuration missing in route handler');
    return {
      errorResponse: NextResponse.json(
        { error: 'Server configuration error' },
        { status: 500 }
      ),
    };
  }

  try {
    const client = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const {
      data: { user },
      error,
    } = await client.auth.getUser(token);

    if (error || !user) {
      return {
        errorResponse: NextResponse.json(
          { error: 'Invalid or expired session' },
          { status: 401 }
        ),
      };
    }

    return { auth: { user, token } };
  } catch {
    return {
      errorResponse: NextResponse.json(
        { error: 'Authentication verification failed' },
        { status: 401 }
      ),
    };
  }
}