import { supabase } from '@/lib/supabase';
import {
  BiometricInput,
  computeBiometrics,
  getHoursElapsedToday,
  getLocalDateKey,
  getLocalDayBoundsISO,
  calculateMetabolicBurn,
} from '@/lib/fitness/metrics';

export interface UserProfileRecord {
  user_id: string;
  name: string;
  age: number;
  gender: string;
  height: number;
  weight: number;
  activity_level: string;
  fitness_goal: string;
  bmi: number;
  bmr: number;
  tdee: number;
  streak_count: number;
  xp: number;
  level: number;
  badges: string[];
  is_pro: boolean;
  trial_ends_at: string | null;
  meal_generations_today: number;
  meal_gen_date: string | null;
  created_at: string;
}

export interface DashboardOverview {
  profile: UserProfileRecord | null;
  todayCalories: number;
  todayBurn: number;
  metabolicBurn: number;
  netCalories: number;
  isFirstDay: boolean;
  weeklySeries: {
    dates: string[];
    intake: number[];
    burn: number[];
  };
}

export async function getAuthenticatedUser() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user;
}

export async function fetchUserProfile(userId: string): Promise<UserProfileRecord | null> {
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .single();
  return (data as UserProfileRecord) ?? null;
}

/**
 * Fetches dashboard telemetry using 2 parallel 7-day range queries
 * instead of 14 sequential per-day queries.
 */
export async function fetchDashboardOverview(userId: string): Promise<DashboardOverview> {
  const profile = await fetchUserProfile(userId);
  const todayKey = getLocalDateKey();

  const createdKey = profile?.created_at
    ? getLocalDateKey(new Date(profile.created_at))
    : todayKey;
  const isFirstDay = createdKey === todayKey;

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const { startISO } = getLocalDayBoundsISO(sevenDaysAgo);
  const { endISO } = getLocalDayBoundsISO(new Date());

  const [{ data: foodRows }, { data: workoutRows }] = await Promise.all([
    supabase
      .from('food_logs')
      .select('calories, logged_at')
      .eq('user_id', userId)
      .gte('logged_at', startISO)
      .lte('logged_at', endISO),
    supabase
      .from('workouts')
      .select('total_burn, completed_at')
      .eq('user_id', userId)
      .gte('completed_at', startISO)
      .lte('completed_at', endISO),
  ]);

  const intakeByDay = new Map<string, number>();
  const burnByDay = new Map<string, number>();

  for (const row of (foodRows ?? []) as Array<{ calories: number; logged_at: string }>) {
    const key = getLocalDateKey(new Date(row.logged_at));
    intakeByDay.set(key, (intakeByDay.get(key) ?? 0) + (row.calories || 0));
  }

  for (const row of (workoutRows ?? []) as Array<{ total_burn: number; completed_at: string }>) {
    const key = getLocalDateKey(new Date(row.completed_at));
    burnByDay.set(key, (burnByDay.get(key) ?? 0) + (row.total_burn || 0));
  }

  const dates: string[] = [];
  const intake: number[] = [];
  const burn: number[] = [];

  for (let offset = 6; offset >= 0; offset--) {
    const day = new Date();
    day.setDate(day.getDate() - offset);
    const key = getLocalDateKey(day);
    dates.push(day.toLocaleDateString('en', { weekday: 'short' }));
    intake.push(intakeByDay.get(key) ?? 0);
    burn.push(burnByDay.get(key) ?? 0);
  }

  const todayCalories = intakeByDay.get(todayKey) ?? 0;
  const todayBurn = burnByDay.get(todayKey) ?? 0;
  const bmr = profile?.bmr || 1600;
  const metabolicBurn = isFirstDay ? 0 : calculateMetabolicBurn(bmr, getHoursElapsedToday());
  const netCalories = todayCalories - todayBurn - metabolicBurn;

  return {
    profile,
    todayCalories,
    todayBurn,
    metabolicBurn,
    netCalories,
    isFirstDay,
    weeklySeries: { dates, intake, burn },
  };
}

export async function saveProfileBiometrics(
  userId: string,
  payload: BiometricInput & { name?: string }
) {
  const snapshot = computeBiometrics(payload);

  const updates: Record<string, unknown> = {
    age: payload.age,
    gender: payload.gender,
    height: payload.heightCm,
    weight: payload.weightKg,
    activity_level: payload.activityLevel,
    fitness_goal: payload.fitnessGoal,
    bmi: snapshot.bmi,
    bmr: snapshot.bmr,
    tdee: snapshot.dailyTargetCalories,
  };

  if (payload.name !== undefined) {
    updates.name = payload.name.trim();
  }

  const { error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('user_id', userId);

  if (error) throw error;
  return snapshot;
}