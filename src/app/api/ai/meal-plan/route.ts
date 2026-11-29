import { NextResponse } from 'next/server';
import { authenticateRequest, createUserScopedSupabase } from '@/lib/server/auth';
import { enforceRateLimit } from '@/lib/server/rate-limit';
import { runGroqJsonCompletion } from '@/lib/server/ai-gateway';
import {
  parseJsonBody,
  RequestValidationError,
  sanitizeMealPlanOutput,
  validateMealPlanPayload,
  validationErrorResponse,
} from '@/lib/server/validation';

const DAILY_MEAL_GENERATION_CAP = 2;

export async function POST(request: Request) {
  const { auth, errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const rateLimited = await enforceRateLimit({
    key: `ai-meal-plan:${auth.user.id}`,
    limit: 12,
    windowSeconds: 900,
  });
  if (rateLimited) return rateLimited;

  try {
    // Enforce Pro/trial status and daily generation cap server-side
    const userClient = createUserScopedSupabase(auth.token);
    const { data: profileRow } = await userClient
      .from('profiles')
      .select('is_pro, trial_ends_at, meal_generations_today, meal_gen_date')
      .eq('user_id', auth.user.id)
      .single();

    const hasActiveTrial = Boolean(
      profileRow?.trial_ends_at && new Date(profileRow.trial_ends_at) > new Date()
    );

    if (!profileRow?.is_pro && !hasActiveTrial) {
      return NextResponse.json(
        { error: 'Pro membership or an active free trial is required for Meal Planner.' },
        { status: 403 }
      );
    }

    const today = new Date().toISOString().split('T')[0];
    const usedToday =
      profileRow?.meal_gen_date === today ? profileRow?.meal_generations_today || 0 : 0;

    if (usedToday >= DAILY_MEAL_GENERATION_CAP) {
      return NextResponse.json(
        { error: 'Daily meal plan limit reached (2/day). Try again tomorrow.' },
        { status: 429 }
      );
    }

    const body = await parseJsonBody(request, 12_288);
    const { cuisine, dietType, meats, allergies, profile } = validateMealPlanPayload(body);

    const allergyClause =
      allergies.length > 0
        ? `CRITICAL SAFETY REQUIREMENT: Strictly exclude these allergens and their derivatives: ${allergies.join(', ')}.`
        : 'No declared food allergies.';

    const meatClause =
      dietType === 'nonveg' && meats.length > 0
        ? `Use ONLY these preferred animal proteins: ${meats.join(', ')}.`
        : '';

    const rawOutput = await runGroqJsonCompletion({
      systemPrompt: `You are a sports nutritionist and regional chef. Create a SINGLE-DAY meal plan.
Rules:
- Cuisine: ${cuisine}
- Diet: ${dietType === 'veg' ? 'Strictly Vegetarian (no meat, poultry, or seafood)' : 'Non-Vegetarian'}
${meatClause}
${allergyClause}
- Target daily calories: ${profile.tdee ?? 2000} kcal
- Use authentic, specific ${cuisine} dishes and vary preparation styles.
Return ONLY valid JSON:
{
  "meals": {
    "breakfast": { "name": "string", "description": "string", "calories": number, "ingredients": ["string"] },
    "morning_snack": { "name": "string", "description": "string", "calories": number, "ingredients": ["string"] },
    "lunch": { "name": "string", "description": "string", "calories": number, "ingredients": ["string"] },
    "evening_snack": { "name": "string", "description": "string", "calories": number, "ingredients": ["string"] },
    "dinner": { "name": "string", "description": "string", "calories": number, "ingredients": ["string"] }
  },
  "nutritionTip": "string"
}`,
      userPrompt: `Build a 1-day ${cuisine} (${dietType}) meal plan for weight=${profile.weight ?? 70}kg, age=${profile.age ?? 25}, goal=${profile.fitness_goal ?? 'be_healthy'}.`,
      temperature: 0.75,
      maxTokens: 1500,
    });

    return NextResponse.json(sanitizeMealPlanOutput(rawOutput));
  } catch (err) {
    if (err instanceof RequestValidationError) {
      return validationErrorResponse(err);
    }
    console.error('Meal plan generation error:', err);
    return NextResponse.json(
      { error: 'Unable to generate meal plan right now. Please try again.' },
      { status: 502 }
    );
  }
}