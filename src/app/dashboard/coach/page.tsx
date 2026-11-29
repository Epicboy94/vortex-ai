'use client';

import { useState, useEffect, useRef, FormEvent, Fragment } from 'react';
import { motion } from 'framer-motion';
import { Send, Zap, Loader2, Trash2, AlertCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { authedRequest, ApiError } from '@/lib/data/client-api';
import { getLocalDayBoundsISO } from '@/lib/fitness/metrics';

interface Message {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
}

const PROMPTS: Record<string, string[]> = {
  lose_weight: [
    'How do I structure dinner to hit my deficit?',
    'Best fat-burning workout for today?',
    'How is my calorie pace looking today?',
    'How to push past a fat-loss plateau?',
  ],
  build_muscle: [
    'How many grams of protein should I hit daily?',
    'Best hypertrophy split for my week?',
    'Should I add pre-workout carbs today?',
    'How to optimize sleep and muscle recovery?',
  ],
  default: [
    'Am I on track with my intake today?',
    'Suggest a balanced post-workout meal',
    'How many calories should I aim for tonight?',
    'Quick mobility routine after desk work',
  ],
};

// Parse **bold** in React instead of using dangerouslySetInnerHTML
function BoldText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((chunk, i) => {
        if (chunk.startsWith('**') && chunk.endsWith('**') && chunk.length > 4) {
          return (
            <strong key={i} className="text-surface-50 font-semibold">
              {chunk.slice(2, -2)}
            </strong>
          );
        }
        return <Fragment key={i}>{chunk}</Fragment>;
      })}
    </>
  );
}

function CoachReply({ content }: { content: string }) {
  const lines = content.split('\n').filter((line) => line.trim());

  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        const clean = line.trim();
        if (clean.startsWith('•') || clean.startsWith('- ') || clean.startsWith('* ')) {
          return (
            <p key={i} className="text-sm leading-relaxed flex items-start gap-2">
              <span className="text-brand-400 mt-0.5 shrink-0">&bull;</span>
              <span><BoldText text={clean.replace(/^[•\-*]\s*/, '')} /></span>
            </p>
          );
        }
        return (
          <p key={i} className="text-sm leading-relaxed">
            <BoldText text={clean} />
          </p>
        );
      })}
    </div>
  );
}

export default function CoachPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [goal, setGoal] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const [{ data: profile }, { data: rows }] = await Promise.all([
        supabase.from('profiles').select('fitness_goal').eq('user_id', user.id).single(),
        supabase
          .from('chat_messages')
          .select('id, role, content')
          .eq('user_id', user.id)
          .order('created_at', { ascending: true })
          .limit(50),
      ]);

      if (profile) setGoal(profile.fitness_goal || '');
      if (rows) {
        setMessages(
          rows.map((m: { id: string; role: string; content: string }) => ({
            id: m.id,
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.content,
          }))
        );
      }
    }
    load();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;

    setBusy(true);
    setErr('');

    const outgoing: Message = { role: 'user', content: text };
    setMessages((prev) => [...prev, outgoing]);
    setInput('');

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { startISO, endISO } = getLocalDayBoundsISO();
      const [, { data: profile }, { data: foodToday }] = await Promise.all([
        supabase.from('chat_messages').insert({
          user_id: user.id,
          role: 'user',
          content: text,
        }),
        supabase
          .from('profiles')
          .select('bmi, weight, height, age, gender, activity_level, tdee, fitness_goal')
          .eq('user_id', user.id)
          .single(),
        supabase
          .from('food_logs')
          .select('description, calories')
          .eq('user_id', user.id)
          .gte('logged_at', startISO)
          .lte('logged_at', endISO),
      ]);

      const res = await authedRequest<{ reply: string }>('/api/ai/coach', {
        body: {
          message: text,
          profile: profile || {},
          todayFood: foodToday || [],
          history: messages.slice(-10).map((m) => ({ role: m.role, content: m.content })),
        },
      });

      const botReply: Message = {
        role: 'assistant',
        content: res.reply || 'I could not process that request right now.',
      };
      setMessages((prev) => [...prev, botReply]);

      await supabase.from('chat_messages').insert({
        user_id: user.id,
        role: 'assistant',
        content: botReply.content,
      });
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Unable to reach VORTEX Coach right now.');
    } finally {
      setBusy(false);
    }
  }

  async function clearHistory() {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from('chat_messages').delete().eq('user_id', user.id);
    }
    setMessages([]);
    setConfirmClear(false);
  }

  const quickPrompts = PROMPTS[goal] ?? PROMPTS.default;

  return (
    <div className="max-w-3xl mx-auto flex flex-col" style={{ height: 'calc(100vh - 9.5rem)' }}>
      <div className="flex items-center justify-between gap-4 mb-4">
        <div>
          <h1 className="text-2xl font-bold text-surface-50 flex items-center gap-2">
            <Zap className="w-5 h-5 text-brand-400" /> VORTEX Coach
          </h1>
          <p className="text-xs text-surface-400 mt-0.5">
            Direct, metric-aware guidance grounded in your daily logs.
          </p>
        </div>

        {messages.length > 0 && (
          confirmClear ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={clearHistory}
                className="text-xs px-3 py-1.5 rounded-lg bg-danger/15 border border-danger/30 text-danger font-medium"
              >
                Confirm clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="text-xs px-2.5 py-1.5 text-surface-400 hover:text-white"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="p-2 rounded-lg text-surface-400 hover:text-danger hover:bg-white/5 transition-colors"
              aria-label="Clear chat history"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )
        )}
      </div>

      {err && (
        <div className="mb-3 p-3 rounded-lg bg-danger/10 border border-danger/25 text-danger text-sm flex items-center gap-2" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{err}</span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto space-y-4 pb-4 pr-1">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <div className="w-16 h-16 rounded-2xl bg-brand-500/15 border border-brand-500/25 flex items-center justify-center mb-4">
              <Zap className="w-8 h-8 text-brand-400" />
            </div>
            <h2 className="text-lg font-bold text-surface-50 mb-2">Ask VORTEX anything</h2>
            <p className="text-sm text-surface-400 max-w-md mb-6">
              Your coach automatically sees your BMI, calorie target, and today&apos;s meals to give specific, quantified recommendations.
            </p>
            <div className="flex flex-wrap justify-center gap-2 max-w-lg">
              {quickPrompts.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setInput(q)}
                  className="text-xs px-3 py-2 rounded-lg bg-surface-900 border border-white/10 text-surface-300 hover:text-white hover:border-brand-500/40 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <motion.div
            key={msg.id ?? i}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className={msg.role === 'user' ? 'chat-user' : 'chat-ai'}>
              {msg.role === 'assistant' ? (
                <CoachReply content={msg.content} />
              ) : (
                <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
              )}
            </div>
          </motion.div>
        ))}

        {busy && (
          <div className="flex justify-start">
            <div className="chat-ai flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-brand-400" />
              <span className="text-sm text-surface-300">Analyzing your metrics...</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <form onSubmit={onSubmit} className="flex gap-3 pt-4 border-t border-white/10">
        <label htmlFor="coach-input" className="sr-only">Message VORTEX Coach</label>
        <input
          id="coach-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="input-field flex-1"
          placeholder="Ask about nutrition, macros, workouts, or recovery..."
          maxLength={1500}
          disabled={busy}
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="btn-primary !px-4 disabled:opacity-50"
          aria-label="Send message"
        >
          <Send className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
}