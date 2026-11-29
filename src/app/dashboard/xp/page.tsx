'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Trophy, Star, Zap, Lock, Crown, Flame, Target } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { BADGES, getLevelFromXP, getXPForNextLevel, getEarnedBadges } from '@/lib/xp';

export default function XPPage() {
  const [xp, setXP] = useState(0);
  const [level, setLevel] = useState(1);
  const [badges, setBadges] = useState<string[]>([]);
  const [isPro, setIsPro] = useState(false);

  useEffect(() => {
    const load = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('xp, level, badges, is_pro')
        .eq('user_id', user.id)
        .single();

      if (profile) {
        setXP(profile.xp || 0);
        setLevel(profile.level || getLevelFromXP(profile.xp || 0));
        setBadges(Array.isArray(profile.badges) ? profile.badges : []);
        setIsPro(Boolean(profile.is_pro));
      }
    };
    load();
  }, []);

  const { current, needed, progress } = getXPForNextLevel(xp);
  const earnedBadges = getEarnedBadges(xp);
  const proProgress = Math.min((xp / 2000) * 100, 100);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-surface-50 mb-1 flex items-center gap-2">
          <Trophy className="w-6 h-6 text-amber-400" /> XP &amp; Rewards
        </h1>
        <p className="text-sm text-surface-400">
          Stay consistent to level up, collect milestone badges, and unlock Vortex Pro permanently at 2,000 XP.
        </p>
      </div>

      {/* Level Card */}
      <div className="card !p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-brand-500 flex items-center justify-center shadow-lg shadow-brand-500/25">
              <span className="text-2xl font-black text-white tabular-nums">{level}</span>
            </div>
            <div>
              <p className="text-lg font-bold text-surface-50">Level {level}</p>
              <p className="text-sm text-surface-400 tabular-nums">{xp.toLocaleString()} Total XP</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/25">
            <Zap className="w-4 h-4 text-amber-400" />
            <span className="text-amber-300 font-bold text-sm tabular-nums">{xp}</span>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs text-surface-400 mb-1.5 tabular-nums">
            <span>Level {level}</span>
            <span>Level {level + 1}</span>
          </div>
          <div className="h-2.5 rounded-full bg-surface-700 overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-brand-500 to-amber-400"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
            />
          </div>
          <p className="text-xs text-surface-400 mt-1.5 tabular-nums">
            {current} / {needed} XP to Level {level + 1}
          </p>
        </div>
      </div>

      {/* Pro Unlock Status */}
      {!isPro ? (
        <div className="card !border-amber-500/25">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center">
              <Crown className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-surface-50">Free Vortex Pro Path</h2>
              <p className="text-xs text-surface-400">
                Reach 2,000 XP to unlock the full Meal Planner and Recipe Studio forever.
              </p>
            </div>
          </div>

          <div className="h-3 rounded-full bg-surface-700 overflow-hidden mb-2">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-brand-500"
              initial={{ width: 0 }}
              animate={{ width: `${proProgress}%` }}
              transition={{ duration: 1, ease: 'easeOut' }}
            />
          </div>
          <div className="flex justify-between text-xs tabular-nums">
            <span className="text-surface-400">{xp.toLocaleString()} / 2,000 XP</span>
            <span className="text-amber-300 font-semibold">
              {xp >= 2000 ? 'Unlocked!' : `${(2000 - xp).toLocaleString()} XP remaining`}
            </span>
          </div>
        </div>
      ) : (
        <div className="card !border-amber-500/35 !bg-amber-500/5 flex items-center gap-3.5">
          <Crown className="w-8 h-8 text-amber-400 shrink-0" />
          <div>
            <h2 className="text-base font-bold text-amber-300">Vortex Pro Active</h2>
            <p className="text-sm text-surface-300">All premium meal planning and coaching features are unlocked.</p>
          </div>
        </div>
      )}

      {/* Earning Guide */}
      <div className="card">
        <h2 className="text-sm font-semibold text-surface-100 mb-4 flex items-center gap-2">
          <Star className="w-4 h-4 text-amber-400" /> Ways to Earn XP
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { action: 'Daily Check-in', xp: '+25 XP', icon: '📆', color: 'text-teal-400' },
            { action: 'Log a Meal', xp: '+10 XP', icon: '🍽️', color: 'text-brand-300' },
            { action: 'Complete AI Workout', xp: '+50 XP', icon: '💪', color: 'text-amber-300' },
            { action: 'Generate Meal Plan', xp: '+15 XP', icon: '🥗', color: 'text-teal-300' },
            { action: '7-Day Streak Bonus', xp: '+100 XP', icon: '🔥', color: 'text-brand-400' },
            { action: '30-Day Streak Bonus', xp: '+500 XP', icon: '🏆', color: 'text-amber-400' },
          ].map((item) => (
            <div
              key={item.action}
              className="flex items-center gap-3 p-3 rounded-xl bg-surface-900 border border-white/5"
            >
              <span className="text-lg">{item.icon}</span>
              <span className="text-sm text-surface-100 font-medium flex-1">{item.action}</span>
              <span className={`text-xs font-mono font-bold tabular-nums ${item.color}`}>{item.xp}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Badges */}
      <div className="card">
        <h2 className="text-sm font-semibold text-surface-100 mb-4 flex items-center gap-2">
          <Flame className="w-4 h-4 text-brand-400" /> Milestone Badges
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {BADGES.map((badge) => {
            const isEarned =
              badges.includes(badge.id) || earnedBadges.some((b) => b.id === badge.id);
            return (
              <div
                key={badge.id}
                className={`relative p-4 rounded-xl text-center border ${
                  isEarned
                    ? 'bg-brand-500/10 border-brand-500/30'
                    : 'bg-surface-900/60 border-white/5 opacity-55'
                }`}
              >
                {!isEarned && <Lock className="w-3.5 h-3.5 text-surface-500 absolute top-2.5 right-2.5" />}
                <span className="text-3xl block mb-2">{badge.emoji}</span>
                <p className={`text-sm font-semibold ${isEarned ? 'text-surface-50' : 'text-surface-400'}`}>
                  {badge.name}
                </p>
                <p className="text-xs text-surface-400 mt-0.5">{badge.description}</p>
                <p className="text-xs font-mono mt-2 text-brand-300 tabular-nums">
                  {badge.xpRequired.toLocaleString()} XP
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card !p-4 flex items-start gap-3">
        <Target className="w-5 h-5 text-brand-400 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-surface-50">Consistency Strategy</p>
          <p className="text-xs text-surface-400 mt-1 leading-relaxed">
            Logging meals and finishing one workout daily accumulates over 85 XP per day. Combined with the 7-day and 30-day streak milestones, you can unlock Vortex Pro free in under a month.
          </p>
        </div>
      </div>
    </div>
  );
}