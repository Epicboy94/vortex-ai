'use client';

import { useState } from 'react';
import { Brain, Flame, Utensils, Dumbbell, TrendingUp, Shield } from 'lucide-react';

function SpotlightTile({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const [coords, setCoords] = useState({ x: 0, y: 0, active: false });

  return (
    <div
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setCoords({ x: e.clientX - rect.left, y: e.clientY - rect.top, active: true });
      }}
      onPointerLeave={() => setCoords((prev) => ({ ...prev, active: false }))}
      className={`card relative overflow-hidden ${className}`}
    >
      {coords.active && (
        <div
          className="pointer-events-none absolute -inset-px transition-opacity duration-200"
          style={{
            background: `radial-gradient(360px circle at ${coords.x}px ${coords.y}px, rgba(235, 78, 46, 0.14), transparent 65%)`,
          }}
          aria-hidden="true"
        />
      )}
      <div className="relative z-10 h-full flex flex-col justify-between">{children}</div>
    </div>
  );
}

export default function BentoFeatures() {
  return (
    <section id="features" className="py-24 relative">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-14">
          <span className="label block mb-3">Platform Architecture</span>
          <h2 className="heading-lg text-surface-50 mb-4 text-balance">
            Designed like a training lab, simple enough for daily life
          </h2>
          <p className="body-lg">
            Every tool shares one live biometric model — your intake shapes your workouts, and your workouts inform your coach.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
          <SpotlightTile className="md:col-span-4">
            <div>
              <div className="w-10 h-10 rounded-lg bg-brand-500/15 flex items-center justify-center mb-4">
                <Brain className="w-5 h-5 text-brand-400" />
              </div>
              <h3 className="text-lg font-semibold text-surface-50 mb-2">Context-Aware VORTEX Coach</h3>
              <p className="text-sm text-surface-300 leading-relaxed max-w-xl">
                Unlike generic chatbots, VORTEX reads your live BMI, goal deficit/surplus, and today&apos;s logged food before answering — giving crisp, quantified steps in seconds.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {['Live TDEE Context', 'Food-Aware Replies', 'Bullet Action Plans'].map((pill) => (
                <span key={pill} className="text-xs px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-surface-200">
                  {pill}
                </span>
              ))}
            </div>
          </SpotlightTile>

          <SpotlightTile className="md:col-span-2">
            <div>
              <div className="w-10 h-10 rounded-lg bg-teal-500/15 flex items-center justify-center mb-4">
                <Shield className="w-5 h-5 text-teal-400" />
              </div>
              <h3 className="text-lg font-semibold text-surface-50 mb-2">Clinical Math</h3>
              <p className="text-sm text-surface-300 leading-relaxed">
                Mifflin-St Jeor BMR, activity-weighted TDEE, and goal-calibrated calorie targets.
              </p>
            </div>
            <div className="mt-6 rounded-lg bg-surface-950/80 border border-white/5 px-3 py-2 font-mono text-[11px] text-teal-300">
              10w + 6.25h - 5a + s
            </div>
          </SpotlightTile>

          <SpotlightTile className="md:col-span-2">
            <div>
              <div className="w-10 h-10 rounded-lg bg-brand-500/15 flex items-center justify-center mb-4">
                <Utensils className="w-5 h-5 text-brand-400" />
              </div>
              <h3 className="text-lg font-semibold text-surface-50 mb-2">Natural Food Logging</h3>
              <p className="text-sm text-surface-300 leading-relaxed">
                Split comma-separated meals into protein, carbs, fats, fiber, sugar, and sodium automatically.
              </p>
            </div>
            <p className="mt-5 text-xs text-surface-400 font-mono">USDA &middot; IFCT portions</p>
          </SpotlightTile>

          <SpotlightTile className="md:col-span-2">
            <div>
              <div className="w-10 h-10 rounded-lg bg-amber-500/15 flex items-center justify-center mb-4">
                <Dumbbell className="w-5 h-5 text-amber-400" />
              </div>
              <h3 className="text-lg font-semibold text-surface-50 mb-2">50% Burn Workouts</h3>
              <p className="text-sm text-surface-300 leading-relaxed">
                Log 1,000 kcal? Generate an adaptive 500 kcal circuit tailored to your age and fitness tier.
              </p>
            </div>
            <p className="mt-5 text-xs text-amber-300 font-medium">+50 XP per completed session</p>
          </SpotlightTile>

          <SpotlightTile className="md:col-span-2">
            <div>
              <div className="w-10 h-10 rounded-lg bg-brand-500/15 flex items-center justify-center mb-4">
                <Flame className="w-5 h-5 text-brand-400" />
              </div>
              <h3 className="text-lg font-semibold text-surface-50 mb-2">XP &amp; Pro Unlocks</h3>
              <p className="text-sm text-surface-300 leading-relaxed">
                Hit 7 to 365-day streak milestones and unlock Vortex Pro completely free at 2,000 XP.
              </p>
            </div>
            <div className="mt-5 flex items-center gap-1.5 text-xs font-mono text-surface-300">
              <span className="px-2 py-0.5 rounded bg-white/5">7d</span>
              <span className="px-2 py-0.5 rounded bg-white/5">30d</span>
              <span className="px-2 py-0.5 rounded bg-white/5">90d</span>
              <span className="px-2 py-0.5 rounded bg-brand-500/20 text-brand-300">2,000 XP</span>
            </div>
          </SpotlightTile>

          <SpotlightTile className="md:col-span-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="max-w-xl">
                <div className="flex items-center gap-2.5 mb-2">
                  <TrendingUp className="w-5 h-5 text-teal-400" />
                  <h3 className="text-lg font-semibold text-surface-50">
                    7-Day Net Balance &amp; Weekly Weight Telemetry
                  </h3>
                </div>
                <p className="text-sm text-surface-300">
                  Track intake vs. workout + resting metabolic burn hour by hour, paired with weekly weight trend curves and 16+ regional cuisine meal plans.
                </p>
              </div>
              <svg viewBox="0 0 220 56" className="w-56 h-14 shrink-0" aria-hidden="true">
                <path
                  d="M4 44 C 32 38, 48 18, 76 26 C 102 34, 126 12, 152 16 C 178 20, 196 8, 216 10"
                  fill="none"
                  stroke="#2dd4bf"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path
                  d="M4 48 C 36 42, 62 36, 94 38 C 122 40, 150 28, 180 26 C 198 25, 208 22, 216 20"
                  fill="none"
                  stroke="#fb7150"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </SpotlightTile>
        </div>
      </div>
    </section>
  );
}