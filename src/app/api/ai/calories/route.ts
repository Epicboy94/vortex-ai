import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/lib/server/auth';
import { enforceRateLimit } from '@/lib/server/rate-limit';
import { runGroqJsonCompletion } from '@/lib/server/ai-gateway';
import {
  parseJsonBody,
  RequestValidationError,
  sanitizeNutritionOutput,
  validateFoodPayload,
  validationErrorResponse,
} from '@/lib/server/validation';

export async function POST(request: Request) {
  const { auth, errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const rateLimited = await enforceRateLimit({
    key: `ai-calories:${auth.user.id}`,
    limit: 40,
    windowSeconds: 900,
  });
  if (rateLimited) return rateLimited;

  try {
    const body = await parseJsonBody(request, 8192);
    const { food } = validateFoodPayload(body);

    const rawOutput = await runGroqJsonCompletion({
      systemPrompt: `You are a clinical nutritionist using USDA and IFCT databases.
Split the user's food entry into individual items and estimate macros and micronutrients per item.
Return ONLY valid JSON:
{
  "items": [
    {
      "name": "Item name with portion",
      "calories": number,
      "protein": number,
      "carbs": number,
      "fat": number,
      "fiber": number,
      "sugar": number,
      "sodium": number
    }
  ]
}
Rules:
- sodium is in mg; protein, carbs, fat, fiber, sugar are in grams.
- Consider standard Indian/Asian portion sizes when relevant.
- Numbers only, no units in numeric fields.`,
      userPrompt: `Analyze nutritional breakdown for: ${food}`,
      temperature: 0.25,
      maxTokens: 1400,
    });

    return NextResponse.json(sanitizeNutritionOutput(rawOutput, food));
  } catch (err) {
    if (err instanceof RequestValidationError) {
      return validationErrorResponse(err);
    }
    console.error('Calorie estimation error:', err);
    return NextResponse.json(
      { error: 'Unable to estimate nutrition right now. Please try again.' },
      { status: 502 }
    );
  }
}