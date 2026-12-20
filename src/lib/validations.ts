import { z } from 'zod';
import { EXPENSE_CATEGORIES, INCOME_SOURCES, PAYMENT_METHODS } from './constants';

export const expenseSchema = z.object({
  amount: z.coerce.number().positive('Amount must be greater than ₹0').max(100000000),
  category: z.enum(EXPENSE_CATEGORIES),
  occurred_at: z.string().min(1, 'Date and time is required'),
  payment_method: z.enum(PAYMENT_METHODS),
  description: z.string().trim().min(1, 'Description is required').max(200),
  notes: z.string().trim().max(500).optional().nullable(),
  upi_app: z.string().trim().max(50).optional().nullable(),
  upi_reference: z.string().trim().max(100).optional().nullable(),
});

export const incomeSchema = z.object({
  amount: z.coerce.number().positive('Amount must be greater than ₹0').max(100000000),
  source: z.enum(INCOME_SOURCES),
  received_at: z.string().min(1, 'Date is required'),
  description: z.string().trim().min(1, 'Description is required').max(200),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const budgetUpsertSchema = z.object({
  month_key: z.string().regex(/^(\d{4}-\d{2}|default)$/, 'Invalid month format'),
  category: z.string().min(1),
  amount: z.coerce.number().min(0, 'Budget cannot be negative').max(100000000),
});

export const savingsGoalSchema = z.object({
  title: z.string().trim().min(1, 'Goal title is required').max(120),
  target_amount: z.coerce.number().positive('Target amount must be greater than ₹0'),
  current_amount: z.coerce.number().min(0, 'Current amount cannot be negative').default(0),
  monthly_contribution: z.coerce.number().min(0).default(0),
  target_date: z.string().optional().nullable(),
  status: z.enum(['active', 'completed', 'paused']).default('active'),
});

export const recurringPaymentSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  amount: z.coerce.number().positive('Amount must be greater than ₹0'),
  category: z.enum(EXPENSE_CATEGORIES),
  payment_method: z.enum(PAYMENT_METHODS).default('UPI'),
  frequency: z.enum(['weekly', 'monthly', 'quarterly', 'yearly']).default('monthly'),
  next_due_date: z.string().min(1, 'Next due date is required'),
  reminder_days_before: z.coerce.number().int().min(0).max(30).default(3),
  is_active: z.boolean().default(true),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const bankAccountSchema = z.object({
  institution_name: z.string().trim().min(2, 'Bank or provider name is required').max(100),
  account_mask: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9X*]{4,12}$/, 'Enter masked last 4 digits (e.g., XXXX1234)'),
  account_type: z.enum(['savings', 'current', 'upi_linked']).default('savings'),
  aa_provider: z.string().trim().min(2).max(80).default('Manual Statement'),
});

export const profileSettingsSchema = z.object({
  full_name: z.string().trim().min(1).max(100).optional().nullable(),
  monthly_budget: z.coerce.number().min(0, 'Monthly budget cannot be negative').max(100000000),
  daily_limit_override: z.coerce.number().min(0).max(10000000).optional().nullable(),
  email_alerts_enabled: z.boolean().default(true),
});
