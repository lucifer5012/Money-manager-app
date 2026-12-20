'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PlusCircle, Trash2, Wallet } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { INCOME_SOURCES, formatINR, getMonthKey } from '@/lib/constants';
import type { Income, DashboardSummary } from '@/lib/types';

export default function IncomePage() {
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [amount, setAmount] = useState('');
  const [source, setSource] = useState<string>(INCOME_SOURCES[0]);
  const [receivedAt, setReceivedAt] = useState('');

  useEffect(() => {
    setReceivedAt(new Date().toISOString().slice(0, 10));
  }, []);
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [incRes, dashRes] = await Promise.all([
        fetch('/api/incomes'),
        fetch(`/api/dashboard?month=${getMonthKey()}`),
      ]);
      const incJson = await incRes.json();
      const dashJson = await dashRes.json();
      if (incRes.ok) setIncomes(incJson.incomes ?? []);
      if (dashRes.ok) setSummary(dashJson);
    } catch {
      setError('Failed to load income data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/incomes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(amount),
          source,
          received_at: new Date(`${receivedAt}T09:00:00`).toISOString(),
          description,
          notes: notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to add income');
      setAmount('');
      setDescription('');
      setNotes('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save income');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this income entry?')) return;
    const res = await fetch(`/api/incomes/${id}`, { method: 'DELETE' });
    if (res.ok) await loadData();
  }

  return (
    <AppShell title="Income Management" subtitle="Track Salary, Freelancing, Business & Other Income">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">This Month Income</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">
            {formatINR(summary?.totalIncome ?? 0)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">This Month Expenses</p>
          <p className="text-2xl font-bold text-red-600 mt-1">
            {formatINR(summary?.totalExpenses ?? 0)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Remaining Money</p>
          <p
            className={`text-2xl font-bold mt-1 ${
              (summary?.availableBalance ?? 0) >= 0 ? 'text-emerald-600' : 'text-red-600'
            }`}
          >
            {formatINR(summary?.availableBalance ?? 0)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Add Income Form */}
        <form
          onSubmit={handleAdd}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">Record Income</h2>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹) *</label>
            <input
              type="number"
              step="0.01"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 15000"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Source *</label>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {INCOME_SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
            <input
              type="date"
              required
              value={receivedAt}
              onChange={(e) => setReceivedAt(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description *</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Monthly salary, Freelance website"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            {submitting ? 'Saving...' : 'Add Income'}
          </button>
        </form>

        {/* Income List */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Income History</h2>
          {loading ? (
            <p className="text-xs text-slate-500 py-8 text-center">Loading...</p>
          ) : incomes.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              No income entries recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {incomes.map((inc) => (
                <div key={inc.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{inc.description}</p>
                    <p className="text-xs text-slate-500">
                      {inc.source} • {new Date(inc.received_at).toLocaleDateString('en-IN')}
                      {inc.notes ? ` • ${inc.notes}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-emerald-600">
                      +{formatINR(Number(inc.amount))}
                    </span>
                    <button
                      onClick={() => handleDelete(inc.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      aria-label="Delete income"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
