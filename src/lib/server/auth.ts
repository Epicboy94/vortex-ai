import crypto from 'node:crypto';
import { createClient, User } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

export interface AuthContext {
  user: User;
  token: string;
}

function getSupabaseEnv() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}

export function createUserScopedSupabase(token: string) {
  const { url, anonKey } = getSupabaseEnv();
  if (!url || !anonKey) {
    throw new Error('Supabase environment variables are not configured');
  }

  return createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function secureStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function isConfiguredAdminEmail(email?: string | null): boolean {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail || !email) return false;
  return secureStringEqual(email.trim().toLowerCase(), adminEmail);
}

export async function authenticateRequest(
  request: Request
): Promise<{ auth: AuthContext; errorResponse?: never } | { auth?: never; errorResponse: NextResponse }> {
  const header = request.headers.get('authorization');
  if (!header || !header.startsWith('Bearer ')) {
    return {
      errorResponse: NextResponse.json({ error: 'Authentication required' }, { status: 401 }),
    };
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token || token.length > 4096) {
    return {
      errorResponse: NextResponse.json({ error: 'Invalid authorization token' }, { status: 401 }),
    };
  }

  const { url, anonKey } = getSupabaseEnv();
  if (!url || !anonKey) {
    console.error('Missing Supabase env config');
    return {
      errorResponse: NextResponse.json({ error: 'Server configuration error' }, { status: 500 }),
    };
  }

  try {
    const sb = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: { user }, error } = await sb.auth.getUser(token);

    if (error || !user) {
      return {
        errorResponse: NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 }),
      };
    }

    return { auth: { user, token } };
  } catch {
    return {
      errorResponse: NextResponse.json({ error: 'Authentication verification failed' }, { status: 401 }),
    };
  }
}