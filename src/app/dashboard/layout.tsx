'use client';

import { useState, useEffect, ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Zap, LayoutDashboard, UtensilsCrossed, Dumbbell,
  Brain, ChefHat, Settings, LogOut, Menu, X, Flame, Trophy, Crown, Star,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { checkAndUpdateStreak, getStreakMilestone } from '@/lib/streak';
import { claimDailyLoginXP, getLevelFromXP, getXPForNextLevel, BADGES } from '@/lib/xp';

const navItems = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/food-log', label: 'Food Log', icon: UtensilsCrossed },
  { href: '/dashboard/training', label: 'Training', icon: Dumbbell },
  { href: '/dashboard/coach', label: 'AI Coach', icon: Brain },
  { href: '/dashboard/meal-planner', label: 'Meal Planner', icon: ChefHat },
  { href: '/dashboard/xp', label: 'XP & Rewards', icon: Trophy },
];

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userName, setUserName] = useState('Athlete');
  const [streak, setStreak] = useState(0);
  const [xp, setXP] = useState(0);
  const [level, setLevel] = useState(1);
  const [isPro, setIsPro] = useState(false);
  const [toasts, setToasts] = useState<Array<{ id: string; text: string; tone: 'brand' | 'amber' | 'teal' }>>([]);

  function pushToast(id: string, text: string, tone: 'brand' | 'amber' | 'teal', durationMs = 4200) {
    setToasts((prev) => [...prev.filter((t) => t.id !== id), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, durationMs);
  }

  useEffect(() => {
    const init = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('name, streak_count, xp, level, is_pro')
        .eq('user_id', user.id)
        .single();

      if (profile) {
        setUserName(profile.name || user.email?.split('@')[0] || 'Athlete');
        setXP(profile.xp || 0);
        setLevel(profile.level || getLevelFromXP(profile.xp || 0));
        setIsPro(Boolean(profile.is_pro));
      }

      const streakResult = await checkAndUpdateStreak(user.id);
      setStreak(streakResult.streak);
      if (streakResult.isNewDay) {
        const milestoneMsg = getStreakMilestone(streakResult.streak);
        if (milestoneMsg) pushToast('milestone', milestoneMsg, 'teal', 5000);
      }

      const xpResult = await claimDailyLoginXP(user.id);
      if (xpResult.awarded) {
        setXP(xpResult.newXP);
        setLevel(getLevelFromXP(xpResult.newXP));
        pushToast('daily-xp', '+25 XP Daily Check-in', 'amber', 3500);

        if (xpResult.newBadges.length > 0) {
          const badge = BADGES.find((b) => b.id === xpResult.newBadges[0]);
          if (badge) {
            pushToast('badge', `${badge.emoji} Badge Unlocked: ${badge.name}`, 'brand', 5000);
          }
        }
      }
    };
    init();
  }, [router]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/');
  };

  const levelProgress = getXPForNextLevel(xp);

  const renderNavLinks = (closeDrawer?: boolean) => (
    <nav className="flex-1 space-y-1" aria-label="Workspace navigation">
      {navItems.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={closeDrawer ? () => setSidebarOpen(false) : undefined}
            className={`sidebar-link relative ${active ? 'active' : ''}`}
          >
            <item.icon className="w-4 h-4 shrink-0" />
            <span>{item.label}</span>
            {item.href === '/dashboard/xp' && (
              <span className="ml-auto text-[11px] font-mono font-bold text-amber-400 tabular-nums">
                {xp}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#090d16]">
      <aside className="hidden lg:flex lg:w-64 flex-col fixed inset-y-0 z-40 border-r border-white/10 bg-surface-950/90 backdrop-blur-xl p-4">
        <Link href="/dashboard" className="flex items-center gap-2.5 mb-7 px-2">
          <div className="w-8 h-8 rounded-lg bg-brand-500 flex items-center justify-center shadow-sm shadow-brand-500/30">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-bold text-surface-50">
            Vortex<span className="text-brand-400">AI</span>
          </span>
        </Link>

        {renderNavLinks(false)}

        <div className="my-4 p-3 rounded-xl bg-surface-900 border border-white/8">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-surface-100">Level {level}</span>
            <span className="font-mono text-surface-400 tabular-nums">
              {levelProgress.current}/{levelProgress.needed} XP
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-700 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand-500 to-amber-400 transition-all duration-500"
              style={{ width: `${Math.min(100, levelProgress.progress)}%` }}
            />
          </div>
          {!isPro && (
            <p className="text-[11px] text-surface-400 mt-2 flex items-center gap-1">
              <Crown className="w-3 h-3 text-amber-400 shrink-0" />
              <span>{Math.max(0, 2000 - xp).toLocaleString()} XP to free Pro</span>
            </p>
          )}
        </div>

        <div className="border-t border-white/10 pt-3 space-y-1">
          <Link
            href="/dashboard/settings"
            className={`sidebar-link ${pathname === '/dashboard/settings' ? 'active' : ''}`}
          >
            <Settings className="w-4 h-4" /> Settings
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="sidebar-link w-full text-danger hover:bg-danger/10 hover:text-danger"
          >
            <LogOut className="w-4 h-4" /> Log out
          </button>
        </div>
      </aside>

      <AnimatePresence>
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation drawer">
            <motion.div
              className="absolute inset-0 bg-black/70"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSidebarOpen(false)}
            />
            <motion.div
              className="absolute left-0 top-0 bottom-0 w-64 bg-surface-950 border-r border-white/10 p-4 flex flex-col"
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.22 }}
            >
              <div className="flex items-center justify-between mb-6 px-1">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-brand-500 flex items-center justify-center">
                    <Zap className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-base font-bold text-surface-50">
                    Vortex<span className="text-brand-400">AI</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="p-1.5 rounded-lg text-surface-300 hover:text-white hover:bg-white/5"
                  aria-label="Close sidebar"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {renderNavLinks(true)}

              <div className="border-t border-white/10 pt-3 mt-4 space-y-1">
                <Link
                  href="/dashboard/settings"
                  onClick={() => setSidebarOpen(false)}
                  className={`sidebar-link ${pathname === '/dashboard/settings' ? 'active' : ''}`}
                >
                  <Settings className="w-4 h-4" /> Settings
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="sidebar-link w-full text-danger hover:bg-danger/10"
                >
                  <LogOut className="w-4 h-4" /> Log out
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="flex-1 lg:ml-64 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 glass">
          <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg text-surface-300 hover:text-white hover:bg-white/5"
                aria-label="Open navigation"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="truncate flex items-center gap-2">
                <span className="text-sm sm:text-base font-semibold text-surface-50 truncate">
                  Welcome back, <span className="gradient-text">{userName}</span>
                </span>
                {isPro && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-500 text-[10px] font-bold text-white shrink-0">
                    <Star className="w-2.5 h-2.5" /> PRO
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                href="/dashboard/xp"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 hover:bg-amber-500/20 transition-colors"
                aria-label={`Level ${level}, ${xp} XP`}
              >
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-amber-300 font-bold text-xs tabular-nums">Lv.{level}</span>
              </Link>

              <div
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-500/12 border border-brand-500/25"
                title="Current active streak"
              >
                <Flame className="w-3.5 h-3.5 text-brand-400 animate-flame" />
                <span className="text-brand-300 font-bold text-xs tabular-nums">{streak}d</span>
              </div>
            </div>
          </div>
        </header>

        <div className="fixed top-20 right-4 z-50 space-y-2 pointer-events-none" aria-live="polite">
          <AnimatePresence>
            {toasts.map((toast) => (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 40 }}
                className={`pointer-events-auto rounded-xl px-4 py-3 border shadow-xl backdrop-blur-md text-xs font-semibold ${
                  toast.tone === 'amber'
                    ? 'bg-surface-900/95 border-amber-500/35 text-amber-300'
                    : toast.tone === 'teal'
                      ? 'bg-surface-900/95 border-teal-400/35 text-teal-300'
                      : 'bg-surface-900/95 border-brand-500/35 text-brand-300'
                }`}
              >
                {toast.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}