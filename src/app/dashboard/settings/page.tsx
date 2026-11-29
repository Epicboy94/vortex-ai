'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  User, Ruler, Weight, Activity, Save, Loader2, LogOut,
  Scale, TrendingDown, TrendingUp, Crown, Gift, Mail,
  Lock, CheckCircle2, Clock, AlertCircle,
} from 'lucide-react';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, PointElement, LineElement,
  Title, Tooltip, Legend, Filler,
} from 'chart.js';
import { supabase } from '@/lib/supabase';
import { authedRequest, ApiError } from '@/lib/data/client-api';
import { saveProfileBiometrics } from '@/lib/data/workspace';
import { computeBiometrics } from '@/lib/fitness/metrics';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler);

interface WeightEntry {
  weight: number;
  logged_at: string;
}

export default function SettingsPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [activityLevel, setActivityLevel] = useState('');
  const [fitnessGoal, setFitnessGoal] = useState('be_healthy');

  // Weekly weight tracker
  const [newWeight, setNewWeight] = useState('');
  const [weightLoading, setWeightLoading] = useState(false);
  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>([]);
  const [lastWeightDate, setLastWeightDate] = useState('');

  // Server-authorized Admin panel (zero secrets or emails in client code)
  const [isAdmin, setIsAdmin] = useState(false);
  const [grantEmail, setGrantEmail] = useState('');
  const [grantLoading, setGrantLoading] = useState(false);
  const [grantResult, setGrantResult] = useState<{ success: boolean; message: string } | null>(null);

  // Two-step account deletion confirmation
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    const load = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const [{ data: profile }, { data: weights }] = await Promise.all([
        supabase.from('profiles').select('*').eq('user_id', user.id).single(),
        supabase
          .from('weight_logs')
          .select('weight, logged_at')
          .eq('user_id', user.id)
          .order('logged_at', { ascending: true })
          .limit(30),
      ]);

      if (profile) {
        setName(profile.name || '');
        setAge(String(profile.age || ''));
        setGender(profile.gender || '');
        setHeight(String(profile.height || ''));
        setWeight(String(profile.weight || ''));
        setActivityLevel(profile.activity_level || '');
        setFitnessGoal(profile.fitness_goal || 'be_healthy');
      }

      if (weights && weights.length > 0) {
        setWeightHistory(weights as WeightEntry[]);
        setLastWeightDate(weights[weights.length - 1].logged_at);
      }

      try {
        const status = await authedRequest<{ isAdmin: boolean }>('/api/admin/status');
        setIsAdmin(Boolean(status.isAdmin));
      } catch {
        setIsAdmin(false);
      }
    };
    load();
  }, []);

  async function handleSave() {
    setSaving(true);
    setProfileError('');
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      await saveProfileBiometrics(user.id, {
        name,
        age: Number(age),
        gender,
        heightCm: Number(height),
        weightKg: Number(weight),
        activityLevel,
        fitnessGoal,
      });

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setProfileError('Failed to save profile settings. Check your inputs and retry.');
    } finally {
      setSaving(false);
    }
  }

  async function handleLogWeight() {
    if (!newWeight || weightLoading) return;
    setWeightLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const w = Number(newWeight);
      await supabase.from('weight_logs').insert({ user_id: user.id, weight: w });

      await saveProfileBiometrics(user.id, {
        age: Number(age),
        gender,
        heightCm: Number(height),
        weightKg: w,
        activityLevel,
        fitnessGoal,
      });

      setWeight(String(w));
      setNewWeight('');

      const { data: weights } = await supabase
        .from('weight_logs')
        .select('weight, logged_at')
        .eq('user_id', user.id)
        .order('logged_at', { ascending: true })
        .limit(30);

      if (weights) {
        setWeightHistory(weights as WeightEntry[]);
        setLastWeightDate(weights[weights.length - 1]?.logged_at || '');
      }
    } finally {
      setWeightLoading(false);
    }
  }

  async function handleGrantPro() {
    if (!grantEmail.trim() || grantLoading) return;
    setGrantLoading(true);
    setGrantResult(null);

    try {
      const data = await authedRequest<{ success: boolean; message: string }>(
        '/api/admin/grant-pro',
        { body: { email: grantEmail.trim() } }
      );
      setGrantResult({ success: true, message: data.message });
      setGrantEmail('');
    } catch (err) {
      setGrantResult({
        success: false,
        message: err instanceof ApiError ? err.message : 'Unable to grant Pro access.',
      });
    } finally {
      setGrantLoading(false);
    }
  }

  async function handleDeleteAccount() {
    setDeletingAccount(true);
    try {
      await authedRequest('/api/account/delete', { method: 'POST' });
      await supabase.auth.signOut();
      router.replace('/');
    } catch {
      setDeletingAccount(false);
      setConfirmDeleteOpen(false);
      setProfileError('Could not complete account deletion right now.');
    }
  }

  const daysSinceLastLog = lastWeightDate
    ? Math.floor((Date.now() - new Date(lastWeightDate).getTime()) / (1000 * 60 * 60 * 24))
    : 999;
  const daysUntilNextLog = Math.max(0, 7 - daysSinceLastLog);
  const canLogWeight = daysSinceLastLog >= 7 || !lastWeightDate;

  const weightChange =
    weightHistory.length >= 2
      ? (weightHistory[weightHistory.length - 1].weight - weightHistory[0].weight).toFixed(1)
      : null;

  const liveBiometrics =
    Number(height) >= 100 && Number(weight) >= 30 && Number(age) >= 13 && gender
      ? computeBiometrics({
          weightKg: Number(weight),
          heightCm: Number(height),
          age: Number(age),
          gender,
          activityLevel: activityLevel || 'moderate',
          fitnessGoal: fitnessGoal || 'be_healthy',
        })
      : null;

  const weightChartData = {
    labels: weightHistory.map((w) =>
      new Date(w.logged_at).toLocaleDateString('en', { month: 'short', day: 'numeric' })
    ),
    datasets: [
      {
        label: 'Weight (kg)',
        data: weightHistory.map((w) => w.weight),
        borderColor: '#eb4e2e',
        backgroundColor: 'rgba(235, 78, 46, 0.14)',
        fill: true,
        tension: 0.35,
        pointBackgroundColor: '#eb4e2e',
      },
    ],
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-surface-50 mb-1">Settings</h1>
        <p className="text-sm text-surface-400">
          Keep your biometrics calibrated for accurate calorie and training targets.
        </p>
      </div>

      {profileError && (
        <div className="p-3 rounded-lg bg-danger/10 border border-danger/25 text-danger text-sm flex items-center gap-2" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{profileError}</span>
        </div>
      )}

      {/* Weekly Weight Check-in */}
      <div className="card space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-surface-100 flex items-center gap-2">
            <Scale className="w-4 h-4 text-brand-400" /> Weekly Weight Log
          </h2>
          {canLogWeight ? (
            <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/25 text-amber-300 text-[11px] font-semibold">
              Check-in Ready
            </span>
          ) : (
            <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-900 border border-white/10 text-surface-400 text-[11px]">
              <Clock className="w-3 h-3" /> Next in {daysUntilNextLog}d
            </span>
          )}
        </div>

        <div className="flex gap-3">
          <label htmlFor="weight-checkin" className="sr-only">New weight in kg</label>
          <input
            id="weight-checkin"
            type="number"
            step="0.1"
            value={newWeight}
            onChange={(e) => setNewWeight(e.target.value)}
            className="input-field flex-1"
            placeholder="Current weight (kg)"
          />
          <button
            type="button"
            onClick={handleLogWeight}
            disabled={weightLoading || !newWeight || !canLogWeight}
            className="btn-primary !px-5 disabled:opacity-50"
          >
            {weightLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : canLogWeight ? (
              'Log'
            ) : (
              <Lock className="w-4 h-4" />
            )}
          </button>
        </div>

        {weightChange && (
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-surface-900 border border-white/5 text-xs">
            {Number(weightChange) <= 0 ? (
              <TrendingDown className="w-4 h-4 text-teal-400" />
            ) : (
              <TrendingUp className="w-4 h-4 text-amber-400" />
            )}
            <span className="text-surface-200 tabular-nums">
              Overall change: <strong>{Number(weightChange) > 0 ? `+${weightChange}` : weightChange} kg</strong>
            </span>
          </div>
        )}

        {weightHistory.length >= 2 && (
          <Line
            data={weightChartData}
            options={{
              responsive: true,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: '#64748b' }, grid: { color: 'rgba(255,255,255,0.04)' } },
                y: { ticks: { color: '#64748b' }, grid: { color: 'rgba(255,255,255,0.04)' } },
              },
            }}
          />
        )}
      </div>

      {/* Profile Form */}
      <div className="card space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-surface-100">Biometrics &amp; Goal</h2>
          {liveBiometrics && (
            <span className="text-xs font-mono text-brand-300 tabular-nums">
              Target: {liveBiometrics.dailyTargetCalories} kcal/day
            </span>
          )}
        </div>

        <div>
          <label htmlFor="settings-name" className="block text-xs font-medium text-surface-300 mb-1.5 flex items-center gap-1.5">
            <User className="w-3.5 h-3.5" /> Name
          </label>
          <input
            id="settings-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input-field"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="settings-height" className="block text-xs font-medium text-surface-300 mb-1.5 flex items-center gap-1.5">
              <Ruler className="w-3.5 h-3.5" /> Height (cm)
            </label>
            <input
              id="settings-height"
              type="number"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="settings-weight" className="block text-xs font-medium text-surface-300 mb-1.5 flex items-center gap-1.5">
              <Weight className="w-3.5 h-3.5" /> Weight (kg)
            </label>
            <input
              id="settings-weight"
              type="number"
              step="0.1"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="input-field"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="settings-age" className="block text-xs font-medium text-surface-300 mb-1.5">Age</label>
            <input
              id="settings-age"
              type="number"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="settings-gender" className="block text-xs font-medium text-surface-300 mb-1.5">Gender</label>
            <select
              id="settings-gender"
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="input-field"
            >
              <option value="">Select</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="settings-activity" className="block text-xs font-medium text-surface-300 mb-1.5 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5" /> Activity Level
          </label>
          <select
            id="settings-activity"
            value={activityLevel}
            onChange={(e) => setActivityLevel(e.target.value)}
            className="input-field"
          >
            <option value="">Select</option>
            <option value="sedentary">Sedentary</option>
            <option value="light">Lightly Active</option>
            <option value="moderate">Moderately Active</option>
            <option value="active">Very Active</option>
            <option value="very_active">Athlete / Physical Job</option>
          </select>
        </div>

        <div>
          <label htmlFor="settings-goal" className="block text-xs font-medium text-surface-300 mb-1.5">Fitness Goal</label>
          <select
            id="settings-goal"
            value={fitnessGoal}
            onChange={(e) => setFitnessGoal(e.target.value)}
            className="input-field"
          >
            <option value="lose_weight">🔥 Lose Weight</option>
            <option value="be_healthy">❤️ Maintain &amp; Thrive</option>
            <option value="build_muscle">🏋️ Build Muscle</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="btn-primary w-full !py-3"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saved ? 'Saved!' : 'Save Biometrics'}
        </button>
      </div>

      {/* Server-Verified Admin Pro Panel */}
      {isAdmin && (
        <motion.div className="card !border-amber-500/25" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 flex items-center justify-center">
              <Gift className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2 className="text-amber-300 font-semibold text-sm">Admin: Grant Pro Access</h2>
              <p className="text-surface-400 text-xs">Verified server-side via active admin session</p>
            </div>
          </div>

          <div className="flex gap-3">
            <div className="relative flex-1">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" aria-hidden="true" />
              <input
                type="email"
                value={grantEmail}
                onChange={(e) => {
                  setGrantEmail(e.target.value);
                  setGrantResult(null);
                }}
                className="input-field !pl-10"
                placeholder="member@example.com"
                aria-label="Member email to grant Pro"
              />
            </div>
            <button
              type="button"
              onClick={handleGrantPro}
              disabled={grantLoading || !grantEmail.trim()}
              className="btn-primary !px-5 disabled:opacity-50"
              aria-label="Grant Pro"
            >
              {grantLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crown className="w-4 h-4" />}
            </button>
          </div>

          {grantResult && (
            <div
              className={`mt-3 p-3 rounded-lg text-xs flex items-center gap-2 ${
                grantResult.success
                  ? 'bg-teal-500/10 border border-teal-400/25 text-teal-300'
                  : 'bg-danger/10 border border-danger/25 text-danger'
              }`}
              role="status"
            >
              {grantResult.success && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{grantResult.message}</span>
            </div>
          )}
        </motion.div>
      )}

      {/* Danger Zone */}
      <div className="card !border-danger/25">
        <h2 className="text-danger font-semibold text-sm mb-2">Danger Zone</h2>
        <p className="text-xs text-surface-400 mb-4 leading-relaxed">
          Permanently erase your account, biometric profile, food logs, workout history, and chat messages.
        </p>

        {!confirmDeleteOpen ? (
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-danger/35 text-danger hover:bg-danger/10 transition-colors text-xs font-semibold"
          >
            <LogOut className="w-4 h-4" /> Delete Account
          </button>
        ) : (
          <div className="p-4 rounded-xl bg-danger/10 border border-danger/25 space-y-3">
            <p className="text-xs font-semibold text-surface-100">
              This action is irreversible. Are you sure you want to delete everything?
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deletingAccount}
                className="px-4 py-2 rounded-lg bg-danger text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5"
              >
                {deletingAccount && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Yes, permanently delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                disabled={deletingAccount}
                className="btn-ghost !text-xs"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}