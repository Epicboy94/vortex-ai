'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Zap, ArrowRight, ArrowLeft, Activity, Ruler, Weight,
  Calendar, User2, Loader2, Target, AlertCircle,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { computeBiometrics, getLocalDateKey } from '@/lib/fitness/metrics';

const ACTIVITY_OPTIONS = [
  { value: 'sedentary', label: 'Sedentary', desc: 'Desk work, minimal daily movement' },
  { value: 'light', label: 'Lightly Active', desc: 'Light sessions 1-3 days per week' },
  { value: 'moderate', label: 'Moderately Active', desc: 'Structured workouts 3-5 days per week' },
  { value: 'active', label: 'Very Active', desc: 'Intense training 6-7 days per week' },
  { value: 'very_active', label: 'Athlete / Physical Job', desc: 'High daily output or twice-daily training' },
];

const GOAL_OPTIONS = [
  { value: 'lose_weight', label: 'Lose Weight', emoji: '🔥', desc: 'Sustainable 500 kcal daily deficit' },
  { value: 'be_healthy', label: 'Maintain & Thrive', emoji: '❤️', desc: 'Balanced maintenance calories & energy' },
  { value: 'build_muscle', label: 'Build Muscle', emoji: '🏋️', desc: 'Controlled 300 kcal hypertrophy surplus' },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [gender, setGender] = useState('');
  const [age, setAge] = useState('25');
  const [heightCm, setHeightCm] = useState('172');
  const [weightKg, setWeightKg] = useState('70');
  const [activityLevel, setActivityLevel] = useState('');
  const [fitnessGoal, setFitnessGoal] = useState('');

  const biometrics =
    heightCm && weightKg && age && gender
      ? computeBiometrics({
          weightKg: Number(weightKg),
          heightCm: Number(heightCm),
          age: Number(age),
          gender,
          activityLevel: activityLevel || 'moderate',
          fitnessGoal: fitnessGoal || 'be_healthy',
        })
      : null;

  async function handleFinish() {
    setSaving(true);
    setErrorMsg('');

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }

      const snapshot = computeBiometrics({
        weightKg: Number(weightKg),
        heightCm: Number(heightCm),
        age: Number(age),
        gender,
        activityLevel,
        fitnessGoal,
      });

      const { error } = await supabase.from('profiles').upsert(
        {
          user_id: user.id,
          gender,
          age: Number(age),
          height: Number(heightCm),
          weight: Number(weightKg),
          activity_level: activityLevel,
          fitness_goal: fitnessGoal,
          bmi: snapshot.bmi,
          bmr: snapshot.bmr,
          tdee: snapshot.dailyTargetCalories,
          streak_count: 1,
          last_active_date: getLocalDateKey(),
          xp: 0,
          level: 1,
          badges: [],
          is_pro: false,
        },
        { onConflict: 'user_id' }
      );

      if (error) throw error;

      await supabase.from('weight_logs').insert({
        user_id: user.id,
        weight: Number(weightKg),
      });

      router.replace('/dashboard');
    } catch {
      setErrorMsg('Could not save your profile right now. Please try again.');
      setSaving(false);
    }
  }

  const steps = [
    {
      title: 'Biological sex',
      subtitle: 'Used only for the Mifflin-St Jeor metabolic equation.',
      icon: User2,
      valid: Boolean(gender),
      content: (
        <div className="grid grid-cols-2 gap-4">
          {[
            { value: 'male', label: 'Male', emoji: '👨' },
            { value: 'female', label: 'Female', emoji: '👩' },
          ].map((g) => (
            <button
              key={g.value}
              type="button"
              onClick={() => setGender(g.value)}
              className={`card-interactive text-center !p-6 ${
                gender === g.value ? '!border-brand-500 !bg-brand-500/12' : ''
              }`}
            >
              <span className="text-4xl block mb-2">{g.emoji}</span>
              <span className="text-sm font-semibold text-surface-50">{g.label}</span>
            </button>
          ))}
        </div>
      ),
    },
    {
      title: 'Your age',
      subtitle: 'Resting metabolic rate shifts slightly by age.',
      icon: Calendar,
      valid: Number(age) >= 13 && Number(age) <= 100,
      content: (
        <div className="max-w-xs mx-auto text-center">
          <label htmlFor="onboard-age" className="sr-only">Age in years</label>
          <input
            id="onboard-age"
            type="number"
            value={age}
            onChange={(e) => setAge(e.target.value)}
            className="input-field text-center text-3xl font-bold tabular-nums"
            min={13}
            max={100}
          />
          <p className="text-xs text-surface-400 mt-3">Must be between 13 and 100 years</p>
        </div>
      ),
    },
    {
      title: 'Your height',
      subtitle: 'Measured in centimeters.',
      icon: Ruler,
      valid: Number(heightCm) >= 100 && Number(heightCm) <= 250,
      content: (
        <div className="max-w-xs mx-auto text-center">
          <label htmlFor="onboard-height" className="sr-only">Height in centimeters</label>
          <input
            id="onboard-height"
            type="number"
            value={heightCm}
            onChange={(e) => setHeightCm(e.target.value)}
            className="input-field text-center text-3xl font-bold tabular-nums"
            min={100}
            max={250}
          />
          <p className="text-xs text-surface-400 mt-3">cm (100 - 250)</p>
        </div>
      ),
    },
    {
      title: 'Current weight',
      subtitle: 'You can update this weekly from Settings.',
      icon: Weight,
      valid: Number(weightKg) >= 30 && Number(weightKg) <= 300,
      content: (
        <div className="max-w-xs mx-auto text-center">
          <label htmlFor="onboard-weight" className="sr-only">Weight in kilograms</label>
          <input
            id="onboard-weight"
            type="number"
            step="0.1"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            className="input-field text-center text-3xl font-bold tabular-nums"
            min={30}
            max={300}
          />
          <p className="text-xs text-surface-400 mt-3">kg (30 - 300)</p>
        </div>
      ),
    },
    {
      title: 'Weekly activity level',
      subtitle: 'Calibrates your daily Total Energy Expenditure.',
      icon: Activity,
      valid: Boolean(activityLevel),
      content: (
        <div className="space-y-2.5">
          {ACTIVITY_OPTIONS.map((lvl) => (
            <button
              key={lvl.value}
              type="button"
              onClick={() => setActivityLevel(lvl.value)}
              className={`w-full text-left p-4 rounded-xl border transition-all ${
                activityLevel === lvl.value
                  ? 'bg-brand-500/12 border-brand-500/60'
                  : 'bg-surface-900/70 border-white/8 hover:border-white/20'
              }`}
            >
              <p className="text-sm font-semibold text-surface-50">{lvl.label}</p>
              <p className="text-xs text-surface-400 mt-0.5">{lvl.desc}</p>
            </button>
          ))}
        </div>
      ),
    },
    {
      title: 'Primary goal',
      subtitle: 'Sets your daily calorie budget and AI Coach priorities.',
      icon: Target,
      valid: Boolean(fitnessGoal),
      content: (
        <div className="space-y-3">
          {GOAL_OPTIONS.map((g) => (
            <button
              key={g.value}
              type="button"
              onClick={() => setFitnessGoal(g.value)}
              className={`w-full flex items-center gap-4 text-left p-4 rounded-xl border transition-all ${
                fitnessGoal === g.value
                  ? 'bg-brand-500/12 border-brand-500/60'
                  : 'bg-surface-900/70 border-white/8 hover:border-white/20'
              }`}
            >
              <span className="text-2xl">{g.emoji}</span>
              <div>
                <p className="text-sm font-semibold text-surface-50">{g.label}</p>
                <p className="text-xs text-surface-400 mt-0.5">{g.desc}</p>
              </div>
            </button>
          ))}
        </div>
      ),
    },
    {
      title: 'Your biometric blueprint',
      subtitle: 'Computed live from your profile inputs.',
      icon: Zap,
      valid: Boolean(biometrics),
      content: biometrics ? (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row items-center gap-6 p-5 rounded-xl bg-surface-950/80 border border-white/10">
            <div
              className="w-28 h-28 rounded-full flex flex-col items-center justify-center shrink-0"
              style={{ border: `4px solid ${biometrics.bmiCategory.color}` }}
            >
              <span className="text-2xl font-bold text-surface-50 tabular-nums">{biometrics.bmi}</span>
              <span className="text-[11px] text-surface-400">BMI</span>
            </div>
            <div>
              <p className="text-base font-bold" style={{ color: biometrics.bmiCategory.color }}>
                {biometrics.bmiCategory.label}
              </p>
              <p className="text-xs text-surface-300 mt-1 leading-relaxed">
                {biometrics.bmiCategory.description}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-surface-900/90 border border-white/10 p-3.5">
              <p className="text-[11px] text-surface-400">Resting BMR</p>
              <p className="text-lg font-bold text-surface-50 tabular-nums mt-0.5">{biometrics.bmr}</p>
              <p className="text-[10px] text-surface-500">kcal / day</p>
            </div>
            <div className="rounded-xl bg-surface-900/90 border border-white/10 p-3.5">
              <p className="text-[11px] text-surface-400">Maintenance</p>
              <p className="text-lg font-bold text-surface-50 tabular-nums mt-0.5">{biometrics.baseTdee}</p>
              <p className="text-[10px] text-surface-500">kcal / day</p>
            </div>
            <div className="rounded-xl bg-brand-500/12 border border-brand-500/30 p-3.5">
              <p className="text-[11px] text-brand-300">Daily Target</p>
              <p className="text-lg font-bold text-surface-50 tabular-nums mt-0.5">{biometrics.dailyTargetCalories}</p>
              <p className="text-[10px] text-brand-300">kcal / day</p>
            </div>
          </div>
        </div>
      ) : null,
    },
  ];

  const current = steps[step];
  const StepIcon = current.icon;

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden px-4 py-12 bg-grid-pattern">
      <div className="bg-mesh bg-mesh-brand -top-32 -left-32" aria-hidden="true" />
      <div className="bg-mesh bg-mesh-blue -bottom-32 -right-32" aria-hidden="true" />

      <div className="w-full max-w-lg relative z-10">
        <div className="mb-6">
          <div className="flex items-center justify-between text-xs text-surface-400 mb-2 tabular-nums">
            <span>Step {step + 1} of {steps.length}</span>
            <span>{Math.round(((step + 1) / steps.length) * 100)}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-800 overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-brand-500 to-teal-400"
              animate={{ width: `${((step + 1) / steps.length) * 100}%` }}
              transition={{ duration: 0.25 }}
            />
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.22 }}
            className="card !p-7 sm:!p-8"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-brand-500/15 flex items-center justify-center">
                <StepIcon className="w-5 h-5 text-brand-400" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-surface-50">{current.title}</h1>
                <p className="text-xs text-surface-400">{current.subtitle}</p>
              </div>
            </div>

            {errorMsg && (
              <div className="mt-4 p-3 rounded-lg bg-danger/10 border border-danger/25 text-danger text-sm flex items-center gap-2" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {errorMsg}
              </div>
            )}

            <div className="mt-6">{current.content}</div>

            <div className="flex items-center justify-between mt-8 pt-5 border-t border-white/10">
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0 || saving}
                className="btn-secondary !py-2 !px-4 !text-sm disabled:opacity-35"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>

              {step < steps.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  disabled={!current.valid}
                  className="btn-primary !py-2 !px-5 !text-sm disabled:opacity-35"
                >
                  Continue <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinish}
                  disabled={saving}
                  className="btn-primary !py-2.5 !px-6 !text-sm disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Launch Dashboard'}
                  {!saving && <ArrowRight className="w-4 h-4" />}
                </button>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}