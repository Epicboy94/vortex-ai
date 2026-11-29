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

/**
 * Pure React inline bold formatter (**bold**).
 * Avoids dangerouslySetInnerHTML completely to prevent LLM-mediated XSS.
 */
function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="text-surface-50 font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function SafeFormattedMessage({ content }: { content: string }) {
  const lines = content.split('\n').filter((line) => line.trim().length > 0);

  return (
    <div className="space-y-1.5">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        const isBullet =
          trimmed.startsWith('•') || trimmed.startsWith('- ') || trimmed.startsWith('* ');

        if (isBullet) {
          const stripped = trimmed.replace(/^[•\-*]\s*/, '');
          return (
            <p key={idx} className="text-sm leading-relaxed flex items-start gap-2">
              <span className="text-brand-400 mt-0.5 shrink-0">&bull;</span>
              <span>{renderInlineBold(stripped)}</span>
            </p>
          );
        }

        return (
          <p key={idx} className="text-sm leading-relaxed">
            {renderInlineBold(trimmed)}
          </p>
        );
      })}
    </div>
  );
}

export default function CoachPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fitnessGoal, setFitnessGoal] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loadHistory = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const [{ data: profile }, { data: history }] = await Promise.all([
        supabase.from('profiles').select('fitness_goal').eq('user_id', user.id).single(),
        supabase
          .from('chat_messages')
          .select('id, role, content')
          .eq('user_id', user.id)
          .order('created_at', { ascending: true })
          .limit(50),
      ]);

      if (profile) setFitnessGoal(profile.fitness_goal || '');
      if (history) {
        setMessages(
          history.map((m: { id: string; role: string; content: string }) => ({
            id: m.id,
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.content,
          }))
        );
      }
    };
    loadHistory();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setErrorMsg('');

    const userMsg: Message = { role: 'user', content: trimmed };
    const updatedHistory = [...messages, userMsg];
    setMessages(updatedHistory);
    setInput('');

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { startISO, endISO } = getLocalDayBoundsISO();

      const [, { data: profile }, { data: foodLogs }] = await Promise.all([
        supabase.from('chat_messages').insert({
          user_id: user.id,
          role: 'user',
          content: userMsg.content,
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

      const data = await authedRequest<{ reply: string }>('/api/ai/coach', {
        body: {
          message: userMsg.content,
          profile: profile || {},
          todayFood: foodLogs || [],
          history: messages.slice(-10).map((m) => ({ role: m.role, content: m.content })),
        },
      });

      const assistantMsg: Message = {
        role: 'assistant',
        content: data.reply || 'I could not process that request right now.',
      };

      setMessages((prev) => [...prev, assistantMsg]);

      await supabase.from('chat_messages').insert({
        user_id: user.id,
        role: 'assistant',
        content: assistantMsg.content,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to reach VORTEX Coach right now.'
      );
    } finally {
      setSending(false);
    }
  }

  async function handleClearChat() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await supabase.from('chat_messages').delete().eq('user_id', user.id);
    }
    setMessages([]);
    setConfirmClear(false);
  }

  const quickPrompts =
    fitnessGoal === 'lose_weight'
      ? [
          'How do I structure dinner to hit my deficit?',
          'Best fat-burning workout for today?',
          'How is my calorie pace looking today?',
          'How to push past a fat-loss plateau?',
        ]
      : fitnessGoal === 'build_muscle'
        ? [
            'How many grams of protein should I hit daily?',
            'Best hypertrophy split for my week?',
            'Should I add pre-workout carbs today?',
            'How to optimize sleep and muscle recovery?',
          ]
        : [
            'Am I on track with my intake today?',
            'Suggest a balanced post-workout meal',
            'How many calories should I aim for tonight?',
            'Quick mobility routine after desk work',
          ];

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
                onClick={handleClearChat}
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

      {errorMsg && (
        <div className="mb-3 p-3 rounded-lg bg-danger/10 border border-danger/25 text-danger text-sm flex items-center gap-2" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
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
                <SafeFormattedMessage content={msg.content} />
              ) : (
                <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
              )}
            </div>
          </motion.div>
        ))}

        {sending && (
          <div className="flex justify-start">
            <div className="chat-ai flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-brand-400" />
              <span className="text-sm text-surface-300">Analyzing your metrics...</span>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      <form onSubmit={handleSend} className="flex gap-3 pt-4 border-t border-white/10">
        <label htmlFor="coach-input" className="sr-only">Message VORTEX Coach</label>
        <input
          id="coach-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="input-field flex-1"
          placeholder="Ask about nutrition, macros, workouts, or recovery..."
          maxLength={1500}
          disabled={sending}
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="btn-primary !px-4 disabled:opacity-50"
          aria-label="Send message"
        >
          <Send className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
}