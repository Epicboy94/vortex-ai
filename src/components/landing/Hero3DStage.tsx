'use client';

import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Flame, Activity, Utensils, Dumbbell, Sparkles } from 'lucide-react';

export default function Hero3DStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rotateX: 6, rotateY: -10 });

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rotateX: Number((-py * 16).toFixed(2)),
      rotateY: Number((px * 18).toFixed(2)),
    });
  }

  function resetTilt() {
    setTilt({ rotateX: 6, rotateY: -10 });
  }

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      className="relative py-6 select-none"
      style={{ perspective: '1200px' }}
    >
      <motion.div
        className="relative rounded-2xl border border-white/10 bg-surface-900/90 p-6 shadow-2xl shadow-black/60"
        animate={{ rotateX: tilt.rotateX, rotateY: tilt.rotateY }}
        transition={{ type: 'spring', stiffness: 160, damping: 20 }}
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div
          className="pointer-events-none absolute -inset-px rounded-2xl bg-gradient-to-br from-brand-500/20 via-transparent to-teal-400/15 opacity-70"
          aria-hidden="true"
        />

        <div
          className="relative flex items-center justify-between pb-4 mb-5 border-b border-white/10"
          style={{ transform: 'translateZ(20px)' }}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-400" />
            <span className="text-xs font-medium text-surface-200 tracking-wide">
              LIVE METABOLIC TELEMETRY
            </span>
          </div>
          <span className="text-[11px] font-mono text-surface-400 tabular-nums">
            TDEE 2,240 kcal
          </span>
        </div>

        <div
          className="relative grid grid-cols-1 sm:grid-cols-2 gap-5 items-center"
          style={{ transform: 'translateZ(35px)' }}
        >
          <div className="flex items-center gap-4">
            <div className="relative w-24 h-24 shrink-0">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="42" fill="none" strokeWidth="8" className="stroke-surface-700" />
                <motion.circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  strokeWidth="8"
                  strokeLinecap="round"
                  stroke="url(#heroRingGrad)"
                  strokeDasharray="264"
                  initial={{ strokeDashoffset: 264 }}
                  animate={{ strokeDashoffset: 78 }}
                  transition={{ duration: 1.2, ease: 'easeOut' }}
                />
                <defs>
                  <linearGradient id="heroRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fb7150" />
                    <stop offset="100%" stopColor="#2dd4bf" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-bold text-surface-50 tabular-nums">-340</span>
                <span className="text-[10px] text-teal-400 font-medium">NET KCAL</span>
              </div>
            </div>

            <div>
              <p className="text-xs text-surface-400 mb-1">Daily Balance</p>
              <p className="text-base font-semibold text-surface-50">Fat-Loss Zone</p>
              <p className="text-xs text-surface-400 mt-1 leading-relaxed">
                1,580 in &middot; 1,920 burned
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {[
              { label: 'Protein', grams: '128g / 150g', pct: 85, color: 'bg-brand-400' },
              { label: 'Carbs', grams: '142g / 190g', pct: 74, color: 'bg-teal-400' },
              { label: 'Fats', grams: '48g / 65g', pct: 72, color: 'bg-amber-400' },
            ].map((macro) => (
              <div key={macro.label}>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-surface-300 font-medium">{macro.label}</span>
                  <span className="text-surface-400 font-mono tabular-nums">{macro.grams}</span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-700 overflow-hidden">
                  <div className={`h-full rounded-full ${macro.color}`} style={{ width: `${macro.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div
          className="relative mt-6 pt-4 border-t border-white/10 grid grid-cols-3 gap-3"
          style={{ transform: 'translateZ(26px)' }}
        >
          <div className="rounded-lg bg-surface-800/90 border border-white/5 p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] text-surface-400 mb-1">
              <Utensils className="w-3 h-3 text-brand-400" /> Parsed
            </div>
            <p className="text-xs font-semibold text-surface-100 truncate">Paneer Bowl</p>
          </div>

          <div className="rounded-lg bg-surface-800/90 border border-white/5 p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] text-surface-400 mb-1">
              <Dumbbell className="w-3 h-3 text-teal-400" /> Burn Target
            </div>
            <p className="text-xs font-semibold text-surface-100 tabular-nums">420 kcal HIIT</p>
          </div>

          <div className="rounded-lg bg-surface-800/90 border border-white/5 p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] text-surface-400 mb-1">
              <Flame className="w-3 h-3 text-amber-400" /> Streak
            </div>
            <p className="text-xs font-semibold text-surface-100 tabular-nums">21 Days</p>
          </div>
        </div>

        <div
          className="hidden sm:flex items-center gap-2 absolute -top-4 -right-4 rounded-xl bg-surface-800 border border-white/15 px-3.5 py-2 shadow-xl"
          style={{ transform: 'translateZ(58px)' }}
        >
          <Sparkles className="w-3.5 h-3.5 text-brand-400" />
          <span className="text-xs font-medium text-surface-100">Mifflin-St Jeor Verified</span>
        </div>

        <div
          className="hidden sm:flex items-center gap-2 absolute -bottom-4 -left-4 rounded-xl bg-surface-800 border border-teal-400/25 px-3.5 py-2 shadow-xl"
          style={{ transform: 'translateZ(50px)' }}
        >
          <Activity className="w-3.5 h-3.5 text-teal-400" />
          <span className="text-xs font-medium text-surface-100 tabular-nums">BMR +68 kcal/hr</span>
        </div>
      </motion.div>
    </div>
  );
}