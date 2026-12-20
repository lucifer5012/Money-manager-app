'use client';

import React, { useEffect, useState } from 'react';
import { Bot, Send, Sparkles, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import type { AiCoachMessage } from '@/lib/types';

const QUICK_PROMPTS = [
  'Where am I spending the most?',
  'Which expenses are unnecessary?',
  'Which category is increasing?',
  'How much can I save this month?',
  'Am I following my budget?',
  'What should my daily spending limit be?',
  'How can I reduce expenses next month?',
];

export default function AiCoachPage() {
  const [messages, setMessages] = useState<AiCoachMessage[]>([]);
  const [openaiConfigured, setOpenaiConfigured] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/ai-coach')
      .then((res) => res.json())
      .then((data) => {
        setMessages(data.messages ?? []);
        setOpenaiConfigured(Boolean(data.openaiConfigured));
      })
      .finally(() => setLoading(false));
  }, []);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setInput('');

    const optimisticUser: AiCoachMessage = {
      id: `tmp-${Date.now()}`,
      user_id: '',
      role: 'user',
      content: trimmed,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await fetch('/api/ai-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed }),
      });
      const json = await res.json();
      const replyText = res.ok ? json.reply : json.error || 'Failed to get response';
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          user_id: '',
          role: 'assistant',
          content: replyText,
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function clearHistory() {
    await fetch('/api/ai-coach', { method: 'DELETE' });
    setMessages([]);
  }

  return (
    <AppShell
      title="AI Personal Finance Coach"
      subtitle="Analyzes your real Supabase transactions — never invents fake numbers"
    >
      {!openaiConfigured && (
        <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
          <strong>Local Analytical Mode:</strong> <code>OPENAI_API_KEY</code> is not set in{' '}
          <code>.env.local</code>. Responses are computed directly from your real database
          transactions. Add <code>OPENAI_API_KEY</code> for full OpenAI conversational coaching.
        </div>
      )}

      {/* Quick Prompts */}
      <div className="mb-4 flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            onClick={() => sendMessage(q)}
            disabled={sending}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <Sparkles className="h-3 w-3 text-emerald-600" />
            {q}
          </button>
        ))}
      </div>

      {/* Chat Box */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col h-[540px]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-slate-800" />
            <span className="text-sm font-bold text-slate-900">Money Coach</span>
          </div>
          {messages.length > 0 && (
            <button
              onClick={clearHistory}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Chat
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading ? (
            <p className="text-xs text-slate-500 text-center py-8">Loading conversation...</p>
          ) : messages.length === 0 ? (
            <div className="text-center py-12 max-w-md mx-auto">
              <Bot className="h-10 w-10 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-800">
                Ask anything about your spending and budget
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Click any question above or type your own below. All insights use your actual
                recorded expenses, income, and goals.
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))
          )}
          {sending && (
            <div className="flex justify-start">
              <div className="rounded-2xl px-4 py-3 text-xs bg-slate-100 text-slate-500">
                Analyzing your real transaction data...
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-3 border-t border-slate-200 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your spending, daily limit, or savings..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            Ask
          </button>
        </form>
      </div>
    </AppShell>
  );
}
