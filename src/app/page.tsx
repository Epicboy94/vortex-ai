'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, useInView } from 'framer-motion';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import {
  ArrowRight, ChevronRight, Star, Clock, Check, Crown, Sparkles, ShieldCheck,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import Hero3DStage from '@/components/landing/Hero3DStage';
import Scroll3DShowcase from '@/components/landing/Scroll3DShowcase';
import BentoFeatures from '@/components/landing/BentoFeatures';
import LiveNutritionPreview from '@/components/landing/LiveNutritionPreview';

const testimonials = [
  {
    name: 'Arjun K.',
    role: 'Lost 12kg in 3 months',
    quote: 'Vortex AI completely changed how I log meals. Describing Indian home-cooked dishes in plain text takes five seconds and actually gives accurate macros.',
    rating: 5,
  },
  {
    name: 'Priya M.',
    role: 'Strength & Conditioning',
    quote: 'Having an AI coach that already knows my BMI, today’s protein, and my deficit saves so much guesswork every evening.',
    rating: 5,
  },
  {
    name: 'Rahul S.',
    role: 'Software Engineer · 90-day streak',
    quote: 'The XP system kept me showing up daily. Unlocking Pro just from consistency plus getting regional meal plans is unmatched.',
    rating: 5,
  },
];

const stats = [
  { value: '12,000+', label: 'Active Athletes' },
  { value: '2.4M', label: 'Meals Parsed' },
  { value: '16+', label: 'Global Cuisines' },
  { value: '2,000 XP', label: 'Free Pro Path' },
];

function Reveal({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-70px' });

  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, y: 24 }}
      animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export default function LandingPage() {
  const router = useRouter();
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    async function handleOAuthRedirect() {
      if (typeof window === 'undefined') return;
      if (!window.location.hash.includes('access_token')) return;

      setAuthLoading(true);
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange(async (event, activeSession) => {
          if (event === 'SIGNED_IN' && activeSession) {
            subscription.unsubscribe();
            await routeSignedInUser(activeSession.user);
          }
        });
        return;
      }

      await routeSignedInUser(session.user);
    }

    async function routeSignedInUser(user: {
      id: string;
      email?: string;
      user_metadata?: Record<string, string>;
    }) {
      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('height')
          .eq('user_id', user.id)
          .single();

        if (profile?.height) {
          router.replace('/dashboard');
          return;
        }

        const { data: existing } = await supabase
          .from('profiles')
          .select('id')
          .eq('user_id', user.id)
          .single();

        if (!existing) {
          const displayName =
            user.user_metadata?.full_name || user.email?.split('@')[0] || 'Athlete';

          await supabase.from('profiles').insert({
            user_id: user.id,
            name: displayName,
            streak_count: 0,
            xp: 0,
            level: 1,
            badges: [],
            is_pro: false,
          });
        }

        router.replace('/onboarding');
      } catch {
        router.replace('/dashboard');
      }
    }

    handleOAuthRedirect();
  }, [router]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-brand-500 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-white animate-pulse" />
          </div>
          <p className="text-surface-300 text-sm">Completing sign-in...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="bg-grain" aria-hidden="true" />
      <Navbar />

      <section className="relative pt-28 pb-20 lg:pt-36 lg:pb-28 overflow-hidden bg-grid-pattern">
        <div className="bg-mesh bg-mesh-brand -top-40 -right-40" aria-hidden="true" />
        <div className="bg-mesh bg-mesh-blue -bottom-40 -left-40" aria-hidden="true" />

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6">
              <motion.div
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-800/90 border border-white/10 mb-7"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
                <span className="text-xs font-medium text-surface-200">
                  Evidence-based biometric &amp; nutrition engine
                </span>
              </motion.div>

              <motion.h1
                className="heading-xl text-surface-50 mb-6 text-balance"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.08 }}
              >
                Train smarter with a{' '}
                <span className="gradient-text">biometric AI coach</span>
              </motion.h1>

              <motion.p
                className="body-lg max-w-xl mb-8"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.16 }}
              >
                Describe any meal in plain language. Get calibrated workouts matched to your intake. Watch your resting metabolism, macros, and streaks align in one studio.
              </motion.p>

              <motion.div
                className="flex flex-wrap items-center gap-4"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.24 }}
              >
                <Link href="/signup" className="btn-primary text-base !px-7 !py-3.5">
                  Start free today <ArrowRight className="w-4 h-4" />
                </Link>
                <a href="#showcase" className="btn-secondary text-base !px-6 !py-3.5">
                  Explore 3D tour
                </a>
              </motion.div>

              <motion.div
                className="grid grid-cols-2 sm:grid-cols-4 gap-5 mt-12 pt-8 border-t border-white/10"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.36 }}
              >
                {stats.map((s) => (
                  <div key={s.label}>
                    <p className="text-xl font-bold text-surface-50 tabular-nums">{s.value}</p>
                    <p className="text-xs text-surface-400 mt-0.5">{s.label}</p>
                  </div>
                ))}
              </motion.div>
            </div>

            <motion.div
              className="lg:col-span-6"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.15 }}
            >
              <Hero3DStage />
            </motion.div>
          </div>
        </div>
      </section>

      <Scroll3DShowcase />
      <BentoFeatures />
      <LiveNutritionPreview />

      <section className="py-24 bg-surface-900/50 border-y border-white/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="max-w-2xl mb-14">
            <span className="label block mb-3">Workflow</span>
            <h2 className="heading-lg text-surface-50">
              From onboarding to consistency in three steps
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: '01',
                title: 'Calibrate your baseline',
                desc: 'Enter age, height, weight, activity level, and goal once. We calculate your BMI, BMR, and daily target automatically.',
              },
              {
                step: '02',
                title: 'Log meals naturally',
                desc: 'Type normal sentences like “2 eggs, toast, black coffee” and capture calories, protein, carbs, fat, fiber, sugar, and sodium.',
              },
              {
                step: '03',
                title: 'Train & earn Pro free',
                desc: 'Generate a workout matching 50% of your intake, chat with VORTEX Coach, and collect XP to unlock Pro permanently.',
              },
            ].map((item, i) => (
              <Reveal key={item.step} delay={i * 0.1}>
                <div className="card h-full">
                  <span className="inline-block text-xs font-mono font-bold text-brand-400 px-2.5 py-1 rounded-md bg-brand-500/10 border border-brand-500/20 mb-4">
                    STEP {item.step}
                  </span>
                  <h3 className="text-lg font-semibold text-surface-50 mb-2">{item.title}</h3>
                  <p className="text-sm text-surface-300 leading-relaxed">{item.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="py-24">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center max-w-2xl mx-auto mb-14">
            <span className="label block mb-3">Pricing</span>
            <h2 className="heading-lg text-surface-50 mb-3">
              Start free. Unlock Pro with effort or ₹50/mo.
            </h2>
            <p className="body-lg">
              Every member gets a 3-day Pro trial on day one, plus a permanent free unlock at 2,000 XP.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto">
            <Reveal>
              <div className="card h-full flex flex-col">
                <h3 className="text-lg font-semibold text-surface-50 mb-1">Starter</h3>
                <p className="text-sm text-surface-400 mb-6">Everything needed to build momentum</p>
                <div className="mb-6">
                  <span className="text-3xl font-bold text-surface-50 tabular-nums">₹0</span>
                  <span className="text-surface-400 text-sm ml-1.5">forever</span>
                </div>
                <ul className="space-y-3 mb-8 flex-1">
                  {[
                    'Natural-language AI food logger',
                    'Calorie-linked workout generator',
                    'BMI, BMR & live metabolic burn',
                    'Context-aware VORTEX AI coach',
                    'Daily streaks, levels & XP badges',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-surface-200">
                      <Check className="w-4 h-4 text-teal-400 mt-0.5 shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link href="/signup" className="btn-secondary w-full">
                  Create free account
                </Link>
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <div className="card pricing-featured h-full flex flex-col relative">
                <div className="absolute -top-3 left-6 px-3 py-1 rounded-full bg-brand-500 text-xs font-semibold text-white flex items-center gap-1.5">
                  <Crown className="w-3 h-3" /> Popular · Or earn via 2,000 XP
                </div>
                <h3 className="text-lg font-semibold text-surface-50 mb-1">Vortex Pro</h3>
                <p className="text-sm text-surface-400 mb-6">Full culinary &amp; coaching suite</p>
                <div className="mb-2">
                  <span className="text-3xl font-bold text-surface-50 tabular-nums">₹50</span>
                  <span className="text-surface-400 text-sm ml-1.5">/ month</span>
                </div>
                <p className="text-xs text-brand-300 mb-6 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> 3-day free trial included automatically
                </p>
                <ul className="space-y-3 mb-8 flex-1">
                  {[
                    'Everything in Starter',
                    '16+ global cuisine meal planner',
                    'Vegetarian & protein-filtered plans',
                    'Strict allergy exclusion engine',
                    'Step-by-step AI recipe breakdowns',
                    'Weekly weight trend analytics',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-surface-200">
                      <Check className="w-4 h-4 text-brand-400 mt-0.5 shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link href="/signup" className="btn-primary w-full">
                  Start 3-day free trial
                </Link>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section id="testimonials" className="py-24 bg-surface-900/50 border-t border-white/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center max-w-2xl mx-auto mb-14">
            <span className="label block mb-3">Member Stories</span>
            <h2 className="heading-lg text-surface-50">Consistent habits, measurable change</h2>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.map((t, i) => (
              <Reveal key={t.name} delay={i * 0.08}>
                <div className="card h-full flex flex-col">
                  <div className="flex items-center gap-1 mb-4">
                    {Array.from({ length: t.rating }).map((_, j) => (
                      <Star key={j} className="w-4 h-4 text-amber-400 fill-amber-400" />
                    ))}
                  </div>
                  <blockquote className="text-sm text-surface-200 leading-relaxed mb-6 flex-1">
                    &ldquo;{t.quote}&rdquo;
                  </blockquote>
                  <div className="pt-4 border-t border-white/10">
                    <p className="text-sm font-semibold text-surface-50">{t.name}</p>
                    <p className="text-xs text-surface-400">{t.role}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <Reveal>
            <div className="card !p-10 sm:!p-12 relative overflow-hidden">
              <div className="bg-mesh bg-mesh-brand w-80 h-80 -top-40 -right-40" aria-hidden="true" />
              <div className="relative z-10">
                <h2 className="heading-lg text-surface-50 mb-4 text-balance">
                  Ready to build your sharpest routine?
                </h2>
                <p className="body-lg mb-8 max-w-lg mx-auto">
                  Set up your biometric profile in 60 seconds. No credit card required.
                </p>
                <Link href="/signup" className="btn-primary text-base !px-9 !py-3.5">
                  Get started free <ChevronRight className="w-5 h-5" />
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <Footer />
    </div>
  );
}