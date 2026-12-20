'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PlusCircle, Target, Trash2, CheckCircle2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import PlanTabs from '@/components/PlanTabs';
import { formatINR } from '@/lib/constants';
import type { SavingsGoal } from '@/lib/types';

export default function SavingsGoalsPage() {
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('0');
  const [monthlyContribution, setMonthlyContribution] = useState('2000');
  const [targetDate, setTargetDate] = useState('');
  const [addMoneyMap, setAddMoneyMap] = useState<Record<string, string>>({});

  const loadGoals = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/goals');
    const json = await res.json();
    if (res.ok) setGoals(json.goals ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadGoals();
  }, [loadGoals]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/goals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        target_amount: Number(targetAmount),
        current_amount: Number(currentAmount || 0),
        monthly_contribution: Number(monthlyContribution || 0),
        target_date: targetDate || null,
      }),
    });
    if (res.ok) {
      setTitle('');
      setTargetAmount('');
      setCurrentAmount('0');
      await loadGoals();
    }
  }

  async function handleAddMoney(id: string) {
    const amt = Number(addMoneyMap[id] || 0);
    if (amt <= 0) return;
    const res = await fetch(`/api/goals/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ add_amount: amt }),
    });
    if (res.ok) {
      setAddMoneyMap((p) => ({ ...p, [id]: '' }));
      await loadGoals();
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this savings goal?')) return;
    const res = await fetch(`/api/goals/${id}`, { method: 'DELETE' });
    if (res.ok) await loadGoals();
  }

  return (
    <AppShell
      title="Budgets & Goals"
      subtitle="Build your emergency fund, monthly savings, or big purchases"
    >
      <PlanTabs />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">Create Savings Goal</h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Goal Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Emergency Fund, New Laptop"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target (₹) *</label>
              <input
                type="number"
                required
                min="1"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder="10000"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Saved So Far (₹)</label>
              <input
                type="number"
                min="0"
                value={currentAmount}
                onChange={(e) => setCurrentAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Monthly Plan (₹)</label>
              <input
                type="number"
                min="0"
                value={monthlyContribution}
                onChange={(e) => setMonthlyContribution(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Date</label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            Create Goal
          </button>
        </form>

        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
              Loading goals...
            </div>
          ) : goals.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
              No savings goals yet. Create one like &ldquo;Save ₹10,000 for Emergency Fund&rdquo;.
            </div>
          ) : (
            goals.map((g) => {
              const target = Number(g.target_amount);
              const current = Number(g.current_amount);
              const remaining = Math.max(0, target - current);
              const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;

              return (
                <div key={g.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{g.title}</h3>
                        {g.status === 'completed' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="h-3 w-3" />
                            Completed
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Saved {formatINR(current)} of {formatINR(target)} • Remaining:{' '}
                        <strong className="text-slate-800">{formatINR(remaining)}</strong>
                        {g.monthly_contribution > 0
                          ? ` • Plan: ${formatINR(Number(g.monthly_contribution))}/mo`
                          : ''}
                      </p>
                    </div>
                    <button
                      onClick={() => handleDelete(g.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-emerald-700">{pct}% achieved</span>
                    {g.status !== 'completed' && (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="1"
                          placeholder="Add ₹"
                          value={addMoneyMap[g.id] ?? ''}
                          onChange={(e) =>
                            setAddMoneyMap((p) => ({ ...p, [g.id]: e.target.value }))
                          }
                          className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                        />
                        <button
                          onClick={() => handleAddMoney(g.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                        >
                          Add Savings
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </AppShell>
  );
}
