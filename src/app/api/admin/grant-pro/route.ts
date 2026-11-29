import { NextResponse } from 'next/server';
import {
  authenticateRequest,
  getSupabaseAdmin,
  isConfiguredAdminEmail,
  secureStringEqual,
} from '@/lib/server/auth';
import { enforceRateLimit, getClientIp } from '@/lib/server/rate-limit';
import {
  parseJsonBody,
  RequestValidationError,
  validateEmailAddress,
  validationErrorResponse,
} from '@/lib/server/validation';

export async function POST(request: Request) {
  try {
    const rateLimited = await enforceRateLimit({
      key: `admin-grant:${getClientIp(request)}`,
      limit: 15,
      windowSeconds: 900,
    });
    if (rateLimited) return rateLimited;

    const secretHeader = request.headers.get('x-admin-secret');
    const configuredSecret = process.env.ADMIN_SECRET;
    const hasSecretHeader = Boolean(
      configuredSecret &&
        secretHeader &&
        secureStringEqual(secretHeader, configuredSecret)
    );

    if (!hasSecretHeader) {
      const { auth, errorResponse } = await authenticateRequest(request);
      if (errorResponse) return errorResponse;
      if (!isConfiguredAdminEmail(auth.user.email)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    const body = await parseJsonBody(request, 4096);
    const targetEmail = validateEmailAddress(body.email);

    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Admin service is not configured on the server' },
        { status: 503 }
      );
    }

    const {
      data: { users },
      error: listError,
    } = await supabaseAdmin.auth.admin.listUsers();

    if (listError) {
      console.error('Admin user lookup failed:', listError.message);
      return NextResponse.json(
        { error: 'Failed to process request' },
        { status: 500 }
      );
    }

    const targetUser = users?.find(
      (u) => u.email?.toLowerCase() === targetEmail
    );

    if (!targetUser) {
      return NextResponse.json(
        { error: 'No account found with this email. The user must sign up first.' },
        { status: 404 }
      );
    }

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('is_pro, name')
      .eq('user_id', targetUser.id)
      .single();

    if (profile?.is_pro) {
      return NextResponse.json(
        { error: `${profile.name || 'This user'} already has Pro access` },
        { status: 400 }
      );
    }

    const { error: updateError } = await supabaseAdmin
      .from('profiles')
      .update({ is_pro: true })
      .eq('user_id', targetUser.id);

    if (updateError) {
      console.error('Admin Pro update failed:', updateError.message);
      return NextResponse.json(
        { error: 'Failed to update membership status' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Pro access granted to ${profile?.name || targetUser.email}`,
    });
  } catch (err) {
    if (err instanceof RequestValidationError) {
      return validationErrorResponse(err);
    }
    console.error('Grant Pro error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}