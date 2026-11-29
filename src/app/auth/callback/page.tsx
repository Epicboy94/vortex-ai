'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Zap, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export default function AuthCallbackPage() {
  const router = useRouter();
  const [status, setStatus] = useState('Verifying your session...');

  useEffect(() => {
    const completeAuth = async () => {
      try {
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();

        if (error || !session) {
          setStatus('Authentication could not be verified. Redirecting...');
          setTimeout(() => router.replace('/login'), 1800);
          return;
        }

        const user = session.user;
        setStatus('Loading your biometric profile...');

        const { data: profile } = await supabase
          .from('profiles')
          .select('height')
          .eq('user_id', user.id)
          .single();

        if (profile?.height) {
          setStatus('Ready. Opening dashboard...');
          router.replace('/dashboard');
          return;
        }

        const { data: existing } = await supabase
          .from('profiles')
          .select('id')
          .eq('user_id', user.id)
          .single();

        if (!existing) {
          await supabase.from('profiles').insert({
            user_id: user.id,
            name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Athlete',
            streak_count: 0,
            xp: 0,
            level: 1,
            badges: [],
            is_pro: false,
          });
        }

        setStatus('Almost ready...');
        router.replace('/onboarding');
      } catch {
        setStatus('Something went wrong. Redirecting to login...');
        setTimeout(() => router.replace('/login'), 1800);
      }
    };

    completeAuth();
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-grid-pattern px-4">
      <motion.div
        className="card !p-8 flex flex-col items-center max-w-sm w-full text-center"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
      >
        <div className="w-14 h-14 rounded-2xl bg-brand-500 flex items-center justify-center mb-5 shadow-lg shadow-brand-500/25">
          <Zap className="w-7 h-7 text-white" />
        </div>
        <Loader2 className="w-5 h-5 animate-spin text-brand-400 mb-3" />
        <p className="text-sm text-surface-200 font-medium">{status}</p>
      </motion.div>
    </div>
  );
}