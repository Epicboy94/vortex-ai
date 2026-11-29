import { NextResponse } from 'next/server';
import { authenticateRequest, createUserScopedSupabase } from '@/lib/server/auth';
import { enforceRateLimit } from '@/lib/server/rate-limit';
import { runGroqJsonCompletion } from '@/lib/server/ai-gateway';
import {
  parseJsonBody,
  RequestValidationError,
  sanitizeRecipeOutput,
  validateRecipePayload,
  validationErrorResponse,
} from '@/lib/server/validation';

export async function POST(request: Request) {
  const { auth, errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const rateLimited = await enforceRateLimit({
    key: `ai-recipe:${auth.user.id}`,
    limit: 25,
    windowSeconds: 900,
  });
  if (rateLimited) return rateLimited;

  try {
    const userClient = createUserScopedSupabase(auth.token);
    const { data: profileRow } = await userClient
      .from('profiles')
      .select('is_pro, trial_ends_at')
      .eq('user_id', auth.user.id)
      .single();

    const hasActiveTrial = Boolean(
      profileRow?.trial_ends_at && new Date(profileRow.trial_ends_at) > new Date()
    );

    if (!profileRow?.is_pro && !hasActiveTrial) {
      return NextResponse.json(
        { error: 'Pro membership or an active free trial is required to view recipes.' },
        { status: 403 }
      );
    }

    const body = await parseJsonBody(request, 4096);
    const { dish, cuisine } = validateRecipePayload(body);

    const rawOutput = await runGroqJsonCompletion({
      systemPrompt: `You are a culinary instructor. Write a practical, accurate recipe for the requested dish (${cuisine} style).
Return ONLY valid JSON:
{
  "name": "Full dish name",
  "prepTime": "X minutes",
  "cookTime": "X minutes",
  "servings": number,
  "calories": number,
  "ingredients": ["exact measurement + ingredient"],
  "steps": ["clear step instruction"],
  "tips": "Practical cooking note"
}`,
      userPrompt: `Recipe for: ${dish}`,
      temperature: 0.45,
      maxTokens: 1000,
    });

    return NextResponse.json(sanitizeRecipeOutput(rawOutput, dish));
  } catch (err) {
    if (err instanceof RequestValidationError) {
      return validationErrorResponse(err);
    }
    console.error('Recipe generation error:', err);
    return NextResponse.json(
      { error: 'Unable to generate recipe right now. Please try again.' },
      { status: 502 }
    );
  }
}