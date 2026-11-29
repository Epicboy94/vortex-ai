import { groq } from '@/lib/groq';
import { cleanText, ValidatedProfileContext } from './validation';

/**
 * Extracts and parses the first JSON object from an LLM response string.
 */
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

  const completion = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [
      { role: 'system', content: options.systemPrompt },
      { role: 'user', content: options.userPrompt },
    ],
    temperature: options.temperature ?? 0.4,
    max_tokens: options.maxTokens ?? 1200,
  });

  const content = completion.choices[0]?.message?.content || '{}';
  return extractJsonObject(content);
}

/**
 * Validates PYTHON_COACH_URL against SSRF rules before forwarding server-side fetch:
 * - Only http/https schemes
 * - Blocks link-local / cloud metadata IPs (169.254.x.x, 10.x, 172.16-31.x, 192.168.x)
 * - Permits loopback only in non-production development
 */
function parseSafeCoachEndpoint(rawUrl?: string): URL | null {
  if (!rawUrl) return null;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '::1';

  if (isLoopback) {
    return process.env.NODE_ENV === 'production' ? null : parsed;
  }

  // Require HTTPS outside local dev
  if (parsed.protocol !== 'https:') return null;

  // Reject private / link-local IP literals
  if (
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    host === '0.0.0.0'
  ) {
    return null;
  }

  return parsed;
}

function buildCoachSystemPrompt(
  profile: ValidatedProfileContext,
  todayFood: Array<{ description: string; calories: number }>
): string {
  const foodSummary =
    todayFood.length > 0
      ? todayFood.map((f) => `${f.description} (${f.calories} kcal)`).join(', ')
      : 'Nothing logged yet';

  const goalLabel =
    profile.fitness_goal === 'lose_weight'
      ? 'LOSE WEIGHT (caloric deficit)'
      : profile.fitness_goal === 'build_muscle'
        ? 'BUILD MUSCLE (caloric surplus)'
        : 'MAINTAIN HEALTH';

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
- Goal: ${goalLabel}
- Logged Today: ${foodSummary}`;
}

export async function generateCoachReply(payload: {
  message: string;
  profile: ValidatedProfileContext;
  todayFood: Array<{ description: string; calories: number }>;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<string> {
  // Prefer external Python coach service when explicitly configured & valid
  const safeEndpoint = parseSafeCoachEndpoint(process.env.PYTHON_COACH_URL);
  if (safeEndpoint) {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (process.env.PYTHON_COACH_SECRET) {
        headers['X-Coach-Secret'] = process.env.PYTHON_COACH_SECRET;
      }

      const pythonRes = await fetch(safeEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });

      if (pythonRes.ok) {
        const data = (await pythonRes.json()) as { reply?: unknown };
        const reply = cleanText(data.reply, 4000);
        if (reply) return data.reply as string;
      }
    } catch {
      // Fall through to built-in Groq coach if external service is offline in dev
    }
  }

  if (!process.env.GROQ_API_KEY) {
    throw new Error('Coach AI backend is unavailable');
  }

  const systemPrompt = buildCoachSystemPrompt(payload.profile, payload.todayFood);
  const completion = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [
      { role: 'system', content: systemPrompt },
      ...payload.history.slice(-10),
      { role: 'user', content: payload.message },
    ],
    temperature: 0.6,
    max_tokens: 650,
  });

  const reply = completion.choices[0]?.message?.content;
  return reply || 'I could not generate a response just now. Try asking again.';
}