import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_MONTHLY_BUDGET,
  EXPENSE_CATEGORIES,
  formatINR,
  getMonthDateRange,
  getMonthKey,
  type ExpenseCategory,
} from './constants';
import type { BudgetStatusLevel } from './types';

export function evaluateBudgetStatus(spent: number, budget: number): BudgetStatusLevel {
  if (budget <= 0) return spent > 0 ? 'overspending' : 'normal';
  const pct = (spent / budget) * 100;
  if (pct > 100) return 'overspending';
  if (pct >= 100) return 'completed';
  if (pct >= 75) return 'warning';
  if (pct >= 50) return 'half';
  return 'normal';
}

export function autoCategorizeTransaction(description: string): ExpenseCategory {
  const text = description.toLowerCase();

  if (
    /\b(swiggy|zomato|zepto|blinkit|instamart|restaurant|cafe|coffee|chai|tea|lunch|dinner|breakfast|bakery|pizza|burger|biryani|grocer|milk|sabzi|food|eat)\b/.test(
      text
    )
  ) {
    return 'Food & Drinks';
  }
  if (
    /\b(uber|ola|rapido|metro|irctc|rail|bus|auto|cab|petrol|diesel|fuel|parking|toll|flight|travel)\b/.test(
      text
    )
  ) {
    return 'Transportation';
  }
  if (/\b(jio|airtel|vodafone|vi\b|bsnl|recharge|prepaid|postpaid|mobile)\b/.test(text)) {
    return 'Mobile Recharge';
  }
  if (/\b(act fibernet|broadband|wifi|internet|fiber|hathway|excitel)\b/.test(text)) {
    return 'Internet';
  }
  if (/\b(rent|landlord|pg\b|hostel|maintenance|society)\b/.test(text)) {
    return 'Rent';
  }
  if (/\b(electricity|bescom|msedcl|tata power|adani electricity|power bill|eb bill)\b/.test(text)) {
    return 'Electricity';
  }
  if (/\b(netflix|spotify|prime|hotstar|youtube|apple|icloud|subscription|chatgpt|notion)\b/.test(text)) {
    return 'Subscriptions';
  }
  if (/\b(movie|bookmyshow|pvr|inox|game|concert|cinema|entertainment)\b/.test(text)) {
    return 'Entertainment';
  }
  if (/\b(pharmacy|apollo|medplus|1mg|pharmeasy|hospital|clinic|doctor|lab|health|medicine)\b/.test(text)) {
    return 'Healthcare';
  }
  if (/\b(salon|barber|gym|fitness|cosmetic|skincare|nykaa|personal care|grooming)\b/.test(text)) {
    return 'Personal Care';
  }
  if (/\b(udemy|coursera|book|tuition|course|exam|college|school|education|stationery)\b/.test(text)) {
    return 'Education';
  }
  if (/\b(amazon|flipkart|myntra|ajio|meesho|mall|mart|store|shopping|clothes|shoes)\b/.test(text)) {
    return 'Shopping';
  }

  return 'Other Expenses';
}

export function normalizeCategory(cat: string): ExpenseCategory {
  const found = EXPENSE_CATEGORIES.find((c) => c.toLowerCase() === cat.trim().toLowerCase());
  return found ?? 'Other Expenses';
}

export function computeTransactionHash(
  userId: string,
  dateIso: string,
  amount: number,
  description: string
): string {
  const dateDay = dateIso.slice(0, 10);
  const normalizedDesc = description.trim().toLowerCase().replace(/\s+/g, ' ');
  const payload = `${userId}|${dateDay}|${amount.toFixed(2)}|${normalizedDesc}`;
  return createHash('sha256').update(payload).digest('hex');
}

export async function getEffectiveMonthlyBudget(
  supabase: SupabaseClient,
  userId: string,
  monthKey: string
): Promise<number> {
  const { data: monthBudget } = await supabase
    .from('budgets')
    .select('amount')
    .eq('user_id', userId)
    .eq('month_key', monthKey)
    .eq('category', 'TOTAL')
    .maybeSingle();

  if (monthBudget && Number(monthBudget.amount) > 0) {
    return Number(monthBudget.amount);
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('monthly_budget')
    .eq('id', userId)
    .maybeSingle();

  if (profile && Number(profile.monthly_budget) > 0) {
    return Number(profile.monthly_budget);
  }

  return DEFAULT_MONTHLY_BUDGET;
}

export async function syncBudgetAndBillNotifications(
  supabase: SupabaseClient,
  userId: string,
  monthKey = getMonthKey()
): Promise<void> {
  const { start, end } = getMonthDateRange(monthKey);
  const [monthlyBudget, expensesRes, recurringRes] = await Promise.all([
    getEffectiveMonthlyBudget(supabase, userId, monthKey),
    supabase
      .from('expenses')
      .select('amount')
      .eq('user_id', userId)
      .gte('occurred_at', start)
      .lte('occurred_at', end),
    supabase
      .from('recurring_payments')
      .select('id, title, amount, next_due_date, reminder_days_before')
      .eq('user_id', userId)
      .eq('is_active', true),
  ]);

  const totalSpent = (expensesRes.data ?? []).reduce((sum, r) => sum + Number(r.amount), 0);
  const notificationsToInsert: Array<{
    user_id: string;
    type: string;
    title: string;
    message: string;
    dedupe_key: string;
  }> = [];

  if (monthlyBudget > 0) {
    const pct = (totalSpent / monthlyBudget) * 100;

    if (pct > 100) {
      notificationsToInsert.push({
        user_id: userId,
        type: 'budget_exceeded',
        title: 'Overspending Alert',
        message: `You have spent ${formatINR(totalSpent)} against your ${formatINR(monthlyBudget)} budget (${Math.round(pct)}%).`,
        dedupe_key: `budget_${monthKey}_exceeded`,
      });
    } else if (pct >= 100) {
      notificationsToInsert.push({
        user_id: userId,
        type: 'budget_100',
        title: 'Budget Completed (100%)',
        message: `You have reached 100% of your ${formatINR(monthlyBudget)} monthly budget.`,
        dedupe_key: `budget_${monthKey}_100`,
      });
    } else if (pct >= 90) {
      notificationsToInsert.push({
        user_id: userId,
        type: 'budget_90',
        title: 'Critical Budget Warning (90%)',
        message: `You have used ${Math.round(pct)}% (${formatINR(totalSpent)}) of your ${formatINR(monthlyBudget)} monthly budget.`,
        dedupe_key: `budget_${monthKey}_90`,
      });
    } else if (pct >= 75) {
      notificationsToInsert.push({
        user_id: userId,
        type: 'budget_75',
        title: 'Budget Warning (75%)',
        message: `You have used ${Math.round(pct)}% (${formatINR(totalSpent)}) of your ${formatINR(monthlyBudget)} budget.`,
        dedupe_key: `budget_${monthKey}_75`,
      });
    } else if (pct >= 50) {
      notificationsToInsert.push({
        user_id: userId,
        type: 'budget_50',
        title: '50% Budget Used',
        message: `You have spent ${formatINR(totalSpent)} (${Math.round(pct)}% of your ${formatINR(monthlyBudget)} monthly budget).`,
        dedupe_key: `budget_${monthKey}_50`,
      });
    }
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (const bill of recurringRes.data ?? []) {
    const due = new Date(`${bill.next_due_date}T00:00:00`);
    const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays <= Number(bill.reminder_days_before) && diffDays >= -7) {
      const when =
        diffDays < 0
          ? `${Math.abs(diffDays)} day(s) overdue`
          : diffDays === 0
            ? 'due today'
            : `due in ${diffDays} day(s)`;
      notificationsToInsert.push({
        user_id: userId,
        type: 'recurring_due',
        title: `Upcoming Bill: ${bill.title}`,
        message: `${bill.title} (${formatINR(Number(bill.amount))}) is ${when} (${bill.next_due_date}).`,
        dedupe_key: `recurring_${bill.id}_${bill.next_due_date}`,
      });
    }
  }

  if (notificationsToInsert.length > 0) {
    await supabase
      .from('notifications')
      .upsert(notificationsToInsert, { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true });
  }
}

export function advanceDueDate(currentDateStr: string, frequency: string): string {
  const d = new Date(`${currentDateStr}T00:00:00Z`);
  if (frequency === 'weekly') {
    d.setUTCDate(d.getUTCDate() + 7);
  } else if (frequency === 'quarterly') {
    d.setUTCMonth(d.getUTCMonth() + 3);
  } else if (frequency === 'yearly') {
    d.setUTCFullYear(d.getUTCFullYear() + 1);
  } else {
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  return d.toISOString().slice(0, 10);
}
