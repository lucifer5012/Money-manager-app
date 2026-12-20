'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import AppShell from '@/components/AppShell';

export default function SettingsPage() {
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [monthlyBudget, setMonthlyBudget] = useState('5000');
  const [dailyLimitOverride, setDailyLimitOverride] = useState('');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    fetch('/api/settings')
      .then((res) => res.json())
      .then((data) => {
        setEmail(data.email || '');
        if (data.profile) {
          setFullName(data.profile.full_name || '');
          setMonthlyBudget(String(data.profile.monthly_budget ?? 5000));
          setDailyLimitOverride(
            data.profile.daily_limit_override != null
              ? String(data.profile.daily_limit_override)
              : ''
          );
          setEmailAlerts(Boolean(data.profile.email_alerts_enabled));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setErrorMsg('');

    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName || null,
          monthly_budget: Number(monthlyBudget),
          daily_limit_override: dailyLimitOverride ? Number(dailyLimitOverride) : null,
          email_alerts_enabled: emailAlerts,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save settings');
      setSavedMsg('Settings updated successfully!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save settings');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title="Settings" subtitle="Manage your profile, default ₹5,000 budget, and alerts">
      <div className="max-w-xl bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        {loading ? (
          <p className="text-xs text-slate-500">Loading settings...</p>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {errorMsg}
              </div>
            )}
            {savedMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                {savedMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Account Email
              </label>
              <input
                type="email"
                disabled
                value={email}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Monthly Budget (₹)
              </label>
              <input
                type="number"
                min="0"
                step="100"
                required
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Custom Daily Spending Limit Override (₹, optional)
              </label>
              <input
                type="number"
                min="0"
                step="10"
                value={dailyLimitOverride}
                onChange={(e) => setDailyLimitOverride(e.target.value)}
                placeholder="Leave blank for automatic daily calculation"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={emailAlerts}
                onChange={(e) => setEmailAlerts(e.target.checked)}
              />
              Enable budget threshold alerts (50%, 75%, 90%, 100%) and bill reminders
            </label>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </form>
        )}
      </div>
    </AppShell>
  );
}
