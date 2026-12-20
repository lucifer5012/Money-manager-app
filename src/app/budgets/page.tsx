'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Save, ShieldAlert, CheckCircle2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import PlanTabs from '@/components/PlanTabs';
import { EXPENSE_CATEGORIES, formatINR, getMonthKey } from '@/lib/constants';
import type { Budget, BudgetStatusLevel } from '@/lib/types';

interface BudgetResponse {
  monthKey: string;
  monthlyBudget: number;
  totalSpent: number;
  status: BudgetStatusLevel;
  budgets: Budget[];
  spentByCategory: Record<string, number>;
}

export default function BudgetsPage() {
  const [monthKey, setMonthKey] = useState('');

  useEffect(() => {
    setMonthKey(getMonthKey(new Date()));
  }, []);
  const [data, setData] = useState<BudgetResponse | null>(null);
  const [totalInput, setTotalInput] = useState('5000');
  const [catInputs, setCatInputs] = useState<Record<string, string>>({});
  const [savingCat, setSavingCat] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const loadBudgets = useCallback(async () => {
    if (!monthKey) return;
    const res = await fetch(`/api/budgets?month=${monthKey}`);
    const json: BudgetResponse = await res.json();
    if (res.ok) {
      setData(json);
      setTotalInput(String(json.monthlyBudget));
      const map: Record<string, string> = {};
      for (const b of json.budgets) {
        if (b.category !== 'TOTAL') map[b.category] = String(b.amount);
      }
      setCatInputs(map);
    }
  }, [monthKey]);

  useEffect(() => {
    loadBudgets();
  }, [loadBudgets]);

  async function saveBudget(category: string, amountStr: string) {
    setSavingCat(category);
    setMessage('');
    const res = await fetch('/api/budgets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        month_key: monthKey,
        category,
        amount: Number(amountStr || 0),
      }),
    });
    setSavingCat(null);
    if (res.ok) {
      setMessage(`Updated ${category === 'TOTAL' ? 'Monthly' : category} budget!`);
      await loadBudgets();
    }
  }

  const pct =
    data && data.monthlyBudget > 0
      ? Math.round((data.totalSpent / data.monthlyBudget) * 1000) / 10
      : 0;

  return (
    <AppShell
      title="Budgets & Goals"
      subtitle="Manage your ₹5,000 budget, savings goals, and recurring bills"
    >
      <PlanTabs />
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-600">Month:</label>
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-sm font-medium"
          />
        </div>
        {message && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {message}
          </span>
        )}
      </div>

      {/* Overall Monthly Budget Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 mb-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Overall Monthly Budget</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Spent {formatINR(data?.totalSpent ?? 0)} of {formatINR(data?.monthlyBudget ?? 5000)} (
              {pct}%)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              step="100"
              value={totalInput}
              onChange={(e) => setTotalInput(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold w-36"
            />
            <button
              onClick={() => saveBudget('TOTAL', totalInput)}
              disabled={savingCat === 'TOTAL'}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {savingCat === 'TOTAL' ? 'Saving...' : 'Update'}
            </button>
          </div>
        </div>

        <div className="mt-4 w-full h-3.5 rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              pct > 100 ? 'bg-red-600' : pct >= 75 ? 'bg-amber-500' : 'bg-emerald-600'
            }`}
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
          {[
            { label: '0–49%', desc: 'Normal', active: pct < 50 },
            { label: '50%+', desc: 'Half Used', active: pct >= 50 && pct < 75 },
            { label: '75%+', desc: 'Warning', active: pct >= 75 && pct < 90 },
            { label: '90–100%', desc: 'Critical / Done', active: pct >= 90 && pct <= 100 },
            { label: '>100%', desc: 'Overspending', active: pct > 100 },
          ].map((t) => (
            <div
              key={t.label}
              className={`p-2 rounded-xl border text-center ${
                t.active
                  ? 'bg-slate-900 text-white border-slate-900 font-semibold'
                  : 'bg-slate-50 text-slate-500 border-slate-200'
              }`}
            >
              <p>{t.label}</p>
              <p>{t.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Category Budgets */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
        <div className="flex items-center gap-2 mb-4">
          <ShieldAlert className="h-4 w-4 text-slate-700" />
          <h2 className="text-base font-bold text-slate-900">Category-Wise Budgets</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {EXPENSE_CATEGORIES.map((cat) => {
            const spent = data?.spentByCategory[cat] ?? 0;
            const limit = Number(catInputs[cat] || 0);
            const catPct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
            const over = limit > 0 && spent > limit;

            return (
              <div key={cat} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{cat}</p>
                    <p className={`text-xs ${over ? 'text-red-600 font-semibold' : 'text-slate-500'}`}>
                      Spent: {formatINR(spent)}
                      {limit > 0 ? ` / ${formatINR(limit)} (${catPct}%)` : ' (No limit set)'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      step="50"
                      placeholder="Limit ₹"
                      value={catInputs[cat] ?? ''}
                      onChange={(e) =>
                        setCatInputs((prev) => ({ ...prev, [cat]: e.target.value }))
                      }
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    <button
                      onClick={() => saveBudget(cat, catInputs[cat] ?? '0')}
                      disabled={savingCat === cat}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </div>
                {limit > 0 && (
                  <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        over ? 'bg-red-600' : catPct >= 75 ? 'bg-amber-500' : 'bg-emerald-600'
                      }`}
                      style={{ width: `${Math.min(100, catPct)}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
