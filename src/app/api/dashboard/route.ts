import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/api-auth';
import {
  EXPENSE_CATEGORIES,
  getMonthDateRange,
  getMonthKey,
  getPreviousMonthKey,
} from '@/lib/constants';
import {
  evaluateBudgetStatus,
  getEffectiveMonthlyBudget,
  syncBudgetAndBillNotifications,
} from '@/lib/finance-engine';

export async function GET(request: NextRequest) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const monthKey = request.nextUrl.searchParams.get('month') || getMonthKey();
  const prevMonthKey = getPreviousMonthKey(monthKey);
  const { start, end, daysInMonth } = getMonthDateRange(monthKey);
  const prevRange = getMonthDateRange(prevMonthKey);

  await syncBudgetAndBillNotifications(supabase, user.id, monthKey);

  const [
    monthlyBudget,
    expensesRes,
    incomesRes,
    prevExpensesRes,
    prevIncomesRes,
    catBudgetsRes,
    recentRes,
    upcomingRes,
    notifRes,
    profileRes,
  ] = await Promise.all([
    getEffectiveMonthlyBudget(supabase, user.id, monthKey),
    supabase
      .from('expenses')
      .select('amount, category')
      .eq('user_id', user.id)
      .gte('occurred_at', start)
      .lte('occurred_at', end),
    supabase
      .from('incomes')
      .select('amount')
      .eq('user_id', user.id)
      .gte('received_at', start)
      .lte('received_at', end),
    supabase
      .from('expenses')
      .select('amount')
      .eq('user_id', user.id)
      .gte('occurred_at', prevRange.start)
      .lte('occurred_at', prevRange.end),
    supabase
      .from('incomes')
      .select('amount')
      .eq('user_id', user.id)
      .gte('received_at', prevRange.start)
      .lte('received_at', prevRange.end),
    supabase
      .from('budgets')
      .select('category, amount')
      .eq('user_id', user.id)
      .eq('month_key', monthKey)
      .neq('category', 'TOTAL'),
    supabase
      .from('expenses')
      .select('*')
      .eq('user_id', user.id)
      .order('occurred_at', { ascending: false })
      .limit(8),
    supabase
      .from('recurring_payments')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .order('next_due_date', { ascending: true })
      .limit(5),
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('is_read', false),
    supabase
      .from('profiles')
      .select('daily_limit_override')
      .eq('id', user.id)
      .maybeSingle(),
  ]);

  const expenses = expensesRes.data ?? [];
  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const totalIncome = (incomesRes.data ?? []).reduce((s, i) => s + Number(i.amount), 0);
  const previousMonthExpenses = (prevExpensesRes.data ?? []).reduce((s, e) => s + Number(e.amount), 0);
  const previousMonthIncome = (prevIncomesRes.data ?? []).reduce((s, i) => s + Number(i.amount), 0);

  const availableBalance = totalIncome - totalExpenses;
  const monthlySavings = Math.max(0, availableBalance);
  const savingsPercentage = totalIncome > 0 ? Math.round((availableBalance / totalIncome) * 100) : 0;

  const budgetUtilizationPct =
    monthlyBudget > 0 ? Math.round((totalExpenses / monthlyBudget) * 1000) / 10 : 0;
  const budgetStatus = evaluateBudgetStatus(totalExpenses, monthlyBudget);

  const now = new Date();
  const currentMonthKey = getMonthKey(now);
  const daysElapsed = monthKey === currentMonthKey ? Math.max(1, now.getDate()) : daysInMonth;
  const daysRemaining =
    monthKey === currentMonthKey ? Math.max(1, daysInMonth - now.getDate() + 1) : 0;

  const dailySpendingAverage = Math.round((totalExpenses / daysElapsed) * 100) / 100;
  const remainingBudget = Math.max(0, monthlyBudget - totalExpenses);
  const calculatedDailyLimit =
    daysRemaining > 0 ? Math.round((remainingBudget / daysRemaining) * 100) / 100 : 0;
  const remainingDailyLimit =
    profileRes.data?.daily_limit_override != null
      ? Number(profileRes.data.daily_limit_override)
      : calculatedDailyLimit;

  const catBudgetMap = new Map<string, number>();
  for (const b of catBudgetsRes.data ?? []) {
    catBudgetMap.set(b.category, Number(b.amount));
  }

  const catSpendMap = new Map<string, number>();
  for (const e of expenses) {
    catSpendMap.set(e.category, (catSpendMap.get(e.category) ?? 0) + Number(e.amount));
  }

  const categoryBreakdown = EXPENSE_CATEGORIES.map((category) => {
    const spent = catSpendMap.get(category) ?? 0;
    const budget = catBudgetMap.get(category) ?? 0;
    const percentage =
      totalExpenses > 0 ? Math.round((spent / totalExpenses) * 1000) / 10 : 0;
    return { category, spent, budget, percentage };
  })
    .filter((c) => c.spent > 0 || c.budget > 0)
    .sort((a, b) => b.spent - a.spent);

  return NextResponse.json({
    monthKey,
    totalIncome,
    totalExpenses,
    availableBalance,
    monthlySavings,
    savingsPercentage,
    monthlyBudget,
    budgetUtilizationPct,
    budgetStatus,
    dailySpendingAverage,
    remainingDailyLimit,
    daysElapsed,
    daysRemaining,
    previousMonthExpenses,
    previousMonthIncome,
    categoryBreakdown,
    recentTransactions: recentRes.data ?? [],
    upcomingBills: upcomingRes.data ?? [],
    unreadNotificationsCount: notifRes.count ?? 0,
  });
}
