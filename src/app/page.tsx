'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  PiggyBank,
  Plus,
  Pencil,
  X,
  CheckCircle2,
  CalendarClock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts';
import AppShell from '@/components/AppShell';
import {
  CATEGORY_COLORS,
  EXPENSE_CATEGORIES,
  INCOME_SOURCES,
  PAYMENT_METHODS,
  formatINR,
  getMonthKey,
  type ExpenseCategory,
} from '@/lib/constants';
import type { DashboardSummary } from '@/lib/types';

export default function DashboardPage() {
  const [monthKey, setMonthKey] = useState('');
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Quick Budget Modal
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('5000');

  // Quick Expense Modal
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false);
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [expMethod, setExpMethod] = useState<string>('UPI');
  const [expDesc, setExpDesc] = useState('');
  const [savingExp, setSavingExp] = useState(false);

  // Quick Income Modal
  const [quickIncomeOpen, setQuickIncomeOpen] = useState(false);
  const [incAmount, setIncAmount] = useState('');
  const [incSource, setIncSource] = useState<string>(INCOME_SOURCES[0]);
  const [incDesc, setIncDesc] = useState('');
  const [savingInc, setSavingInc] = useState(false);

  useEffect(() => {
    setMonthKey(getMonthKey(new Date()));
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!monthKey) return;
    setError('');
    let hasCache = false;
    try {
      const cached = sessionStorage.getItem(`mmm_dash_${monthKey}`);
      if (cached) {
        const parsed = JSON.parse(cached) as DashboardSummary;
        setData(parsed);
        setBudgetInput(String(parsed.monthlyBudget));
        setLoading(false);
        hasCache = true;
      }
    } catch {}

    if (!hasCache) setLoading(true);
    try {
      const res = await fetch(`/api/dashboard?month=${monthKey}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load dashboard');
      setData(json);
      setBudgetInput(String(json.monthlyBudget));
      try {
        sessionStorage.setItem(`mmm_dash_${monthKey}`, JSON.stringify(json));
      } catch {}
    } catch (err) {
      if (!hasCache) setError(err instanceof Error ? err.message : 'Unable to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleSaveBudget(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/budgets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        month_key: monthKey,
        category: 'TOTAL',
        amount: Number(budgetInput),
      }),
    });
    if (res.ok) {
      setEditingBudget(false);
      await loadDashboard();
    }
  }

  async function handleQuickExpense(e: React.FormEvent) {
    e.preventDefault();
    setSavingExp(true);
    const res = await fetch('/api/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: Number(expAmount),
        category: expCategory,
        occurred_at: new Date().toISOString(),
        payment_method: expMethod,
        description: expDesc,
      }),
    });
    setSavingExp(false);
    if (res.ok) {
      setExpAmount('');
      setExpDesc('');
      setQuickExpenseOpen(false);
      await loadDashboard();
    }
  }

  async function handleQuickIncome(e: React.FormEvent) {
    e.preventDefault();
    setSavingInc(true);
    const res = await fetch('/api/incomes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: Number(incAmount),
        source: incSource,
        received_at: new Date().toISOString(),
        description: incDesc,
      }),
    });
    setSavingInc(false);
    if (res.ok) {
      setIncAmount('');
      setIncDesc('');
      setQuickIncomeOpen(false);
      await loadDashboard();
    }
  }

  const statusBadge = (() => {
    if (!data) return { label: 'Normal', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    switch (data.budgetStatus) {
      case 'overspending':
        return { label: 'Overspending Alert', cls: 'bg-red-50 text-red-700 border-red-200' };
      case 'completed':
        return { label: 'Budget Completed (100%)', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
      case 'warning':
        return { label: 'Warning (75%+)', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
      case 'half':
        return { label: '50% Budget Used', cls: 'bg-blue-50 text-blue-700 border-blue-200' };
      default:
        return { label: 'On Track', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    }
  })();

  return (
    <AppShell title="Home" subtitle={`Simple overview for ${monthKey}`}>
      {/* Clean Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <input
          type="month"
          value={monthKey}
          onChange={(e) => setMonthKey(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setQuickExpenseOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Expense
          </button>
          <button
            onClick={() => setQuickIncomeOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Income
          </button>
          <button
            onClick={() => setEditingBudget(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit Budget
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-5 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {editingBudget && (
        <form
          onSubmit={handleSaveBudget}
          className="mb-6 p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-wrap items-end gap-3"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Monthly Budget (₹)
            </label>
            <input
              type="number"
              min="0"
              step="100"
              required
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm w-40"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setEditingBudget(false)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
          >
            Cancel
          </button>
        </form>
      )}

      {loading || !data ? (
        <div className="space-y-6 animate-pulse">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
                <div className="h-3 w-24 rounded-full bg-slate-200" />
                <div className="h-7 w-20 rounded-lg bg-slate-200" />
                <div className="h-2.5 w-16 rounded-full bg-slate-100" />
              </div>
            ))}
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex justify-between">
              <div className="h-4 w-36 rounded-full bg-slate-200" />
              <div className="h-5 w-20 rounded-full bg-slate-100" />
            </div>
            <div className="h-3 w-full rounded-full bg-slate-100" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[1, 2].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="h-4 w-32 rounded-full bg-slate-200" />
                <div className="h-10 w-full rounded-xl bg-slate-100" />
                <div className="h-10 w-full rounded-xl bg-slate-100" />
                <div className="h-10 w-full rounded-xl bg-slate-100" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 4 Essential Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 apple-card">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                <span>Available Balance</span>
                <Wallet className="h-4 w-4 text-slate-700" />
              </div>
              <p
                className={`mt-2 text-xl sm:text-2xl font-bold ${
                  data.availableBalance >= 0 ? 'text-emerald-600' : 'text-red-600'
                }`}
              >
                {formatINR(data.availableBalance)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Income: {formatINR(data.totalIncome)}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 apple-card">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                <span>Spent This Month</span>
                <TrendingDown className="h-4 w-4 text-red-600" />
              </div>
              <p
                className={`mt-2 text-xl sm:text-2xl font-bold ${
                  data.budgetStatus === 'overspending' ? 'text-red-600' : 'text-slate-900'
                }`}
              >
                {formatINR(data.totalExpenses)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Daily avg: {formatINR(data.dailySpendingAverage)}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 apple-card">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                <span>Daily Limit Left</span>
                <TrendingUp className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-xl sm:text-2xl font-bold text-emerald-600">
                {formatINR(data.remainingDailyLimit)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                For {data.daysRemaining} day(s) left
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 apple-card">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                <span>Monthly Savings</span>
                <PiggyBank className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-xl sm:text-2xl font-bold text-emerald-600">
                {formatINR(data.monthlySavings)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {data.savingsPercentage}% of income
              </p>
            </div>
          </div>

          {/* Clean Budget Progress */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-sm font-bold text-slate-900">
                Monthly Budget: {formatINR(data.monthlyBudget)}
              </span>
              <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${statusBadge.cls}`}>
                {statusBadge.label}
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  data.budgetUtilizationPct > 100
                    ? 'bg-red-600'
                    : data.budgetUtilizationPct >= 75
                      ? 'bg-amber-500'
                      : 'bg-emerald-600'
                }`}
                style={{ width: `${Math.min(100, data.budgetUtilizationPct)}%` }}
              />
            </div>
            <div className="mt-2.5 flex justify-between text-xs text-slate-600">
              <span>{data.budgetUtilizationPct}% used</span>
              <span>
                {data.monthlyBudget - data.totalExpenses >= 0
                  ? `${formatINR(data.monthlyBudget - data.totalExpenses)} left`
                  : `Overspent by ${formatINR(Math.abs(data.monthlyBudget - data.totalExpenses))}`}
              </span>
            </div>
          </div>

          {/* Recent Transactions & Category Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-slate-900">Recent Transactions</h2>
                <Link
                  href="/transactions"
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  See All →
                </Link>
              </div>
              {data.recentTransactions.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  <p>No expenses recorded yet.</p>
                  <button
                    onClick={() => setQuickExpenseOpen(true)}
                    className="mt-2 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                  >
                    + Add Your First Expense
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.recentTransactions.slice(0, 6).map((tx) => (
                    <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {tx.description}
                        </p>
                        <p className="text-xs text-slate-500">
                          {tx.category} • {tx.payment_method}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-red-600 shrink-0">
                        -{formatINR(Number(tx.amount))}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-slate-900">Where Money Goes</h2>
                <Link
                  href="/reports"
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Reports →
                </Link>
              </div>
              {data.categoryBreakdown.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  <CalendarClock className="h-6 w-6 text-slate-400 mx-auto mb-2" />
                  <p>Your spending breakdown will appear here once you add expenses.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.categoryBreakdown}
                          dataKey="spent"
                          nameKey="category"
                          cx="50%"
                          cy="50%"
                          innerRadius={38}
                          outerRadius={66}
                        >
                          {data.categoryBreakdown.map((entry) => (
                            <Cell
                              key={entry.category}
                              fill={
                                CATEGORY_COLORS[entry.category as ExpenseCategory] || '#64748B'
                              }
                            />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val) => formatINR(Number(val))} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {data.categoryBreakdown.map((c) => (
                      <div key={c.category} className="flex items-center justify-between text-xs">
                        <span className="truncate text-slate-700">{c.category}</span>
                        <span className="font-semibold text-slate-900">
                          {formatINR(c.spent)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Upcoming Bills Strip (only shown if user has bills) */}
          {data.upcomingBills.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-slate-900">Upcoming Bills</h2>
                <Link
                  href="/budgets?tab=bills"
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Manage →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {data.upcomingBills.slice(0, 3).map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">{b.title}</p>
                      <p className="text-[11px] text-slate-500">Due {b.next_due_date}</p>
                    </div>
                    <span className="text-xs font-bold text-slate-900">
                      {formatINR(Number(b.amount))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quick Add Expense Modal */}
      {quickExpenseOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleQuickExpense}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4 animate-scale-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Quick Add Expense</h3>
              <button
                type="button"
                onClick={() => setQuickExpenseOpen(false)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  autoFocus
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="100"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Method</label>
                <select
                  value={expMethod}
                  onChange={(e) => setExpMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <input
                type="text"
                required
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="e.g. Chai, Lunch, Auto"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingExp}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="h-4 w-4" />
              {savingExp ? 'Saving...' : 'Save Expense'}
            </button>
          </form>
        </div>
      )}

      {/* Quick Add Income Modal */}
      {quickIncomeOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleQuickIncome}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4 animate-scale-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Quick Add Income</h3>
              <button
                type="button"
                onClick={() => setQuickIncomeOpen(false)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  autoFocus
                  value={incAmount}
                  onChange={(e) => setIncAmount(e.target.value)}
                  placeholder="10000"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Source</label>
                <select
                  value={incSource}
                  onChange={(e) => setIncSource(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {INCOME_SOURCES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <input
                type="text"
                required
                value={incDesc}
                onChange={(e) => setIncDesc(e.target.value)}
                placeholder="e.g. Salary, Freelance work"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingInc}
              className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="h-4 w-4" />
              {savingInc ? 'Saving...' : 'Save Income'}
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
}
