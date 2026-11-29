import { groq } from '@/lib/groq';
import { cleanText, ValidatedProfileContext } from './validation';

export function extractJsonObject(rawText: string): unknown {
  const match = rawText.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error('Model response did not contain valid JSON');
  }
  return JSON.parse(match[0]);
}

export async function runGroqJsonCompletion(options: {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<unknown> {
  if (!process.env.GROQ_API_KEY) {
    throw new Error('GROQ_API_KEY is not configured');
  }

  const res = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [
      { role: 'system', content: options.systemPrompt },
      { role: 'user', content: options.userPrompt },
    ],
    temperature: options.temperature ?? 0.4,
    max_tokens: options.maxTokens ?? 1200,
  });

  return extractJsonObject(res.choices[0]?.message?.content || '{}');
}

// Allow loopback in local dev only; require HTTPS and block private/metadata IPs in prod.
function getSafeCoachUrl(raw?: string): URL | null {
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;

  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') {
    return process.env.NODE_ENV === 'production' ? null : url;
  }

  if (url.protocol !== 'https:') return null;

  const isPrivateIp =
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    host === '0.0.0.0';

  return isPrivateIp ? null : url;
}

function buildCoachPrompt(
  profile: ValidatedProfileContext,
  todayFood: Array<{ description: string; calories: number }>
): string {
  const foodList =
    todayFood.length > 0
      ? todayFood.map((f) => `${f.description} (${f.calories} kcal)`).join(', ')
      : 'Nothing logged yet';

  let goal = 'MAINTAIN HEALTH';
  if (profile.fitness_goal === 'lose_weight') goal = 'LOSE WEIGHT (caloric deficit)';
  if (profile.fitness_goal === 'build_muscle') goal = 'BUILD MUSCLE (caloric surplus)';

  return `You are VORTEX - an elite AI fitness coach. You are direct, encouraging, and grounded in exercise physiology.

FORMAT RULES:
- Start with one bold takeaway line: **Takeaway**
- Follow with 4-8 concise, actionable bullet points starting with "- "
- Include concrete numbers (calories, grams of protein, sets, reps, rest seconds)
- Reference the user's metrics below when helpful
- Never output HTML tags or scripts
- If asked about medical conditions or pain, recommend seeing a qualified physician

USER METRICS:
- BMI: ${profile.bmi ?? 'Unknown'}
- Weight: ${profile.weight ?? 'Unknown'} kg
- Height: ${profile.height ?? 'Unknown'} cm
- Age: ${profile.age ?? 'Unknown'}
- Gender: ${profile.gender ?? 'Unknown'}
- Activity: ${profile.activity_level ?? 'Unknown'}
- Daily Calorie Target: ${profile.tdee ?? 'Unknown'} kcal
- Goal: ${goal}
- Logged Today: ${foodList}`;
}

export async function generateCoachReply(payload: {
  message: string;
  profile: ValidatedProfileContext;
  todayFood: Array<{ description: string; calories: number }>;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<string> {
  const coachUrl = getSafeCoachUrl(process.env.PYTHON_COACH_URL);
  if (coachUrl) {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (process.env.PYTHON_COACH_SECRET) {
        headers['X-Coach-Secret'] = process.env.PYTHON_COACH_SECRET;
      }

      const res = await fetch(coachUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });

      if (res.ok) {
        const data = (await res.json()) as { reply?: unknown };
        if (cleanText(data.reply, 4000)) return data.reply as string;
      }
    } catch {
      // Fall back to Groq directly if Python service isn't running
    }
  }

  if (!process.env.GROQ_API_KEY) {
    throw new Error('Coach AI backend is unavailable');
  }

  const res = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [
      { role: 'system', content: buildCoachPrompt(payload.profile, payload.todayFood) },
      ...payload.history.slice(-10),
      { role: 'user', content: payload.message },
    ],
    temperature: 0.6,
    max_tokens: 650,
  });

  return res.choices[0]?.message?.content || 'I could not generate a response just now. Try asking again.';
}