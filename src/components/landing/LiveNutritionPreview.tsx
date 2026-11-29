'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Utensils, Flame, Dumbbell, Beaker } from 'lucide-react';

interface DemoMeal {
  id: string;
  label: string;
  query: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodium: number;
  workout: string;
}

const DEMO_MEALS: DemoMeal[] = [
  {
    id: 'indian',
    label: 'Desi High-Protein Thali',
    query: '2 chapati, paneer tikka 150g, yellow dal, cucumber raita',
    calories: 690,
    protein: 42,
    carbs: 68,
    fat: 24,
    fiber: 11,
    sodium: 640,
    workout: '22 min Kettlebell & Stair Intervals',
  },
  {
    id: 'salmon',
    label: 'Salmon Avocado Bowl',
    query: '180g grilled salmon, 1 cup jasmine rice, half avocado, edamame',
    calories: 740,
    protein: 48,
    carbs: 62,
    fat: 32,
    fiber: 9,
    sodium: 520,
    workout: '25 min Dumbbell Upper Push-Pull',
  },
  {
    id: 'oats',
    label: 'Recovery Protein Oats',
    query: '60g rolled oats, 1 scoop whey isolate, blueberries, 1 tbsp almond butter',
    calories: 485,
    protein: 36,
    carbs: 54,
    fat: 13,
    fiber: 8,
    sodium: 190,
    workout: '18 min Zone-2 Incline Walk + Core',
  },
];

export default function LiveNutritionPreview() {
  const [selectedId, setSelectedId] = useState<string>('indian');
  const [portion, setPortion] = useState<number>(1);

  const meal = DEMO_MEALS.find((m) => m.id === selectedId) ?? DEMO_MEALS[0];
  const cals = Math.round(meal.calories * portion);
  const protein = Math.round(meal.protein * portion);
  const carbs = Math.round(meal.carbs * portion);
  const fat = Math.round(meal.fat * portion);
  const fiber = Math.round(meal.fiber * portion * 10) / 10;
  const sodium = Math.round(meal.sodium * portion);
  const targetBurn = Math.round(cals * 0.5);

  const macroSum = Math.max(1, protein + carbs + fat);
  const pPct = Math.round((protein / macroSum) * 100);
  const cPct = Math.round((carbs / macroSum) * 100);
  const fPct = Math.max(0, 100 - pPct - cPct);

  return (
    <section id="demo" className="py-24 relative">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="label block mb-3">Interactive Sandbox</span>
          <h2 className="heading-lg text-surface-50 mb-3 text-balance">
            Test the nutrition-to-workout loop
          </h2>
          <p className="body-lg">
            Pick a meal and scale the portion to watch macros, micronutrients, and your 50% burn plan react in real time.
          </p>
        </div>

        <div className="card !p-6 sm:!p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-surface-400 mb-3">
                1. Choose a sample meal
              </p>
              <div className="space-y-2.5">
                {DEMO_MEALS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all ${
                      selectedId === item.id
                        ? 'bg-brand-500/12 border-brand-500/50 text-surface-50'
                        : 'bg-surface-900/70 border-white/8 text-surface-300 hover:border-white/20'
                    }`}
                  >
                    <p className="text-sm font-semibold">{item.label}</p>
                    <p className="text-xs text-surface-400 mt-1 line-clamp-1">{item.query}</p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-surface-400">
                  2. Portion scale
                </p>
                <span className="text-xs font-mono font-bold text-brand-400 tabular-nums">
                  {portion}x serving
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[0.75, 1, 1.5].map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => setPortion(scale)}
                    className={`py-2 rounded-lg text-xs font-semibold border transition-colors tabular-nums ${
                      portion === scale
                        ? 'bg-brand-500 text-white border-brand-400'
                        : 'bg-surface-900 text-surface-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    {scale}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl bg-surface-950/90 border border-white/10 p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-500/15 flex items-center justify-center">
                  <Utensils className="w-5 h-5 text-brand-400" />
                </div>
                <div>
                  <p className="text-xs text-surface-400">Parsed Energy</p>
                  <motion.p
                    key={cals}
                    initial={{ opacity: 0.5, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-2xl font-bold text-surface-50 tabular-nums"
                  >
                    {cals} kcal
                  </motion.p>
                </div>
              </div>

              <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-teal-500/10 border border-teal-400/25">
                <Dumbbell className="w-4 h-4 text-teal-400" />
                <div>
                  <p className="text-[11px] text-surface-400">50% Adaptive Workout</p>
                  <p className="text-xs font-semibold text-teal-300 tabular-nums">
                    Burn {targetBurn} kcal &middot; {meal.workout}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { name: 'Protein', val: protein, pct: pPct, color: 'text-brand-400' },
                { name: 'Carbs', val: carbs, pct: cPct, color: 'text-teal-400' },
                { name: 'Fat', val: fat, pct: fPct, color: 'text-amber-400' },
              ].map((m) => (
                <div key={m.name} className="rounded-lg bg-surface-800/80 border border-white/5 p-3.5 text-center">
                  <p className={`text-xl font-bold tabular-nums ${m.color}`}>{m.val}g</p>
                  <p className="text-xs text-surface-300 mt-0.5">{m.name}</p>
                  <p className="text-[11px] text-surface-500 font-mono tabular-nums">{m.pct}%</p>
                </div>
              ))}
            </div>

            <div>
              <div className="flex h-2.5 rounded-full overflow-hidden gap-0.5">
                <motion.div className="bg-brand-400" animate={{ width: `${pPct}%` }} transition={{ duration: 0.35 }} />
                <motion.div className="bg-teal-400" animate={{ width: `${cPct}%` }} transition={{ duration: 0.35 }} />
                <motion.div className="bg-amber-400" animate={{ width: `${fPct}%` }} transition={{ duration: 0.35 }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="flex items-center justify-between text-xs rounded-lg bg-white/[0.03] px-3.5 py-2.5 border border-white/5">
                <span className="flex items-center gap-1.5 text-surface-300">
                  <Beaker className="w-3.5 h-3.5 text-teal-400" /> Dietary Fiber
                </span>
                <span className="font-mono font-semibold text-surface-100 tabular-nums">{fiber}g / 25g</span>
              </div>
              <div className="flex items-center justify-between text-xs rounded-lg bg-white/[0.03] px-3.5 py-2.5 border border-white/5">
                <span className="flex items-center gap-1.5 text-surface-300">
                  <Flame className="w-3.5 h-3.5 text-amber-400" /> Sodium
                </span>
                <span className="font-mono font-semibold text-surface-100 tabular-nums">{sodium}mg / 2300mg</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}