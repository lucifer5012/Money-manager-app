export const EXPENSE_CATEGORIES = [
  'Food & Drinks',
  'Shopping',
  'Transportation',
  'Mobile Recharge',
  'Internet',
  'Rent',
  'Electricity',
  'Entertainment',
  'Healthcare',
  'Personal Care',
  'Education',
  'Subscriptions',
  'Other Expenses',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const INCOME_SOURCES = [
  'Salary',
  'Freelancing',
  'Business',
  'Other Income',
] as const;

export type IncomeSource = (typeof INCOME_SOURCES)[number];

export const PAYMENT_METHODS = [
  'UPI',
  'Cash',
  'Debit Card',
  'Credit Card',
  'Net Banking',
  'Wallet',
  'Bank Transfer',
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const UPI_APPS = [
  'Google Pay',
  'PhonePe',
  'Paytm',
  'BHIM',
  'Amazon Pay',
  'Other UPI',
] as const;

export const DEFAULT_MONTHLY_BUDGET = 5000;

export const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  'Food & Drinks': '#0F766E',
  Shopping: '#2563EB',
  Transportation: '#D97706',
  'Mobile Recharge': '#7C3AED',
  Internet: '#0891B2',
  Rent: '#1E293B',
  Electricity: '#EA580C',
  Entertainment: '#DB2777',
  Healthcare: '#DC2626',
  'Personal Care': '#059669',
  Education: '#4F46E5',
  Subscriptions: '#9333EA',
  'Other Expenses': '#64748B',
};

export const BUDGET_THRESHOLDS = [
  { pct: 100, type: 'budget_100' as const, label: 'Budget Completed (100%)' },
  { pct: 90, type: 'budget_90' as const, label: 'Critical Warning (90%)' },
  { pct: 75, type: 'budget_75' as const, label: 'Warning (75%)' },
  { pct: 50, type: 'budget_50' as const, label: 'Halfway Alert (50%)' },
];

export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safe);
}

export function getMonthKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getPreviousMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  let y = Number(yStr);
  let m = Number(mStr) - 1;
  if (m === 0) {
    m = 12;
    y -= 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

export function getMonthDateRange(monthKey: string): { start: string; end: string; daysInMonth: number } {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const startDate = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0));
  const endDate = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
  return {
    start: startDate.toISOString(),
    end: endDate.toISOString(),
    daysInMonth: endDate.getUTCDate(),
  };
}
