import { supabase } from './supabase';
import { getLocalDateKey } from './fitness/metrics';

const STREAK_MILESTONES: Record<number, string> = {
  7: '1 Week Warrior — 7-day streak!',
  14: '2 Week Champion — 14 days strong!',
  30: 'Monthly Master — 30-day streak!',
  60: 'Diamond Dedication — 60 days!',
  90: 'Quarterly Legend — 90 days!',
  180: 'Half-Year Hero — 180 days!',
  365: 'Full Year Unstoppable — 365 days!',
};

export async function checkAndUpdateStreak(
  userId: string
): Promise<{ streak: number; isNewDay: boolean }> {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('streak_count, last_active_date')
    .eq('user_id', userId)
    .single();

  if (error || !profile) {
    return { streak: 1, isNewDay: false };
  }

  const today = getLocalDateKey();
  const lastActive = profile.last_active_date;

  if (lastActive === today) {
    return { streak: profile.streak_count || 1, isNewDay: false };
  }

  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getLocalDateKey(yesterdayDate);

  const nextStreak =
    lastActive === yesterday ? (profile.streak_count || 0) + 1 : 1;

  await supabase
    .from('profiles')
    .update({ streak_count: nextStreak, last_active_date: today })
    .eq('user_id', userId);

  return { streak: nextStreak, isNewDay: true };
}

export function getStreakMilestone(streak: number): string | null {
  return STREAK_MILESTONES[streak] ?? null;
}