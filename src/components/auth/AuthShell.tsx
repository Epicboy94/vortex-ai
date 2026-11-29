'use client';

import { ReactNode } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Zap, ShieldCheck, CheckCircle2, ArrowLeft } from 'lucide-react';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

export default function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 relative overflow-hidden bg-grid-pattern">
      <div className="bg-mesh bg-mesh-brand -top-36 -left-36" aria-hidden="true" />
      <div className="bg-mesh bg-mesh-blue -bottom-36 -right-36" aria-hidden="true" />

      {/* Left editorial showcase (desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between p-12 border-r border-white/10 bg-surface-950/75 relative z-10">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5 text-surface-300 hover:text-white text-sm mb-12 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Vortex AI
          </Link>

          <div className="flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-lg bg-brand-500 flex items-center justify-center">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="text-xl font-bold text-surface-50">
              Vortex<span className="text-brand-400">AI</span>
            </span>
          </div>

          <h2 className="heading-md text-surface-50 mb-4 text-balance">
            Your nutrition, training, and recovery in one biometric studio.
          </h2>
          <p className="text-sm text-surface-300 leading-relaxed mb-8">
            Log meals in plain English, match workouts to real intake, and unlock Pro free by staying consistent.
          </p>

          <ul className="space-y-3.5">
            {[
              'Mifflin-St Jeor BMR & dynamic TDEE targets',
              'Multi-item natural language nutrition parser',
              'Row-level encrypted Supabase personal vault',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-surface-200">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl bg-surface-900 border border-white/10 p-4 flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-teal-400 shrink-0" />
          <p className="text-xs text-surface-300 leading-relaxed">
            Protected by strict session authentication and isolated per-user database policies.
          </p>
        </div>
      </aside>

      {/* Right form stage */}
      <div className="lg:col-span-7 flex items-center justify-center p-4 sm:p-8 relative z-10">
        <motion.div
          className="w-full max-w-md"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="mb-6 lg:hidden flex items-center justify-between">
            <Link href="/" className="inline-flex items-center gap-2 text-surface-300 hover:text-white text-sm">
              <ArrowLeft className="w-4 h-4" /> Home
            </Link>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-brand-500 flex items-center justify-center">
                <Zap className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="text-base font-bold text-surface-50">
                Vortex<span className="text-brand-400">AI</span>
              </span>
            </div>
          </div>

          <div className="card !p-7 sm:!p-8">
            <h1 className="text-2xl font-bold text-surface-50 mb-1">{title}</h1>
            <p className="text-sm text-surface-400 mb-6">{subtitle}</p>
            {children}
          </div>
        </motion.div>
      </div>
    </div>
  );
}