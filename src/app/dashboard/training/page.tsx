'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Dumbbell, Loader2, CheckCircle2, RefreshCw, Timer,
  Flame, Zap, AlertCircle, Trophy,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { awardXP, XP_REWARDS } from '@/lib/xp';
import { authedRequest, ApiError } from '@/lib/data/client-api';
import { calculateTargetBurn, getLocalDayBoundsISO } from '@/lib/fitness/metrics';

interface Exercise {
  name: string;
  duration: string;
  calories_burn: number;
  instructions: string;
  intensity: string;
}

const INTENSITY_STYLE: Record<string, { color: string; bg: string }> = {
  Low: { color: '#2dd4bf', bg: 'rgba(45, 212, 191, 0.14)' },
  Medium: { color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)' },
  High: { color: '#fb7150', bg: 'rgba(251, 113, 80, 0.14)' },
  Extreme: { color: '#ef4444', bg: 'rgba(239, 68, 68, 0.14)' },
};

export default function TrainingPage() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [todayCalories, setTodayCalories] = useState(0);
  const [targetBurn, setTargetBurn] = useState(0);
  const [completed, setCompleted] = useState<Set<number>>(new Set());
  const [workoutSaved, setWorkoutSaved] = useState(false);

  const loadCalories = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { startISO, endISO } = getLocalDayBoundsISO();
    const { data } = await supabase
      .from('food_logs')
      .select('calories')
      .eq('user_id', user.id)
      .gte('logged_at', startISO)
      .lte('logged_at', endISO);

    const total = (data || []).reduce(
      (sum: number, row: { calories: number }) => sum + (row.calories || 0),
      0
    );
    setTodayCalories(total);
    setTargetBurn(calculateTargetBurn(total));
  }, []);

  useEffect(() => {
    loadCalories();
  }, [loadCalories]);

  async function generateExercises() {
    setGenerating(true);
    setErrorMsg('');
    setWorkoutSaved(false);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('weight, height, age, gender, activity_level')
        .eq('user_id', user.id)
        .single();

      const data = await authedRequest<{ exercises: Exercise[] }>('/api/ai/exercises', {
        body: {
          targetBurn: targetBurn || 400,
          profile: profile || {},
        },
      });

      setExercises(data.exercises || []);
      setCompleted(new Set());
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Could not generate a workout right now. Please try again.'
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleComplete(idx: number) {
    if (completed.has(idx)) return;

    const nextCompleted = new Set(completed);
    nextCompleted.add(idx);
    setCompleted(nextCompleted);

    if (nextCompleted.size === exercises.length && !workoutSaved) {
      setWorkoutSaved(true);
      const totalBurned = exercises.reduce((sum, ex) => sum + ex.calories_burn, 0);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('workouts').insert({
          user_id: user.id,
          exercises,
          total_burn: totalBurned,
          completed_at: new Date().toISOString(),
        });
        await awardXP(user.id, XP_REWARDS.COMPLETE_WORKOUT);
      }
    }
  }

  const burnedSoFar = exercises
    .filter((_, idx) => completed.has(idx))
    .reduce((sum, ex) => sum + ex.calories_burn, 0);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-surface-50 mb-1">Training</h1>
        <p className="text-sm text-surface-400">
          Workouts are calibrated to burn 50% of today&apos;s logged intake.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="card text-center">
          <Flame className="w-4 h-4 text-brand-400 mx-auto mb-2" />
          <p className="text-xl font-bold text-surface-50 tabular-nums">{todayCalories}</p>
          <p className="text-xs text-surface-400">Calories In</p>
        </div>
        <div className="card text-center">
          <Zap className="w-4 h-4 text-amber-400 mx-auto mb-2" />
          <p className="text-xl font-bold gradient-text tabular-nums">{targetBurn || 400}</p>
          <p className="text-xs text-surface-400">Target Burn</p>
        </div>
        <div className="card text-center">
          <CheckCircle2 className="w-4 h-4 text-teal-400 mx-auto mb-2" />
          <p className="text-xl font-bold text-teal-400 tabular-nums">{burnedSoFar}</p>
          <p className="text-xs text-surface-400">Burned</p>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-danger/10 border border-danger/25 text-danger text-sm flex items-center gap-2" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {workoutSaved && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 rounded-xl bg-teal-500/12 border border-teal-400/30 flex items-center gap-3 text-sm text-teal-300 font-medium"
        >
          <Trophy className="w-5 h-5 shrink-0" />
          <span>Session complete! {burnedSoFar} kcal logged and +50 XP awarded.</span>
        </motion.div>
      )}

      <button
        type="button"
        onClick={generateExercises}
        disabled={generating}
        className="btn-primary w-full !py-3 disabled:opacity-50"
      >
        {generating ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" /> Designing workout...
          </>
        ) : exercises.length > 0 ? (
          <>
            <RefreshCw className="w-4 h-4" /> Regenerate Workout
          </>
        ) : (
          <>
            <Dumbbell className="w-4 h-4" /> Generate Adaptive Workout
          </>
        )}
      </button>

      {generating && exercises.length === 0 && (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 rounded-xl bg-surface-800/80 animate-pulse" />
          ))}
        </div>
      )}

      <div className="space-y-3">
        {exercises.map((ex, i) => {
          const isDone = completed.has(i);
          const badge = INTENSITY_STYLE[ex.intensity] ?? INTENSITY_STYLE.Medium;

          return (
            <motion.div
              key={`${ex.name}-${i}`}
              className={`card !p-5 ${isDone ? '!border-teal-400/40 !bg-teal-500/5' : ''}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <h2 className="text-base font-semibold text-surface-50">{ex.name}</h2>
                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                      style={{ color: badge.color, backgroundColor: badge.bg }}
                    >
                      {ex.intensity}
                    </span>
                  </div>
                  <p className="text-sm text-surface-300 leading-relaxed mb-3">{ex.instructions}</p>
                  <div className="flex gap-4 text-xs font-mono text-surface-400 tabular-nums">
                    <span className="flex items-center gap-1">
                      <Timer className="w-3.5 h-3.5" /> {ex.duration}
                    </span>
                    <span className="flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5" /> {ex.calories_burn} kcal
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleComplete(i)}
                  disabled={isDone}
                  aria-label={isDone ? `${ex.name} completed` : `Mark ${ex.name} complete`}
                  className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                    isDone
                      ? 'bg-teal-500/20 text-teal-300'
                      : 'bg-surface-900 border border-white/10 text-surface-400 hover:border-brand-500/40 hover:text-brand-300'
                  }`}
                >
                  <CheckCircle2 className="w-5 h-5" />
                </button>
              </div>
            </motion.div>
          );
        })}

        {exercises.length === 0 && !generating && (
          <div className="card text-center py-14">
            <Dumbbell className="w-12 h-12 text-surface-500 mx-auto mb-3" />
            <p className="text-sm font-medium text-surface-200">No active workout generated yet</p>
            <p className="text-xs text-surface-400 mt-1">
              Log your meals first or tap Generate Adaptive Workout above to start.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}