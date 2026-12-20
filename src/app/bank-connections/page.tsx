'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import {
  Landmark,
  ShieldCheck,
  Upload,
  Check,
  X,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { EXPENSE_CATEGORIES, formatINR } from '@/lib/constants';
import type { BankAccount, ImportedTransaction } from '@/lib/types';

export default function BankConnectionsPage() {
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [imports, setImports] = useState<ImportedTransaction[]>([]);
  const [aaConfigured, setAaConfigured] = useState(false);
  const [aaProviderName, setAaProviderName] = useState('Account Aggregator Partner');

  const [institution, setInstitution] = useState('');
  const [mask, setMask] = useState('XXXX');
  const [accountType, setAccountType] = useState<'savings' | 'current' | 'upi_linked'>('savings');
  const [provider, setProvider] = useState('Manual Statement');
  const [consentChecked, setConsentChecked] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [importing, setImporting] = useState(false);

  const loadAll = useCallback(async () => {
    const [accRes, impRes] = await Promise.all([
      fetch('/api/bank-accounts'),
      fetch('/api/imports'),
    ]);
    if (accRes.ok) {
      const accJson = await accRes.json();
      setAccounts(accJson.accounts ?? []);
      setAaConfigured(Boolean(accJson.aaConfigured));
      setAaProviderName(accJson.aaProviderName || 'Account Aggregator Partner');
    }
    if (impRes.ok) {
      const impJson = await impRes.json();
      setImports(impJson.imports ?? []);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleAddAccount(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    if (!consentChecked) {
      setErrorMsg('Please confirm explicit consent for financial data tracking.');
      return;
    }

    const res = await fetch('/api/bank-accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        institution_name: institution,
        account_mask: mask,
        account_type: accountType,
        aa_provider: provider,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error || 'Failed to add bank source');
      return;
    }
    setInstitution('');
    setMask('XXXX');
    setConsentChecked(false);
    setStatusMsg('Bank / statement source saved.');
    await loadAll();
  }

  async function handleDeleteAccount(id: string) {
    await fetch(`/api/bank-accounts/${id}`, { method: 'DELETE' });
    await loadAll();
  }

  async function handleRevokeConsent(id: string) {
    await fetch(`/api/bank-accounts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ consent_status: 'revoked' }),
    });
    await loadAll();
  }

  function normalizeParsedRows(rawRows: Array<Record<string, unknown>>) {
    return rawRows
      .map((r) => {
        const keys = Object.keys(r);
        const findVal = (patterns: RegExp) => {
          const k = keys.find((key) => patterns.test(key.toLowerCase()));
          return k ? r[k] : undefined;
        };

        const dateVal = String(findVal(/date|txn|time|posted/) || new Date().toISOString());
        const descVal = String(
          findVal(/desc|narration|particular|remark|merchant|details/) || 'Bank Transaction'
        );
        const debitVal = Number(String(findVal(/debit|withdrawal|dr|amount/) || 0).replace(/[^0-9.-]/g, ''));
        const creditVal = Number(String(findVal(/credit|deposit|cr/) || 0).replace(/[^0-9.-]/g, ''));

        if (creditVal > 0 && debitVal === 0) {
          return { date: dateVal, description: descVal, amount: creditVal, direction: 'credit' as const };
        }
        const amt = Math.abs(debitVal || creditVal);
        const dir: 'debit' | 'credit' = debitVal < 0 ? 'debit' : creditVal > 0 ? 'credit' : 'debit';
        return { date: dateVal, description: descVal, amount: amt, direction: dir };
      })
      .filter((r) => Number.isFinite(r.amount) && r.amount > 0);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setErrorMsg('');
    setStatusMsg('');

    try {
      const name = file.name.toLowerCase();
      let rows: Array<{ date: string; description: string; amount: number; direction: 'debit' | 'credit' }> = [];

      if (name.endsWith('.csv')) {
        const text = await file.text();
        const parsed = Papa.parse<Record<string, unknown>>(text, {
          header: true,
          skipEmptyLines: true,
        });
        rows = normalizeParsedRows(parsed.data);
      } else if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const firstSheet = wb.SheetNames[0];
        const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheet]);
        rows = normalizeParsedRows(jsonRows);
      } else if (name.endsWith('.pdf')) {
        // Basic text-layer extraction for digital PDF bank statements
        const text = await file.text();
        const lines = text.split(/\r?\n/);
        const dateAmtRegex = /(\d{2}[\/\-]\d{2}[\/\-]\d{2,4})\s+(.+?)\s+([0-9,]+\.\d{2})/;
        for (const line of lines) {
          const m = line.match(dateAmtRegex);
          if (m) {
            const amt = Number(m[3].replace(/,/g, ''));
            if (amt > 0) {
              rows.push({
                date: m[1].split(/[\/\-]/).reverse().join('-'),
                description: m[2].trim(),
                amount: amt,
                direction: 'debit',
              });
            }
          }
        }
        if (rows.length === 0) {
          throw new Error(
            'Could not extract tabular transactions from this PDF (scanned or encrypted PDF). Please export CSV or Excel from your bank portal.'
          );
        }
      } else {
        throw new Error('Unsupported file format. Please upload CSV, XLSX, XLS, or PDF.');
      }

      if (rows.length === 0) {
        throw new Error('No valid transaction rows detected in file.');
      }

      const res = await fetch('/api/imports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bank_account_id: selectedAccountId || null,
          rows,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Import failed');

      setStatusMsg(
        `Imported ${json.totalStaged} row(s) (${json.duplicateCount} potential duplicate(s) flagged). Review below.`
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to parse statement');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  }

  async function updateCategory(id: string, category: string) {
    await fetch(`/api/imports/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ suggested_category: category }),
    });
    setImports((prev) =>
      prev.map((item) => (item.id === id ? { ...item, suggested_category: category } : item))
    );
  }

  async function handleImportAction(id: string, action: 'approve' | 'ignore') {
    const res = await fetch(`/api/imports/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    if (res.ok) await loadAll();
  }

  return (
    <AppShell
      title="Bank & UPI Connections"
      subtitle="India Account Aggregator (AA) ready + CSV, Excel & PDF statement imports"
    >
      {/* Security & Architecture Banner */}
      <div className="mb-6 p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3 items-start">
        <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-600 space-y-1">
          <p className="font-bold text-slate-900">
            Security & RBI Account Aggregator Architecture
          </p>
          <p>
            My Money Manager <strong>never stores UPI PINs, banking passwords, or OTPs</strong>.
            Live bank syncing requires an authorized Account Aggregator partner (e.g., Setu AA,
            Finvu, OneMoney) configured via <code>AA_API_BASE_URL</code>,{' '}
            <code>AA_CLIENT_ID</code>, and <code>AA_CLIENT_SECRET</code>.
          </p>
          <p className="text-slate-500">
            AA Partner Status:{' '}
            <strong className={aaConfigured ? 'text-emerald-700' : 'text-amber-700'}>
              {aaConfigured
                ? `Configured (${aaProviderName})`
                : 'Credentials not configured — use CSV / Excel / PDF statement import below'}
            </strong>
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Connect Bank / Statement Source */}
        <form
          onSubmit={handleAddAccount}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Landmark className="h-4 w-4 text-slate-800" />
            <h2 className="text-sm font-bold text-slate-900">Register Bank / UPI Account</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Bank / Institution *
              </label>
              <input
                type="text"
                required
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="e.g. HDFC Bank, SBI"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Masked Account *
              </label>
              <input
                type="text"
                required
                value={mask}
                onChange={(e) => setMask(e.target.value)}
                placeholder="XXXX1234"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Account Type</label>
              <select
                value={accountType}
                onChange={(e) =>
                  setAccountType(e.target.value as 'savings' | 'current' | 'upi_linked')
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="savings">Savings Account</option>
                <option value="current">Current Account</option>
                <option value="upi_linked">UPI-Linked Account</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Connection Mode
              </label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="Manual Statement">Statement Import (CSV/Excel/PDF)</option>
                <option value="Setu AA">Setu Account Aggregator</option>
                <option value="Finvu AA">Finvu Account Aggregator</option>
                <option value="OneMoney AA">OneMoney Account Aggregator</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              I give explicit consent to store masked account metadata and categorize imported
              transactions. No credentials, PINs, or OTPs are collected.
            </span>
          </label>

          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            Save Account Source
          </button>
        </form>

        {/* Statement Importer */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">Import Bank Statement</h2>
          </div>
          <p className="text-xs text-slate-500">
            Upload a <strong>CSV</strong>, <strong>Excel (.xlsx / .xls)</strong>, or digital{' '}
            <strong>PDF</strong> bank statement. Duplicates are automatically detected via SHA-256
            hash, and expenses are auto-categorized.
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Link to Account (Optional)
            </label>
            <select
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="">Unlinked / General Import</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.institution_name} ({a.account_mask})
                </option>
              ))}
            </select>
          </div>

          <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-2xl p-6 hover:bg-slate-50 cursor-pointer transition-colors">
            <Upload className="h-6 w-6 text-slate-400 mb-2" />
            <span className="text-xs font-semibold text-slate-700">
              {importing ? 'Processing statement...' : 'Click to upload CSV, Excel, or PDF'}
            </span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls,.pdf"
              disabled={importing}
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Connected Accounts List */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6">
        <h2 className="text-sm font-bold text-slate-900 mb-3">Connected Bank Sources</h2>
        {accounts.length === 0 ? (
          <p className="text-xs text-slate-500">No bank accounts registered yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {accounts.map((acc) => (
              <div key={acc.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {acc.institution_name} • {acc.account_mask}
                  </p>
                  <p className="text-xs text-slate-500">
                    {acc.aa_provider} • Status: <strong>{acc.consent_status}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {acc.consent_status !== 'revoked' && acc.aa_provider !== 'Manual Statement' && (
                    <button
                      onClick={() => handleRevokeConsent(acc.id)}
                      className="px-2.5 py-1 rounded-lg border border-amber-200 text-amber-700 text-xs font-semibold hover:bg-amber-50 cursor-pointer"
                    >
                      Revoke Consent
                    </button>
                  )}
                  <button
                    onClick={() => handleDeleteAccount(acc.id)}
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

      {/* Imported Transactions Staging Review */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <h2 className="text-sm font-bold text-slate-900 mb-3">
          Imported Transactions Review ({imports.filter((i) => i.status === 'pending').length}{' '}
          pending)
        </h2>
        {imports.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            No imported statement transactions yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {imports.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {new Date(item.raw_date).toLocaleDateString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-slate-900">{item.raw_description}</p>
                      {item.is_duplicate && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-semibold">
                          <AlertTriangle className="h-3 w-3" />
                          Possible Duplicate
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      {item.status === 'pending' && item.direction === 'debit' ? (
                        <select
                          value={item.suggested_category}
                          onChange={(e) => updateCategory(item.id, e.target.value)}
                          className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs"
                        >
                          {EXPENSE_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span>{item.direction === 'credit' ? 'Income' : item.suggested_category}</span>
                      )}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-bold ${
                        item.direction === 'credit' ? 'text-emerald-600' : 'text-red-600'
                      }`}
                    >
                      {item.direction === 'credit' ? '+' : '-'}
                      {formatINR(Number(item.amount))}
                    </td>
                    <td className="py-2.5 px-3 capitalize">{item.status}</td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {item.status === 'pending' && (
                        <div className="inline-flex gap-1">
                          <button
                            onClick={() => handleImportAction(item.id, 'approve')}
                            className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                            title="Approve & Save"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleImportAction(item.id, 'ignore')}
                            className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                            title="Ignore"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
