import type { ExpenseCategory, IncomeSource, PaymentMethod } from './constants';

export interface Profile {
  id: string;
  full_name: string | null;
  currency: string;
  monthly_budget: number;
  daily_limit_override: number | null;
  email_alerts_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface Expense {
  id: string;
  user_id: string;
  amount: number;
  category: ExpenseCategory | string;
  occurred_at: string;
  payment_method: PaymentMethod | string;
  description: string;
  notes: string | null;
  upi_app: string | null;
  upi_reference: string | null;
  source: 'manual' | 'csv_import' | 'excel_import' | 'pdf_import' | 'aa_sync' | 'recurring';
  bank_account_id: string | null;
  external_hash: string | null;
  created_at: string;
  updated_at: string;
}

export interface Income {
  id: string;
  user_id: string;
  amount: number;
  source: IncomeSource | string;
  received_at: string;
  description: string;
  notes: string | null;
  external_hash: string | null;
  created_at: string;
  updated_at: string;
}

export interface Budget {
  id: string;
  user_id: string;
  month_key: string;
  category: string;
  amount: number;
  created_at: string;
  updated_at: string;
}

export interface SavingsGoal {
  id: string;
  user_id: string;
  title: string;
  target_amount: number;
  current_amount: number;
  monthly_contribution: number;
  target_date: string | null;
  status: 'active' | 'completed' | 'paused';
  created_at: string;
  updated_at: string;
}

export interface RecurringPayment {
  id: string;
  user_id: string;
  title: string;
  amount: number;
  category: string;
  payment_method: string;
  frequency: 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  next_due_date: string;
  reminder_days_before: number;
  is_active: boolean;
  last_paid_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface BankAccount {
  id: string;
  user_id: string;
  institution_name: string;
  account_mask: string;
  account_type: 'savings' | 'current' | 'upi_linked';
  aa_provider: string;
  consent_id: string | null;
  consent_status: 'not_connected' | 'pending_consent' | 'active' | 'revoked' | 'manual_import';
  consent_expires_at: string | null;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ImportedTransaction {
  id: string;
  user_id: string;
  bank_account_id: string | null;
  raw_date: string;
  raw_description: string;
  amount: number;
  direction: 'debit' | 'credit';
  suggested_category: string;
  payment_method: string;
  external_hash: string;
  is_duplicate: boolean;
  status: 'pending' | 'approved' | 'ignored';
  linked_expense_id: string | null;
  linked_income_id: string | null;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  type: 'budget_50' | 'budget_75' | 'budget_90' | 'budget_100' | 'budget_exceeded' | 'recurring_due' | 'system';
  title: string;
  message: string;
  dedupe_key: string | null;
  is_read: boolean;
  created_at: string;
}

export interface AiCoachMessage {
  id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export type BudgetStatusLevel = 'normal' | 'half' | 'warning' | 'completed' | 'overspending';

export interface DashboardSummary {
  monthKey: string;
  totalIncome: number;
  totalExpenses: number;
  availableBalance: number;
  monthlySavings: number;
  savingsPercentage: number;
  monthlyBudget: number;
  budgetUtilizationPct: number;
  budgetStatus: BudgetStatusLevel;
  dailySpendingAverage: number;
  remainingDailyLimit: number;
  daysElapsed: number;
  daysRemaining: number;
  previousMonthExpenses: number;
  previousMonthIncome: number;
  categoryBreakdown: Array<{
    category: string;
    spent: number;
    budget: number;
    percentage: number;
  }>;
  recentTransactions: Expense[];
  upcomingBills: RecurringPayment[];
  unreadNotificationsCount: number;
}
