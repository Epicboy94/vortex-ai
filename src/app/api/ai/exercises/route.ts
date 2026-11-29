import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/lib/server/auth';
import { enforceRateLimit } from '@/lib/server/rate-limit';
import { runGroqJsonCompletion } from '@/lib/server/ai-gateway';
import {
  parseJsonBody,
  RequestValidationError,
  sanitizeExercisesOutput,
  validateExercisesPayload,
  validationErrorResponse,
} from '@/lib/server/validation';

export async function POST(request: Request) {
  const { auth, errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const rateLimited = await enforceRateLimit({
    key: `ai-exercises:${auth.user.id}`,
    limit: 20,
    windowSeconds: 900,
  });
  if (rateLimited) return rateLimited;

  try {
    const body = await parseJsonBody(request, 8192);
    const { targetBurn, profile } = validateExercisesPayload(body);

    const rawOutput = await runGroqJsonCompletion({
      systemPrompt: `You are a certified strength and conditioning specialist.
Create a safe, effective workout plan targeting approximately ${targetBurn} kcal total burn.
Return ONLY valid JSON:
{
  "exercises": [
    {
      "name": "Exercise Name",
      "duration": "X minutes",
      "calories_burn": number,
      "instructions": "Clear 1-2 sentence form cues",
      "intensity": "Low|Medium|High|Extreme"
    }
  ]
}
Include 5-7 exercises mixing cardio, resistance, and mobility suited to the athlete's profile.`,
      userPrompt: `Target burn: ${targetBurn} kcal. Profile: weight=${profile.weight ?? 70}kg, height=${profile.height ?? 170}cm, age=${profile.age ?? 25}, gender=${profile.gender ?? 'unspecified'}, activity=${profile.activity_level ?? 'moderate'}.`,
      temperature: 0.45,
      maxTokens: 900,
    });

    const sanitized = sanitizeExercisesOutput(rawOutput);
    if (sanitized.exercises.length === 0) {
      throw new Error('Model returned zero exercises');
    }

    return NextResponse.json(sanitized);
  } catch (err) {
    if (err instanceof RequestValidationError) {
      return validationErrorResponse(err);
    }
    console.error('Exercise generation error:', err);
    return NextResponse.json(
      { error: 'Unable to generate workout right now. Please try again.' },
      { status: 502 }
    );
  }
}