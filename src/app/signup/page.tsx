'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Mail, Lock, User, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import AuthShell, { GoogleMark } from '@/components/auth/AuthShell';

const MIN_PASSWORD_LENGTH = 8;

function getPasswordStrength(pw: string) {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  if (score <= 1) return { score, label: 'Weak', color: 'bg-danger' };
  if (score <= 2) return { score, label: 'Fair', color: 'bg-warning' };
  if (score <= 3) return { score, label: 'Good', color: 'bg-info' };
  return { score, label: 'Strong', color: 'bg-success' };
}

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googlePending, setGooglePending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const strength = getPasswordStrength(password);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage('');

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setErrorMessage('Please enter your full name.');
      setSubmitting(false);
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      setSubmitting(false);
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: { data: { name: trimmedName } },
    });

    if (error) {
      setErrorMessage(error.message);
      setSubmitting(false);
      return;
    }

    if (data.user) {
      await supabase.from('profiles').insert({
        user_id: data.user.id,
        name: trimmedName,
        streak_count: 0,
        xp: 0,
        level: 1,
        badges: [],
        is_pro: false,
      });
      router.push('/onboarding');
    }
  }

  async function handleGoogleSignup() {
    setGooglePending(true);
    setErrorMessage('');

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });

    if (error) {
      setErrorMessage(error.message);
      setGooglePending(false);
    }
  }

  return (
    <AuthShell title="Create your account" subtitle="Start your 3-day Pro trial automatically">
      {errorMessage && (
        <div
          className="mb-4 p-3 rounded-lg bg-danger/10 border border-danger/25 text-danger text-sm flex items-start gap-2"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <button
        type="button"
        onClick={handleGoogleSignup}
        disabled={googlePending || submitting}
        className="w-full flex items-center justify-center gap-3 py-2.5 px-4 rounded-lg bg-surface-900 border border-white/12 text-surface-100 font-medium text-sm hover:bg-white/5 hover:border-white/25 transition-colors disabled:opacity-50 mb-5"
      >
        {googlePending ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleMark />}
        Sign up with Google
      </button>

      <div className="flex items-center gap-3 mb-5">
        <div className="flex-1 h-px bg-white/10" />
        <span className="text-surface-500 text-xs uppercase tracking-wider">or use email</span>
        <div className="flex-1 h-px bg-white/10" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="signup-name" className="block text-sm font-medium text-surface-200 mb-1.5">
            Full name
          </label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" aria-hidden="true" />
            <input
              id="signup-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field !pl-10"
              placeholder="Aarav Mehta"
              autoComplete="name"
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="signup-email" className="block text-sm font-medium text-surface-200 mb-1.5">
            Email
          </label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" aria-hidden="true" />
            <input
              id="signup-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field !pl-10"
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="signup-password" className="block text-sm font-medium text-surface-200 mb-1.5">
            Password
          </label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" aria-hidden="true" />
            <input
              id="signup-password"
              type={passwordVisible ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field !pl-10 !pr-10"
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              required
            />
            <button
              type="button"
              onClick={() => setPasswordVisible((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-surface-400 hover:text-surface-200 transition-colors"
              aria-label={passwordVisible ? 'Hide password' : 'Show password'}
            >
              {passwordVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {password.length > 0 && (
            <div className="mt-2">
              <div className="flex gap-1 mb-1">
                {[1, 2, 3, 4, 5].map((tier) => (
                  <div
                    key={tier}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      tier <= strength.score ? strength.color : 'bg-surface-700'
                    }`}
                  />
                ))}
              </div>
              <p className="text-xs text-surface-400">Strength: {strength.label}</p>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting || googlePending}
          className="btn-primary w-full !py-3 disabled:opacity-50"
        >
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Create account'}
        </button>
      </form>

      <p className="text-center text-xs text-surface-400 mt-4">
        By signing up, you agree to our{' '}
        <Link href="/terms" className="text-brand-400 hover:text-brand-300">
          Terms &amp; Conditions
        </Link>
        .
      </p>

      <p className="text-center text-sm text-surface-400 mt-4">
        Already have an account?{' '}
        <Link href="/login" className="text-brand-400 hover:text-brand-300 font-medium">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}