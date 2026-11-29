'use client';

import { useRef, useState } from 'react';
import { motion, useScroll, useTransform, useMotionValueEvent } from 'framer-motion';
import { Brain, Dumbbell, UtensilsCrossed, Flame, CheckCircle2, Sparkles } from 'lucide-react';

const scenes = [
  {
    id: 'nutrition',
    step: '01',
    title: 'Natural-Language Macro Parser',
    subtitle: 'Type what you ate like a text message — no barcode hunting.',
    icon: UtensilsCrossed,
    badge: 'USDA + IFCT Grounded',
    input: '"2 chapati, 1 bowl dal tadka, grilled chicken breast, cucumber raita"',
    items: [
      { name: 'Whole Wheat Chapati (2 pcs)', cals: 210, p: 6, c: 42, f: 2 },
      { name: 'Yellow Dal Tadka (1 bowl)', cals: 185, p: 10, c: 24, f: 5 },
      { name: 'Grilled Chicken Breast (150g)', cals: 248, p: 46, c: 0, f: 5 },
      { name: 'Cucumber Raita (120g)', cals: 82, p: 4, c: 7, f: 4 },
    ],
    totalCals: 725,
    insight: 'High-protein balanced meal (66g protein). Fiber 9.4g, Sodium 610mg.',
  },
  {
    id: 'training',
    step: '02',
    title: 'Calorie-Matched Workout Engine',
    subtitle: 'Every workout targets 50% of today’s logged intake dynamically.',
    icon: Dumbbell,
    badge: '362 kcal Target Burn',
    input: 'Matched to 725 kcal lunch · Intermediate · Home or Gym',
    items: [
      { name: 'Kettlebell Swings (4 x 45s)', cals: 110, p: 0, c: 0, f: 0, tag: 'High · 8m' },
      { name: 'Incline Push-ups + Rows (4 sets)', cals: 95, p: 0, c: 0, f: 0, tag: 'Medium · 10m' },
      { name: 'Walking Lunges + Jump Squats', cals: 98, p: 0, c: 0, f: 0, tag: 'High · 7m' },
      { name: 'Hollow Hold & Mobility Finisher', cals: 59, p: 0, c: 0, f: 0, tag: 'Low · 5m' },
    ],
    totalCals: 362,
    insight: 'Completing all 4 blocks awards +50 XP and locks in your daily deficit.',
  },
  {
    id: 'coach',
    step: '03',
    title: 'Context-Aware VORTEX Coach',
    subtitle: 'Your coach sees your real BMI, today’s meals, and goal — zero generic tips.',
    icon: Brain,
    badge: 'Biometric Memory',
    input: '"Should I have a snack before evening training?"',
    items: [
      { name: 'Remaining Budget: 540 kcal before dinner', cals: 540, p: 0, c: 0, f: 0, tag: 'Target' },
      { name: 'Pre-Workout: 1 banana + 10g whey (160 kcal)', cals: 160, p: 9, c: 28, f: 1 },
      { name: 'Post-Workout Dinner: 380 kcal high-protein bowl', cals: 380, p: 36, c: 34, f: 10 },
      { name: 'Hydration Cue: 500ml water + pinch of sea salt', cals: 0, p: 0, c: 0, f: 0, tag: 'Recovery' },
    ],
    totalCals: 540,
    insight: 'Calculated from your 2,240 kcal cut target and 22.8 BMI.',
  },
];

export default function Scroll3DShowcase() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });

  const rotateX = useTransform(scrollYProgress, [0.08, 0.42, 0.85], [22, 0, -6]);
  const rotateY = useTransform(scrollYProgress, [0.08, 0.42, 0.85], [-8, 0, 5]);
  const scale = useTransform(scrollYProgress, [0.08, 0.42, 0.85], [0.9, 1, 0.96]);
  const chipYLeft = useTransform(scrollYProgress, [0.1, 0.8], [40, -45]);
  const chipYRight = useTransform(scrollYProgress, [0.1, 0.8], [-35, 45]);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (latest < 0.36) setActiveIndex(0);
    else if (latest < 0.62) setActiveIndex(1);
    else setActiveIndex(2);
  });

  const activeScene = scenes[activeIndex];
  const ActiveIcon = activeScene.icon;

  return (
    <section id="showcase" ref={containerRef} className="relative py-24 lg:min-h-[165vh]">
      <div className="lg:sticky lg:top-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <span className="label block mb-2">Interactive 3D Tour</span>
            <h2 className="heading-lg text-surface-50 text-balance">
              One workspace, adapting as you move
            </h2>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Product showcase views">
            {scenes.map((scene, idx) => (
              <button
                key={scene.id}
                type="button"
                role="tab"
                aria-selected={activeIndex === idx}
                onClick={() => setActiveIndex(idx)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all border ${
                  activeIndex === idx
                    ? 'bg-brand-500 text-white border-brand-400 shadow-lg shadow-brand-500/20'
                    : 'bg-surface-800/80 text-surface-300 border-white/10 hover:text-white hover:border-white/20'
                }`}
              >
                <span className="font-mono opacity-70 mr-1.5">{scene.step}</span>
                {scene.id === 'nutrition'
                  ? 'Meal Parser'
                  : scene.id === 'training'
                    ? 'Workout Engine'
                    : 'AI Coach'}
              </button>
            ))}
          </div>
        </div>

        <div className="relative" style={{ perspective: '1400px' }}>
          <motion.div
            style={{ rotateX, rotateY, scale, transformStyle: 'preserve-3d' }}
            className="relative rounded-2xl border border-white/12 bg-surface-900/95 shadow-[0_32px_90px_rgba(0,0,0,0.65)] overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-surface-950/80">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                <span className="ml-3 text-xs font-mono text-surface-400">
                  vortex.ai / dashboard / {activeScene.id}
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-500/15 border border-brand-500/25 text-[11px] font-medium text-brand-300">
                <Sparkles className="w-3 h-3" /> {activeScene.badge}
              </span>
            </div>

            <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-5">
                <div className="w-11 h-11 rounded-xl bg-brand-500/15 border border-brand-500/25 flex items-center justify-center">
                  <ActiveIcon className="w-5 h-5 text-brand-400" />
                </div>

                <div>
                  <h3 className="text-xl font-bold text-surface-50 mb-2">{activeScene.title}</h3>
                  <p className="text-sm text-surface-300 leading-relaxed">{activeScene.subtitle}</p>
                </div>

                <div className="rounded-xl bg-surface-950/90 border border-white/10 p-4">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-surface-400 mb-1.5">
                    Input Prompt
                  </p>
                  <p className="text-sm text-surface-100 leading-relaxed">{activeScene.input}</p>
                </div>

                <div className="rounded-xl bg-teal-500/10 border border-teal-400/20 p-4 flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-surface-200 leading-relaxed">{activeScene.insight}</p>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-xl bg-surface-950/75 border border-white/10 p-5 space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <span className="text-xs font-semibold text-surface-300">Structured Telemetry Output</span>
                  <span className="text-sm font-bold text-brand-400 tabular-nums">
                    {activeScene.totalCals} kcal
                  </span>
                </div>

                {activeScene.items.map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center justify-between gap-4 rounded-lg bg-surface-800/70 border border-white/5 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-surface-100 truncate">{row.name}</p>
                      {'tag' in row && row.tag ? (
                        <p className="text-[11px] text-surface-400 mt-0.5">{row.tag}</p>
                      ) : (
                        <p className="text-[11px] text-surface-400 mt-0.5 font-mono tabular-nums">
                          P {row.p}g &middot; C {row.c}g &middot; F {row.f}g
                        </p>
                      )}
                    </div>
                    <span className="text-xs font-bold text-surface-200 tabular-nums shrink-0 px-2.5 py-1 rounded-md bg-white/5">
                      {row.cals > 0 ? `${row.cals} kcal` : 'Habit'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          <motion.div
            style={{ y: chipYLeft }}
            className="hidden xl:flex items-center gap-2.5 absolute -left-8 top-1/3 rounded-xl bg-surface-800/95 border border-white/12 px-4 py-3 shadow-2xl pointer-events-none"
          >
            <Flame className="w-4 h-4 text-brand-400" />
            <div>
              <p className="text-[11px] text-surface-400">Live Streak</p>
              <p className="text-xs font-bold text-surface-50 tabular-nums">30 Days &middot; +500 XP</p>
            </div>
          </motion.div>

          <motion.div
            style={{ y: chipYRight }}
            className="hidden xl:flex items-center gap-2.5 absolute -right-8 bottom-1/4 rounded-xl bg-surface-800/95 border border-teal-400/20 px-4 py-3 shadow-2xl pointer-events-none"
          >
            <span className="w-2 h-2 rounded-full bg-teal-400" />
            <div>
              <p className="text-[11px] text-surface-400">BMR Accuracy</p>
              <p className="text-xs font-bold text-surface-50 tabular-nums">1,742 kcal/day</p>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}