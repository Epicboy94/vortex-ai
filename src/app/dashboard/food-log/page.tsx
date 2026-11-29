'use client';

import { useState, useEffect, useCallback, FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, UtensilsCrossed, Loader2, Trash2, TrendingUp,
  Beaker, ChevronDown, ChevronUp, AlertCircle,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { awardXP, XP_REWARDS } from '@/lib/xp';
import { authedRequest, ApiError } from '@/lib/data/client-api';
import { getLocalDayBoundsISO } from '@/lib/fitness/metrics';

interface FoodEntry {
  id: string;
  description: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  logged_at: string;
}

interface ParsedFoodResponse {
  items: Array<{
    name: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    sugar: number;
    sodium: number;
  }>;
}

const QUICK_MEAL_SAMPLES = [
  '2 chapati, yellow dal, paneer bhurji',
  '3 boiled eggs, 2 sourdough toast, black coffee',
  'Grilled chicken breast 180g, brown rice, broccoli',
];

export default function FoodLogPage() {
  const [entries, setEntries] = useState<FoodEntry[]>([]);
  const [food, setFood] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [tdee, setTdee] = useState(2000);
  const [expandedBatches, setExpandedBatches] = useState<Set<string>>(new Set());

  const loadEntries = useCallback(async () => {
    setPageLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setPageLoading(false);
      return;
    }

    const { startISO, endISO } = getLocalDayBoundsISO();

    const [{ data: profile }, { data: logs }] = await Promise.all([
      supabase.from('profiles').select('tdee').eq('user_id', user.id).single(),
      supabase
        .from('food_logs')
        .select('*')
        .eq('user_id', user.id)
        .gte('logged_at', startISO)
        .lte('logged_at', endISO)
        .order('logged_at', { ascending: false }),
    ]);

    if (profile?.tdee) setTdee(profile.tdee);
    setEntries((logs || []) as FoodEntry[]);
    setPageLoading(false);
  }, []);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  async function handleAddFood(e: FormEvent) {
    e.preventDefault();
    const trimmed = food.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    setErrorMsg('');

    try {
      const data = await authedRequest<ParsedFoodResponse>('/api/ai/calories', {
        body: { food: trimmed },
      });

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const batchTime = new Date().toISOString();
      const rows = (data.items || []).map((item) => ({
        user_id: user.id,
        description: item.name || trimmed,
        calories: item.calories || 0,
        protein: item.protein || 0,
        carbs: item.carbs || 0,
        fat: item.fat || 0,
        fiber: item.fiber || 0,
        sugar: item.sugar || 0,
        sodium: item.sodium || 0,
        logged_at: batchTime,
      }));

      const { error } = await supabase.from('food_logs').insert(rows);
      if (error) throw error;

      await awardXP(user.id, XP_REWARDS.LOG_FOOD);
      setFood('');
      await loadEntries();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Could not estimate calories right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    setEntries((prev) => prev.filter((item) => item.id !== id));
    await supabase.from('food_logs').delete().eq('id', id);
  }

  async function handleDeleteBatch(batchTime: string) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setEntries((prev) => prev.filter((item) => item.logged_at !== batchTime));
    await supabase.from('food_logs').delete().eq('user_id', user.id).eq('logged_at', batchTime);
  }

  function toggleBatch(batchTime: string) {
    setExpandedBatches((prev) => {
      const next = new Set(prev);
      if (next.has(batchTime)) next.delete(batchTime);
      else next.add(batchTime);
      return next;
    });
  }

  const totals = entries.reduce(
    (acc, e) => ({
      calories: acc.calories + (e.calories || 0),
      protein: Math.round((acc.protein + (e.protein || 0)) * 10) / 10,
      carbs: Math.round((acc.carbs + (e.carbs || 0)) * 10) / 10,
      fat: Math.round((acc.fat + (e.fat || 0)) * 10) / 10,
      fiber: Math.round((acc.fiber + (e.fiber || 0)) * 10) / 10,
      sugar: Math.round((acc.sugar + (e.sugar || 0)) * 10) / 10,
      sodium: Math.round(acc.sodium + (e.sodium || 0)),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 }
  );

  const batches = entries.reduce<Record<string, FoodEntry[]>>((acc, entry) => {
    (acc[entry.logged_at] ??= []).push(entry);
    return acc;
  }, {});

  const batchKeys = Object.keys(batches).sort(
    (a, b) => new Date(b).getTime() - new Date(a).getTime()
  );
  const progressPercent = Math.min((totals.calories / Math.max(1, tdee)) * 100, 100);
  const macroTotal = totals.protein + totals.carbs + totals.fat;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-surface-50 mb-1">Food Log</h1>
        <p className="text-sm text-surface-400">
          List multiple items separated by commas — Vortex AI splits and quantifies each one.
        </p>
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-brand-400" />
            <span className="text-sm font-semibold text-surface-100">Daily Calorie Budget</span>
          </div>
          <span className="text-sm font-mono text-surface-300 tabular-nums">
            {totals.calories.toLocaleString()} / {tdee.toLocaleString()} kcal
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-surface-700 overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            style={{
              background:
                progressPercent > 95
                  ? '#ef4444'
                  : progressPercent > 75
                    ? '#f59e0b'
                    : '#eb4e2e',
            }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.45 }}
          />
        </div>
        <p className="text-xs text-surface-400 mt-2 tabular-nums">
          {totals.calories <= tdee
            ? `${(tdee - totals.calories).toLocaleString()} kcal remaining today`
            : `${(totals.calories - tdee).toLocaleString()} kcal over daily target`}
        </p>
      </div>

      <form onSubmit={handleAddFood} className="space-y-3">
        {errorMsg && (
          <div className="p-3 rounded-lg bg-danger/10 border border-danger/25 text-danger text-sm flex items-center gap-2" role="alert">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex gap-3">
          <label htmlFor="food-input" className="sr-only">Describe what you ate</label>
          <input
            id="food-input"
            type="text"
            value={food}
            onChange={(e) => setFood(e.target.value)}
            className="input-field flex-1"
            placeholder='e.g. "2 chapati, yellow dal, grilled chicken 150g"'
            maxLength={500}
            disabled={submitting}
          />
          <button
            type="submit"
            disabled={submitting || !food.trim()}
            className="btn-primary !px-5 disabled:opacity-50"
            aria-label="Log meal"
          >
            {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_MEAL_SAMPLES.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setFood(sample)}
              className="text-[11px] px-2.5 py-1 rounded-md bg-surface-800 border border-white/8 text-surface-300 hover:text-white hover:border-white/20 transition-colors"
            >
              + {sample}
            </button>
          ))}
        </div>
      </form>

      {pageLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2].map((n) => (
            <div key={n} className="h-20 rounded-xl bg-surface-800/80 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <AnimatePresence>
            {batchKeys.map((batchTime) => {
              const items = batches[batchTime];
              const isMulti = items.length > 1;
              const isExpanded = expandedBatches.has(batchTime) || !isMulti;
              const batchCalories = items.reduce((s, e) => s + (e.calories || 0), 0);
              const timeLabel = new Date(batchTime).toLocaleTimeString('en', {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
              });

              return (
                <motion.div
                  key={batchTime}
                  className="card !p-0 overflow-hidden"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -30 }}
                >
                  {isMulti && (
                    <div className="flex items-center justify-between p-4 hover:bg-white/[0.02]">
                      <button
                        type="button"
                        onClick={() => toggleBatch(batchTime)}
                        className="flex items-center gap-3 text-left flex-1"
                        aria-expanded={isExpanded}
                      >
                        <div className="w-9 h-9 rounded-lg bg-brand-500/15 flex items-center justify-center shrink-0">
                          <UtensilsCrossed className="w-4 h-4 text-brand-400" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-surface-50">{items.length} items logged</p>
                          <p className="text-xs text-surface-400">{timeLabel}</p>
                        </div>
                      </button>

                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-brand-400 tabular-nums">
                          {batchCalories} kcal
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteBatch(batchTime)}
                          className="text-surface-400 hover:text-danger transition-colors p-1"
                          aria-label="Delete meal batch"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleBatch(batchTime)}
                          className="text-surface-400 hover:text-surface-100 p-1"
                          aria-label={isExpanded ? 'Collapse items' : 'Expand items'}
                        >
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  )}

                  {isExpanded && (
                    <div className={isMulti ? 'border-t border-white/8' : ''}>
                      {items.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between p-4 border-b border-white/5 last:border-b-0 gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {!isMulti && (
                              <div className="w-9 h-9 rounded-lg bg-brand-500/15 flex items-center justify-center shrink-0">
                                <UtensilsCrossed className="w-4 h-4 text-brand-400" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-surface-50 truncate">
                                {entry.description}
                              </p>
                              <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1 text-xs font-mono tabular-nums">
                                <span className="text-brand-300">P {entry.protein}g</span>
                                <span className="text-teal-300">C {entry.carbs}g</span>
                                <span className="text-amber-300">F {entry.fat}g</span>
                                {entry.fiber > 0 && <span className="text-surface-400">Fiber {entry.fiber}g</span>}
                                {entry.sugar > 0 && <span className="text-surface-400">Sugar {entry.sugar}g</span>}
                                {entry.sodium > 0 && <span className="text-surface-400">Na {entry.sodium}mg</span>}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-sm font-bold text-brand-400 tabular-nums">
                              {entry.calories} kcal
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDelete(entry.id)}
                              className="text-surface-400 hover:text-danger transition-colors p-1"
                              aria-label={`Remove ${entry.description}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>

          {entries.length === 0 && (
            <div className="card text-center py-12">
              <UtensilsCrossed className="w-10 h-10 text-surface-500 mx-auto mb-3" />
              <p className="text-sm font-medium text-surface-200">No meals logged today yet</p>
              <p className="text-xs text-surface-400 mt-1">
                Describe your breakfast or click one of the quick examples above.
              </p>
            </div>
          )}
        </div>
      )}

      {entries.length > 0 && (
        <div className="card">
          <h2 className="text-sm font-semibold text-surface-100 mb-4 flex items-center gap-2">
            <Beaker className="w-4 h-4 text-brand-400" /> Today&apos;s Nutritional Totals
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
            {[
              { label: 'Calories', value: totals.calories, unit: 'kcal', color: '#eb4e2e' },
              { label: 'Protein', value: totals.protein, unit: 'g', color: '#fb7150' },
              { label: 'Carbs', value: totals.carbs, unit: 'g', color: '#2dd4bf' },
              { label: 'Fat', value: totals.fat, unit: 'g', color: '#f59e0b' },
            ].map((m) => (
              <div key={m.label} className="text-center p-3 rounded-xl bg-surface-900 border border-white/5">
                <p className="text-xl font-bold tabular-nums" style={{ color: m.color }}>
                  {m.value}
                </p>
                <p className="text-[11px] text-surface-400 mt-0.5">
                  {m.label} ({m.unit})
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            {[
              { label: 'Dietary Fiber', value: totals.fiber, unit: 'g', target: 25, color: '#2dd4bf' },
              { label: 'Added / Natural Sugar', value: totals.sugar, unit: 'g', target: 50, color: '#f59e0b' },
              { label: 'Sodium', value: totals.sodium, unit: 'mg', target: 2300, color: '#fb7150' },
            ].map((micro) => (
              <div key={micro.label}>
                <div className="flex justify-between text-xs mb-1 tabular-nums">
                  <span className="text-surface-300">{micro.label}</span>
                  <span className="font-mono" style={{ color: micro.color }}>
                    {micro.value}{micro.unit} / {micro.target}{micro.unit}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-surface-700 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min((micro.value / micro.target) * 100, 100)}%`,
                      background: micro.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          {macroTotal > 0 && (
            <div className="mt-5 pt-4 border-t border-white/10">
              <div className="flex justify-between text-[11px] text-surface-400 mb-2 tabular-nums">
                <span>Protein {Math.round((totals.protein / macroTotal) * 100)}%</span>
                <span>Carbs {Math.round((totals.carbs / macroTotal) * 100)}%</span>
                <span>Fat {Math.round((totals.fat / macroTotal) * 100)}%</span>
              </div>
              <div className="flex gap-1 h-2.5 rounded-full overflow-hidden">
                <div className="bg-brand-400" style={{ width: `${(totals.protein / macroTotal) * 100}%` }} />
                <div className="bg-teal-400" style={{ width: `${(totals.carbs / macroTotal) * 100}%` }} />
                <div className="bg-amber-400" style={{ width: `${(totals.fat / macroTotal) * 100}%` }} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}