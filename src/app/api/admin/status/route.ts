import { NextResponse } from 'next/server';
import { authenticateRequest, isConfiguredAdminEmail } from '@/lib/server/auth';

export async function GET(request: Request) {
  const { auth, errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;

  return NextResponse.json({
    isAdmin: isConfiguredAdminEmail(auth.user.email),
  });
}