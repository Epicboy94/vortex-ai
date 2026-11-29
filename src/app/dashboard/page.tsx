'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import {
  Activity, Flame, Utensils, Dumbbell, TrendingUp,
  Target, Zap, Crown, ArrowRight, RefreshCw, AlertCircle,
} from 'lucide-react';
import { Line, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, Title, Tooltip, Legend, Filler, ArcElement,
} from 'chart.js';
import {
  calculateMetabolicBurn,
  getBMICategory,
  getGoalDisplay,
  getHoursElapsedToday,
} from '@/lib/fitness/metrics';
import {
  DashboardOverview,
  fetchDashboardOverview,
  getAuthenticatedUser,
} from '@/lib/data/workspace';

ChartJS.register(
  CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, Title, Tooltip, Legend, Filler, ArcElement
);

export default function DashboardPage() {
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [metabolicBurn, setMetabolicBurn] = useState(0);
  const [netCalories, setNetCalories] = useState(0);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const user = await getAuthenticatedUser();
      if (!user) return;
      const data = await fetchDashboardOverview(user.id);
      setOverview(data);
      setMetabolicBurn(data.metabolicBurn);
      setNetCalories(data.netCalories);
    } catch {
      setLoadError('Could not load dashboard metrics. Please try refreshing.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!overview?.profile?.bmr || overview.isFirstDay) return;
    const bmr = overview.profile.bmr;
    const interval = setInterval(() => {
      const nextMeta = calculateMetabolicBurn(bmr, getHoursElapsedToday());
      setMetabolicBurn(nextMeta);
      setNetCalories(overview.todayCalories - overview.todayBurn - nextMeta);
    }, 60_000);
    return () => clearInterval(interval);
  }, [overview]);

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard metrics">
        <div className="h-12 rounded-xl bg-surface-800/80 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-xl bg-surface-800/80 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-xl bg-surface-800/80 animate-pulse" />
          <div className="h-72 rounded-xl bg-surface-800/80 animate-pulse" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="card max-w-lg mx-auto text-center py-10" role="alert">
        <AlertCircle className="w-8 h-8 text-danger mx-auto mb-3" />
        <p className="text-sm text-surface-200 mb-4">{loadError}</p>
        <button type="button" onClick={loadData} className="btn-secondary !py-2 !px-4 !text-sm">
          <RefreshCw className="w-4 h-4" /> Retry
        </button>
      </div>
    );
  }

  const profile = overview?.profile;
  const todayCalories = overview?.todayCalories ?? 0;
  const todayBurn = overview?.todayBurn ?? 0;
  const isFirstDay = overview?.isFirstDay ?? true;
  const weeklySeries = overview?.weeklySeries ?? { dates: [], intake: [], burn: [] };

  const bmiCat = profile?.bmi ? getBMICategory(profile.bmi) : null;
  const goalInfo = getGoalDisplay(profile?.fitness_goal);
  const dailyTarget = profile?.tdee || 2000;
  const netColor =
    netCalories > dailyTarget * 0.3
      ? '#ef4444'
      : netCalories > 0
        ? '#f59e0b'
        : '#2dd4bf';

  const lineChartData = {
    labels: weeklySeries.dates,
    datasets: [
      {
        label: 'Calories In',
        data: weeklySeries.intake,
        borderColor: '#eb4e2e',
        backgroundColor: 'rgba(235, 78, 46, 0.14)',
        fill: true,
        tension: 0.35,
        pointBackgroundColor: '#eb4e2e',
      },
      {
        label: 'Workout Burn',
        data: weeklySeries.burn,
        borderColor: '#2dd4bf',
        backgroundColor: 'rgba(45, 212, 191, 0.12)',
        fill: true,
        tension: 0.35,
        pointBackgroundColor: '#2dd4bf',
      },
    ],
  };

  const barChartData = {
    labels: ['Eaten', 'Workout', 'Metabolism', 'Net'],
    datasets: [
      {
        data: [todayCalories, todayBurn, metabolicBurn, Math.abs(netCalories)],
        backgroundColor: [
          'rgba(235, 78, 46, 0.55)',
          'rgba(45, 212, 191, 0.55)',
          'rgba(245, 158, 11, 0.45)',
          `${netColor}55`,
        ],
        borderColor: ['#eb4e2e', '#2dd4bf', '#f59e0b', netColor],
        borderWidth: 1.5,
        borderRadius: 8,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    plugins: { legend: { labels: { color: '#94a3b8', font: { size: 11 } } } },
    scales: {
      x: { ticks: { color: '#64748b' }, grid: { color: 'rgba(255,255,255,0.04)' } },
      y: { ticks: { color: '#64748b' }, grid: { color: 'rgba(255,255,255,0.04)' } },
    },
  };

  const barOptions = {
    responsive: true,
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: '#94a3b8' }, grid: { display: false } },
      y: { ticks: { color: '#64748b' }, grid: { color: 'rgba(255,255,255,0.04)' } },
    },
  };

  const statCards = [
    {
      label: 'Calories Eaten',
      value: todayCalories.toLocaleString(),
      sub: `/ ${dailyTarget} kcal target`,
      icon: Utensils,
      color: '#eb4e2e',
    },
    {
      label: 'Workout Burn',
      value: todayBurn.toLocaleString(),
      sub: 'kcal active output',
      icon: Dumbbell,
      color: '#2dd4bf',
    },
    ...(!isFirstDay
      ? [
          {
            label: 'Metabolism Burn',
            value: metabolicBurn.toLocaleString(),
            sub: `kcal (${getHoursElapsedToday().toFixed(1)}h elapsed)`,
            icon: Flame,
            color: '#f59e0b',
          },
        ]
      : []),
    {
      label: 'Net Balance',
      value: `${netCalories > 0 ? '+' : ''}${netCalories.toLocaleString()}`,
      sub: netCalories <= 0 ? 'In deficit' : 'Caloric surplus',
      icon: Activity,
      color: netColor,
    },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {profile?.fitness_goal && (
        <motion.div
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-surface-900 border border-white/10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <div className="flex items-center gap-3">
            <Target className="w-4 h-4 text-brand-400 shrink-0" />
            <p className="text-sm text-surface-100">
              Active Goal: <span className="font-semibold text-brand-300">{goalInfo.label}</span>
              <span className="text-surface-400 ml-2 font-mono text-xs tabular-nums">
                &middot; {dailyTarget} kcal / day ({goalInfo.badge})
              </span>
            </p>
          </div>
          <Link href="/dashboard/settings" className="text-xs text-surface-300 hover:text-white">
            Adjust target &rarr;
          </Link>
        </motion.div>
      )}

      <div className={`grid grid-cols-2 ${isFirstDay ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-4`}>
        {statCards.map((stat, i) => (
          <motion.div
            key={stat.label}
            className="card"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-surface-400">{stat.label}</span>
              <stat.icon className="w-4 h-4" style={{ color: stat.color }} />
            </div>
            <p className="text-2xl font-bold text-surface-50 tabular-nums">{stat.value}</p>
            <p className="text-xs text-surface-400 mt-1 tabular-nums">{stat.sub}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-sm font-semibold text-surface-100 mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-brand-400" /> 7-Day Intake vs. Burn
          </h2>
          <Line data={lineChartData} options={chartOptions} />
        </div>

        <div className="card">
          <h2 className="text-sm font-semibold text-surface-100 mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4 text-teal-400" /> Today&apos;s Energy Balance
          </h2>
          <Bar data={barChartData} options={barOptions} />
        </div>
      </div>

      {profile?.bmi && bmiCat && (
        <div className="card">
          <h2 className="text-sm font-semibold text-surface-100 mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4 text-teal-400" /> Biometric Snapshot
          </h2>
          <div className="flex flex-col sm:flex-row items-center gap-7">
            <div className="relative w-32 h-32 shrink-0">
              <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                <circle cx="60" cy="60" r="52" strokeWidth="8" fill="none" className="progress-ring-bg" />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  strokeWidth="8"
                  fill="none"
                  stroke={bmiCat.color}
                  strokeDasharray={`${Math.min(327, (profile.bmi / 40) * 327)} 327`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold text-surface-50 tabular-nums">
                  {profile.bmi.toFixed(1)}
                </span>
                <span className="text-[10px] text-surface-400">BMI</span>
              </div>
            </div>

            <div className="flex-1">
              <p className="text-lg font-bold" style={{ color: bmiCat.color }}>
                {bmiCat.label}
              </p>
              <p className="text-sm text-surface-300 mt-1.5 leading-relaxed">{bmiCat.description}</p>
              <div className="mt-4 flex flex-wrap gap-6 text-sm tabular-nums">
                <div>
                  <p className="text-surface-400 text-xs">Height</p>
                  <p className="text-surface-50 font-semibold">{profile.height} cm</p>
                </div>
                <div>
                  <p className="text-surface-400 text-xs">Weight</p>
                  <p className="text-surface-50 font-semibold">{profile.weight} kg</p>
                </div>
                <div>
                  <p className="text-surface-400 text-xs">Resting BMR</p>
                  <p className="text-surface-50 font-semibold">{profile.bmr} kcal</p>
                </div>
                <div>
                  <p className="text-surface-400 text-xs">Daily Target</p>
                  <p className="text-surface-50 font-semibold">{profile.tdee} kcal</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            href: '/dashboard/food-log',
            label: 'Log Meal',
            desc: 'Instant macro & micronutrient breakdown',
            icon: Utensils,
            tone: 'bg-brand-500/15 text-brand-400',
          },
          {
            href: '/dashboard/training',
            label: 'Start Training',
            desc: 'Generate a 50% calorie burn workout',
            icon: Dumbbell,
            tone: 'bg-teal-500/15 text-teal-400',
          },
          {
            href: '/dashboard/coach',
            label: 'Ask AI Coach',
            desc: 'Personalized nutrition & training advice',
            icon: Zap,
            tone: 'bg-amber-500/15 text-amber-400',
          },
        ].map((action) => (
          <Link key={action.href} href={action.href} className="card-interactive !p-5 flex items-center gap-4">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${action.tone}`}>
              <action.icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-surface-50">{action.label}</p>
              <p className="text-xs text-surface-400 truncate">{action.desc}</p>
            </div>
          </Link>
        ))}
      </div>

      {profile && !profile.is_pro && (
        <div className="card !border-amber-500/25 !p-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5 text-amber-400" />
            </div>
            <div className="flex-1">
              <h3 className="text-base font-bold text-surface-50 mb-1">Unlock Vortex Pro Free</h3>
              <p className="text-sm text-surface-300 mb-3">
                Reach 2,000 XP through daily logging and completed workouts to unlock the 16-cuisine AI Meal Planner permanently.
              </p>
              <div className="flex items-center gap-3">
                <Link href="/dashboard/xp" className="btn-primary !py-2 !px-4 !text-xs">
                  View XP Progress <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <span className="text-xs font-mono text-surface-400 tabular-nums">
                  {(profile.xp || 0).toLocaleString()} / 2,000 XP
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}