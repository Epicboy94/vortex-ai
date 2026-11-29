import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/lib/server/auth';
import { enforceRateLimit } from '@/lib/server/rate-limit';
import { generateCoachReply } from '@/lib/server/ai-gateway';
import {
  parseJsonBody,
  RequestValidationError,
  validateCoachPayload,
  validationErrorResponse,
} from '@/lib/server/validation';

export async function POST(request: Request) {
  const { auth, errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const rateLimited = await enforceRateLimit({
    key: `ai-coach:${auth.user.id}`,
    limit: 40,
    windowSeconds: 900,
  });
  if (rateLimited) return rateLimited;

  try {
    const body = await parseJsonBody(request, 24_576);
    const validated = validateCoachPayload(body);
    const reply = await generateCoachReply(validated);

    return NextResponse.json({ reply });
  } catch (err) {
    if (err instanceof RequestValidationError) {
      return validationErrorResponse(err);
    }
    console.error('Coach error:', err);
    return NextResponse.json(
      { error: 'Unable to reach AI Coach right now. Please try again shortly.' },
      { status: 502 }
    );
  }
}