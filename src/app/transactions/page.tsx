'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Pencil, Trash2, Search, Plus, X } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, formatINR } from '@/lib/constants';
import type { Expense, Income } from '@/lib/types';

export default function TransactionsPage() {
  const [tab, setTab] = useState<'expenses' | 'income'>('expenses');
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const [editing, setEditing] = useState<Expense | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (category !== 'ALL') params.set('category', category);
      if (from) params.set('from', from);
      if (to) params.set('to', to);

      const [expRes, incRes] = await Promise.all([
        fetch(`/api/expenses?${params.toString()}`),
        fetch('/api/incomes'),
      ]);
      const expJson = await expRes.json();
      const incJson = await incRes.json();
      if (!expRes.ok) throw new Error(expJson.error || 'Failed to load expenses');
      setExpenses(expJson.expenses ?? []);
      setIncomes(incJson.incomes ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch transactions');
    } finally {
      setLoading(false);
    }
  }, [search, category, from, to]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleDeleteExpense(id: string) {
    if (!confirm('Delete this expense?')) return;
    const res = await fetch(`/api/expenses/${id}`, { method: 'DELETE' });
    if (res.ok) setExpenses((prev) => prev.filter((e) => e.id !== id));
  }

  async function handleDeleteIncome(id: string) {
    if (!confirm('Delete this income entry?')) return;
    const res = await fetch(`/api/incomes/${id}`, { method: 'DELETE' });
    if (res.ok) setIncomes((prev) => prev.filter((i) => i.id !== id));
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/expenses/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(editing.amount),
          category: editing.category,
          occurred_at: new Date(editing.occurred_at).toISOString(),
          payment_method: editing.payment_method,
          description: editing.description,
          notes: editing.notes,
        }),
      });
      if (res.ok) {
        setEditing(null);
        await loadData();
      }
    } finally {
      setSavingEdit(false);
    }
  }

  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const totalIncome = incomes.reduce((s, i) => s + Number(i.amount), 0);

  return (
    <AppShell
      title="Transactions"
      subtitle="All your expenses and income in one clean place"
    >
      {/* Simple Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
          <button
            onClick={() => setTab('expenses')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'expenses' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            Expenses ({expenses.length})
          </button>
          <button
            onClick={() => setTab('income')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'income' ? 'bg-emerald-600 text-white' : 'text-slate-600'
            }`}
          >
            Income ({incomes.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/add-expense"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Expense
          </Link>
          <Link
            href="/income"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Income
          </Link>
        </div>
      </div>

      {tab === 'expenses' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="ALL">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      )}

      <div className="mb-3 text-xs text-slate-600">
        {tab === 'expenses' ? (
          <span>
            Total Shown: <strong className="text-red-600">{formatINR(totalExpenses)}</strong>
          </span>
        ) : (
          <span>
            Total Income: <strong className="text-emerald-600">{formatINR(totalIncome)}</strong>
          </span>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-3 animate-pulse">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center justify-between py-2">
                <div className="space-y-2">
                  <div className="h-3.5 w-40 rounded-full bg-slate-200" />
                  <div className="h-2.5 w-28 rounded-full bg-slate-100" />
                </div>
                <div className="h-4 w-14 rounded-lg bg-slate-200" />
              </div>
            ))}
          </div>
        ) : tab === 'expenses' ? (
          expenses.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No expenses found. Click &ldquo;Add Expense&rdquo; to record one.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {expenses.map((exp) => (
                <div
                  key={exp.id}
                  className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {exp.description}
                    </p>
                    <p className="text-xs text-slate-500">
                      {exp.category} • {exp.payment_method} •{' '}
                      {new Date(exp.occurred_at).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold text-red-600 mr-1">
                      -{formatINR(Number(exp.amount))}
                    </span>
                    <button
                      onClick={() => setEditing(exp)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteExpense(exp.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : incomes.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No income recorded yet. Click &ldquo;Add Income&rdquo; to record one.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {incomes.map((inc) => (
              <div
                key={inc.id}
                className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {inc.description}
                  </p>
                  <p className="text-xs text-slate-500">
                    {inc.source} • {new Date(inc.received_at).toLocaleDateString('en-IN')}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-bold text-emerald-600 mr-1">
                    +{formatINR(Number(inc.amount))}
                  </span>
                  <button
                    onClick={() => handleDeleteIncome(inc.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Edit Expense</h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹)</label>
              <input
                type="number"
                step="0.01"
                required
                value={editing.amount}
                onChange={(e) => setEditing({ ...editing, amount: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={editing.category}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Method</label>
              <select
                value={editing.payment_method}
                onChange={(e) => setEditing({ ...editing, payment_method: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <input
                type="text"
                required
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
