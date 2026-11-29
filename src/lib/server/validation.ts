import { NextResponse } from 'next/server';

const ALLOWED_CUISINES = new Set([
  'indian',
  'chinese',
  'japanese',
  'italian',
  'mexican',
  'mediterranean',
  'american',
  'thai',
  'korean',
  'vietnamese',
  'turkish',
  'greek',
  'brazilian',
  'middle_eastern',
  'african',
  'french',
]);

const ALLOWED_MEATS = new Set([
  'chicken',
  'eggs',
  'prawn',
  'fish',
  'pork',
  'steak',
  'beef',
  'lamb',
]);

const ALLOWED_INTENSITIES = new Set(['Low', 'Medium', 'High', 'Extreme']);

export class RequestValidationError extends Error {
  details: Record<string, string>;

  constructor(message: string, details: Record<string, string> = {}) {
    super(message);
    this.name = 'RequestValidationError';
    this.details = details;
  }
}

export function validationErrorResponse(err: RequestValidationError) {
  return NextResponse.json(
    {
      error: err.message,
      details: err.details,
    },
    { status: 422 }
  );
}

/**
 * Reads and parses JSON body with a hard byte cap to prevent payload flooding.
 */
export async function parseJsonBody(
  request: Request,
  maxBytes: number = 32_768
): Promise<Record<string, unknown>> {
  const raw = await request.text();
  if (raw.length > maxBytes) {
    throw new RequestValidationError('Request payload is too large');
  }
  if (!raw.trim()) {
    throw new RequestValidationError('Request body is required');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new RequestValidationError('Malformed JSON payload');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new RequestValidationError('Request body must be a JSON object');
  }

  return parsed as Record<string, unknown>;
}

/**
 * Strips ASCII control chars and normalizes whitespace before passing user text
 * into LLM prompts or returning sanitized LLM strings.
 */
export function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function clampFloat(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.min(max, Math.max(min, n));
  return Math.round(clamped * 10) / 10;
}

// ── Route input validators ───────────────────────────────────────────────────

export function validateFoodPayload(body: Record<string, unknown>): { food: string } {
  const food = cleanText(body.food, 500);
  if (food.length < 2) {
    throw new RequestValidationError('Please enter a food description (2-500 characters)', {
      food: 'Must be between 2 and 500 characters',
    });
  }
  return { food };
}

export interface ValidatedProfileContext {
  bmi?: number;
  weight?: number;
  height?: number;
  age?: number;
  gender?: string;
  activity_level?: string;
  tdee?: number;
  fitness_goal?: string;
}

export function sanitizeProfileContext(raw: unknown): ValidatedProfileContext {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const p = raw as Record<string, unknown>;
  const gender = p.gender === 'male' || p.gender === 'female' ? p.gender : undefined;
  const activity = cleanText(p.activity_level, 24) || undefined;
  const goal = cleanText(p.fitness_goal, 24) || undefined;

  return {
    bmi: p.bmi !== undefined ? clampFloat(p.bmi, 10, 80, 22) : undefined,
    weight: p.weight !== undefined ? clampFloat(p.weight, 25, 350, 70) : undefined,
    height: p.height !== undefined ? clampNumber(p.height, 90, 260, 170) : undefined,
    age: p.age !== undefined ? clampNumber(p.age, 13, 110, 25) : undefined,
    gender,
    activity_level: activity,
    tdee: p.tdee !== undefined ? clampNumber(p.tdee, 1000, 6000, 2000) : undefined,
    fitness_goal: goal,
  };
}

export function validateExercisesPayload(body: Record<string, unknown>) {
  const targetBurn = clampNumber(body.targetBurn, 50, 2500, 400);
  const profile = sanitizeProfileContext(body.profile);
  return { targetBurn, profile };
}

export function validateMealPlanPayload(body: Record<string, unknown>) {
  const cuisine = cleanText(body.cuisine, 32).toLowerCase();
  if (!ALLOWED_CUISINES.has(cuisine)) {
    throw new RequestValidationError('Unsupported cuisine selection', {
      cuisine: 'Choose one of the supported cuisines',
    });
  }

  const dietType = body.dietType === 'nonveg' ? 'nonveg' : 'veg';

  const rawMeats = Array.isArray(body.meats) ? body.meats : [];
  const meats = rawMeats
    .map((m) => cleanText(m, 24).toLowerCase())
    .filter((m) => ALLOWED_MEATS.has(m))
    .slice(0, 8);

  const rawAllergies = Array.isArray(body.allergies) ? body.allergies : [];
  const allergies = rawAllergies
    .map((a) => cleanText(a, 40))
    .filter((a) => a.length > 0)
    .slice(0, 12);

  const profile = sanitizeProfileContext(body.profile);

  return { cuisine, dietType, meats, allergies, profile };
}

export function validateRecipePayload(body: Record<string, unknown>) {
  const dish = cleanText(body.dish, 140);
  if (dish.length < 2) {
    throw new RequestValidationError('Dish name is required', {
      dish: 'Must be between 2 and 140 characters',
    });
  }
  const rawCuisine = cleanText(body.cuisine, 32).toLowerCase();
  const cuisine = ALLOWED_CUISINES.has(rawCuisine) ? rawCuisine : 'international';

  return { dish, cuisine };
}

export function validateCoachPayload(body: Record<string, unknown>) {
  const message = cleanText(body.message, 1500);
  if (!message) {
    throw new RequestValidationError('Message cannot be empty', {
      message: 'Please enter a message (1-1500 characters)',
    });
  }

  const profile = sanitizeProfileContext(body.profile);

  const rawFood = Array.isArray(body.todayFood) ? body.todayFood : [];
  const todayFood = rawFood
    .slice(0, 30)
    .map((entry) => {
      const item = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
      return {
        description: cleanText(item.description, 120) || 'Meal item',
        calories: clampNumber(item.calories, 0, 5000, 0),
      };
    });

  // Strict role allowlist prevents clients from injecting fake 'system' messages
  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const history = rawHistory
    .slice(-10)
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
    .map((m) => ({
      role: (m.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
      content: cleanText(m.content, 1500),
    }))
    .filter((m) => m.content.length > 0);

  return { message, profile, todayFood, history };
}

export function validateEmailAddress(raw: unknown): string {
  const email = cleanText(raw, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new RequestValidationError('Please enter a valid email address', {
      email: 'Invalid email format',
    });
  }
  return email;
}

// ── Defensive LLM output sanitizers ──────────────────────────────────────────

export interface SanitizedFoodItem {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
}

export function sanitizeNutritionOutput(raw: unknown, fallbackLabel: string) {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawItems = Array.isArray(data.items) ? data.items : [data];

  const items: SanitizedFoodItem[] = rawItems
    .slice(0, 20)
    .map((entry) => {
      const obj = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
      return {
        name: cleanText(obj.name, 120) || cleanText(fallbackLabel, 120) || 'Food item',
        calories: clampNumber(obj.calories, 0, 5000, 0),
        protein: clampFloat(obj.protein, 0, 400, 0),
        carbs: clampFloat(obj.carbs, 0, 500, 0),
        fat: clampFloat(obj.fat, 0, 300, 0),
        fiber: clampFloat(obj.fiber, 0, 150, 0),
        sugar: clampFloat(obj.sugar, 0, 300, 0),
        sodium: clampNumber(obj.sodium, 0, 10000, 0),
      };
    })
    .filter((item) => item.calories > 0 || item.protein > 0 || item.carbs > 0 || item.fat > 0);

  const safeItems =
    items.length > 0
      ? items
      : [
          {
            name: cleanText(fallbackLabel, 120) || 'Estimated meal',
            calories: 200,
            protein: 10,
            carbs: 25,
            fat: 7,
            fiber: 3,
            sugar: 2,
            sodium: 250,
          },
        ];

  const totals = safeItems.reduce(
    (acc, item) => ({
      calories: Math.round(acc.calories + item.calories),
      protein: Math.round((acc.protein + item.protein) * 10) / 10,
      carbs: Math.round((acc.carbs + item.carbs) * 10) / 10,
      fat: Math.round((acc.fat + item.fat) * 10) / 10,
      fiber: Math.round((acc.fiber + item.fiber) * 10) / 10,
      sugar: Math.round((acc.sugar + item.sugar) * 10) / 10,
      sodium: Math.round(acc.sodium + item.sodium),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 }
  );

  return { items: safeItems, totals };
}

export function sanitizeExercisesOutput(raw: unknown) {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawList = Array.isArray(data.exercises) ? data.exercises : [];

  const exercises = rawList.slice(0, 12).map((entry) => {
    const obj = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    const rawIntensity = cleanText(obj.intensity, 16);
    const intensity = ALLOWED_INTENSITIES.has(rawIntensity) ? rawIntensity : 'Medium';
    return {
      name: cleanText(obj.name, 80) || 'Bodyweight Circuit',
      duration: cleanText(obj.duration, 32) || '5 minutes',
      calories_burn: clampNumber(obj.calories_burn, 5, 1000, 50),
      instructions: cleanText(obj.instructions, 320) || 'Maintain controlled form and steady breathing.',
      intensity,
    };
  });

  return { exercises };
}

function sanitizeMealSlot(raw: unknown, fallbackName: string) {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const ingredients = Array.isArray(obj.ingredients)
    ? obj.ingredients.map((i) => cleanText(i, 60)).filter(Boolean).slice(0, 12)
    : [];

  return {
    name: cleanText(obj.name, 100) || fallbackName,
    description: cleanText(obj.description, 260) || 'Balanced, freshly prepared meal.',
    calories: clampNumber(obj.calories, 50, 2500, 350),
    ingredients,
  };
}

export function sanitizeMealPlanOutput(raw: unknown) {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawMeals = (data.meals && typeof data.meals === 'object' ? data.meals : {}) as Record<
    string,
    unknown
  >;

  const meals = {
    breakfast: sanitizeMealSlot(rawMeals.breakfast, 'Protein-Rich Breakfast'),
    morning_snack: sanitizeMealSlot(rawMeals.morning_snack, 'Morning Energy Snack'),
    lunch: sanitizeMealSlot(rawMeals.lunch, 'Balanced Midday Plate'),
    evening_snack: sanitizeMealSlot(rawMeals.evening_snack, 'Pre-Workout Fuel'),
    dinner: sanitizeMealSlot(rawMeals.dinner, 'Light Recovery Dinner'),
  };

  const totalCalories =
    meals.breakfast.calories +
    meals.morning_snack.calories +
    meals.lunch.calories +
    meals.evening_snack.calories +
    meals.dinner.calories;

  return {
    meals,
    totalCalories,
    nutritionTip:
      cleanText(data.nutritionTip, 280) ||
      'Spread protein evenly across meals and hydrate well throughout the day.',
  };
}

export function sanitizeRecipeOutput(raw: unknown, fallbackDish: string) {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const ingredients = Array.isArray(data.ingredients)
    ? data.ingredients.map((i) => cleanText(i, 120)).filter(Boolean).slice(0, 25)
    : [];
  const steps = Array.isArray(data.steps)
    ? data.steps.map((s) => cleanText(s, 400)).filter(Boolean).slice(0, 20)
    : [];

  return {
    name: cleanText(data.name, 120) || fallbackDish,
    prepTime: cleanText(data.prepTime, 32) || '10 minutes',
    cookTime: cleanText(data.cookTime, 32) || '20 minutes',
    servings: clampNumber(data.servings, 1, 12, 1),
    calories: clampNumber(data.calories, 50, 3000, 400),
    ingredients,
    steps,
    tips: cleanText(data.tips, 280) || 'Prep your aromatics and spices ahead for even cooking.',
  };
}