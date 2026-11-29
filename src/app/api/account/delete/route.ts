import { NextResponse } from 'next/server';
import {
  authenticateRequest,
  createUserScopedSupabase,
  getSupabaseAdmin,
} from '@/lib/server/auth';
import { enforceRateLimit } from '@/lib/server/rate-limit';

export async function POST(request: Request) {
  const { auth, errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const rateLimited = await enforceRateLimit({
    key: `account-delete:${auth.user.id}`,
    limit: 5,
    windowSeconds: 900,
  });
  if (rateLimited) return rateLimited;

  try {
    const userClient = createUserScopedSupabase(auth.token);
    const adminClient = getSupabaseAdmin();
    const db = adminClient ?? userClient;

    await Promise.all([
      db.from('food_logs').delete().eq('user_id', auth.user.id),
      db.from('workouts').delete().eq('user_id', auth.user.id),
      db.from('chat_messages').delete().eq('user_id', auth.user.id),
      db.from('meal_plans').delete().eq('user_id', auth.user.id),
      db.from('weight_logs').delete().eq('user_id', auth.user.id),
      db.from('profiles').delete().eq('user_id', auth.user.id),
    ]);

    if (adminClient) {
      await adminClient.auth.admin.deleteUser(auth.user.id);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Account deletion error:', err);
    return NextResponse.json(
      { error: 'Unable to delete account right now' },
      { status: 500 }
    );
  }
}