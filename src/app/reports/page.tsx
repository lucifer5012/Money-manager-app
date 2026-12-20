'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import Papa from 'papaparse';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import AppShell from '@/components/AppShell';
import { formatINR, getMonthKey } from '@/lib/constants';

interface ReportsResponse {
  monthKey: string;
  prevMonthKey: string;
  summary: {
    totalIncome: number;
    totalExpenses: number;
    savings: number;
    savingsPercentage: number;
    monthlyBudget: number;
    budgetUtilizationPct: number;
    prevTotalExpenses: number;
    prevTotalIncome: number;
    expenseChangePct: number;
  };
  dailySpending: Array<{ day: string; amount: number }>;
  weeklySpending: Array<{ week: string; amount: number }>;
  monthlySeries: Array<{ month: string; income: number; expenses: number; savings: number }>;
  categoryBreakdown: Array<{ category: string; amount: number }>;
  transactions: Array<{
    occurred_at: string;
    description: string;
    category: string;
    payment_method: string;
    amount: number;
  }>;
}

export default function ReportsPage() {
  const [monthKey, setMonthKey] = useState('');

  useEffect(() => {
    setMonthKey(getMonthKey(new Date()));
  }, []);
  const [data, setData] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    if (!monthKey) return;
    setLoading(true);
    const res = await fetch(`/api/reports?month=${monthKey}`);
    const json = await res.json();
    if (res.ok) setData(json);
    setLoading(false);
  }, [monthKey]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  function exportCSV() {
    if (!data) return;
    const csv = Papa.unparse(
      data.transactions.map((t) => ({
        Date: new Date(t.occurred_at).toLocaleDateString('en-IN'),
        Description: t.description,
        Category: t.category,
        PaymentMethod: t.payment_method,
        AmountINR: t.amount,
      }))
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-money-manager-report-${monthKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportPDF() {
    if (!data) return;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(`My Money Manager - Financial Report (${monthKey})`, 14, 18);

    doc.setFontSize(10);
    doc.text(`Total Income: INR ${data.summary.totalIncome.toFixed(2)}`, 14, 28);
    doc.text(`Total Expenses: INR ${data.summary.totalExpenses.toFixed(2)}`, 14, 34);
    doc.text(`Monthly Budget: INR ${data.summary.monthlyBudget.toFixed(2)} (${data.summary.budgetUtilizationPct}%)`, 14, 40);
    doc.text(`Savings: INR ${data.summary.savings.toFixed(2)} (${data.summary.savingsPercentage}%)`, 14, 46);

    autoTable(doc, {
      startY: 54,
      head: [['Date', 'Description', 'Category', 'Method', 'Amount (INR)']],
      body: data.transactions.map((t) => [
        new Date(t.occurred_at).toLocaleDateString('en-IN'),
        t.description,
        t.category,
        t.payment_method,
        Number(t.amount).toFixed(2),
      ]),
    });

    doc.save(`my-money-manager-report-${monthKey}.pdf`);
  }

  return (
    <AppShell
      title="Reports & Analytics"
      subtitle="Daily, weekly, and monthly insights with CSV & PDF exports"
    >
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
        <div className="flex items-center gap-2">
          <button
            onClick={exportCSV}
            disabled={!data}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            onClick={exportPDF}
            disabled={!data}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            Export PDF
          </button>
        </div>
      </div>

      {loading || !data ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading analytics...</div>
      ) : (
        <div className="space-y-6">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Savings Rate</p>
              <p className="text-xl font-bold text-emerald-600 mt-1">
                {data.summary.savingsPercentage}%
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Budget Utilization</p>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {data.summary.budgetUtilizationPct}%
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">vs Previous Month</p>
              <p
                className={`text-xl font-bold mt-1 ${
                  data.summary.expenseChangePct > 0 ? 'text-red-600' : 'text-emerald-600'
                }`}
              >
                {data.summary.expenseChangePct > 0 ? '+' : ''}
                {data.summary.expenseChangePct}%
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Prev Month Expenses</p>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {formatINR(data.summary.prevTotalExpenses)}
              </p>
            </div>
          </div>

          {/* Daily & Weekly Spending */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h2 className="text-sm font-bold text-slate-900 mb-4">Daily Spending ({monthKey})</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.dailySpending}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => formatINR(Number(v))} />
                    <Bar dataKey="amount" fill="#0F172A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h2 className="text-sm font-bold text-slate-900 mb-4">Weekly Spending</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.weeklySpending}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="week" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => formatINR(Number(v))} />
                    <Bar dataKey="amount" fill="#059669" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 6-Month Income vs Expenses & Category Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h2 className="text-sm font-bold text-slate-900 mb-4">
                6-Month Income vs Expenses
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.monthlySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => formatINR(Number(v))} />
                    <Legend />
                    <Line type="monotone" dataKey="income" stroke="#059669" strokeWidth={2} />
                    <Line type="monotone" dataKey="expenses" stroke="#DC2626" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h2 className="text-sm font-bold text-slate-900 mb-4">Category-Wise Expenses</h2>
              {data.categoryBreakdown.length === 0 ? (
                <p className="text-xs text-slate-500 py-16 text-center">No expenses this month.</p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.categoryBreakdown} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" tick={{ fontSize: 11 }} />
                      <YAxis dataKey="category" type="category" width={115} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v) => formatINR(Number(v))} />
                      <Bar dataKey="amount" fill="#2563EB" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
