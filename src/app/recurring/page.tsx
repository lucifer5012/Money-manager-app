'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, PlusCircle, Repeat, Trash2, AlertTriangle } from 'lucide-react';
import AppShell from '@/components/AppShell';
import PlanTabs from '@/components/PlanTabs';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, formatINR } from '@/lib/constants';
import type { RecurringPayment } from '@/lib/types';

export default function RecurringPaymentsPage() {
  const [items, setItems] = useState<RecurringPayment[]>([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>('Mobile Recharge');
  const [paymentMethod, setPaymentMethod] = useState<string>('UPI');
  const [frequency, setFrequency] = useState<string>('monthly');
  const [nextDueDate, setNextDueDate] = useState('');

  useEffect(() => {
    setNextDueDate(new Date().toISOString().slice(0, 10));
  }, []);
  const [reminderDays, setReminderDays] = useState('3');

  const loadRecurring = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/recurring');
    const json = await res.json();
    if (res.ok) setItems(json.recurring ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadRecurring();
  }, [loadRecurring]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/recurring', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        amount: Number(amount),
        category,
        payment_method: paymentMethod,
        frequency,
        next_due_date: nextDueDate,
        reminder_days_before: Number(reminderDays),
        is_active: true,
      }),
    });
    if (res.ok) {
      setTitle('');
      setAmount('');
      await loadRecurring();
    }
  }

  async function handleMarkPaid(id: string) {
    const res = await fetch(`/api/recurring/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'mark_paid' }),
    });
    if (res.ok) await loadRecurring();
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this recurring payment?')) return;
    const res = await fetch(`/api/recurring/${id}`, { method: 'DELETE' });
    if (res.ok) await loadRecurring();
  }

  return (
    <AppShell
      title="Budgets & Goals"
      subtitle="Track subscriptions, mobile recharge, internet, rent, and electricity bills"
    >
      <PlanTabs />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <Repeat className="h-4 w-4 text-slate-800" />
            <h2 className="text-sm font-bold text-slate-900">Add Recurring Bill</h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Bill Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Jio Recharge, WiFi, Rent"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹) *</label>
              <input
                type="number"
                required
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="299"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Frequency</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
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
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Next Due Date *</label>
              <input
                type="date"
                required
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Remind (Days)</label>
              <input
                type="number"
                min="0"
                max="30"
                value={reminderDays}
                onChange={(e) => setReminderDays(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            Add Recurring Bill
          </button>
        </form>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Scheduled Bills & Subscriptions</h2>
          {loading ? (
            <p className="text-xs text-slate-500 py-8 text-center">Loading...</p>
          ) : items.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              No recurring payments yet. Add mobile recharge, internet, or rent reminders.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {items.map((bill) => {
                const due = new Date(`${bill.next_due_date}T00:00:00`);
                const diffDays = Math.ceil(
                  (due.getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000
                );
                const isDueSoon = diffDays <= bill.reminder_days_before;

                return (
                  <div
                    key={bill.id}
                    className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900">{bill.title}</p>
                        {isDueSoon && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            <AlertTriangle className="h-3 w-3" />
                            {diffDays < 0
                              ? 'Overdue'
                              : diffDays === 0
                                ? 'Due Today'
                                : `In ${diffDays}d`}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {bill.category} • {bill.frequency} • Next due: {bill.next_due_date}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 mr-2">
                        {formatINR(Number(bill.amount))}
                      </span>
                      <button
                        onClick={() => handleMarkPaid(bill.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Paid
                      </button>
                      <button
                        onClick={() => handleDelete(bill.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
