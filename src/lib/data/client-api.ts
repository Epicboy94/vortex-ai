import { supabase } from '@/lib/supabase';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Authenticated HTTP client seam for calling Next.js API routes.
 * Attaches the active Supabase bearer token and throws structured ApiErrors.
 */
export async function authedRequest<TResponse>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'DELETE'; body?: unknown } = {}
): Promise<TResponse> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new ApiError('Your session has expired. Please sign in again.', 401, 'UNAUTHENTICATED');
  }

  const method = options.method ?? (options.body !== undefined ? 'POST' : 'GET');
  const headers: Record<string, string> = {
    Authorization: `Bearer ${session.access_token}`,
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(path, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      (typeof payload?.error === 'string' && payload.error) ||
      payload?.error?.message ||
      `Request failed (${response.status})`;
    throw new ApiError(message, response.status, payload?.error?.code);
  }

  return payload as TResponse;
}