import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/api-auth';
import {
  getMonthDateRange,
  getMonthKey,
  getPreviousMonthKey,
} from '@/lib/constants';
import { getEffectiveMonthlyBudget } from '@/lib/finance-engine';

export async function GET(request: NextRequest) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const monthKey = request.nextUrl.searchParams.get('month') || getMonthKey();
  const prevMonthKey = getPreviousMonthKey(monthKey);
  const { start, end, daysInMonth } = getMonthDateRange(monthKey);
  const prevRange = getMonthDateRange(prevMonthKey);

  const monthKeys: string[] = [];
  let cursor = monthKey;
  for (let i = 0; i < 6; i++) {
    monthKeys.unshift(cursor);
    cursor = getPreviousMonthKey(cursor);
  }
  const sixMonthStart = getMonthDateRange(monthKeys[0]).start;

  const [monthlyBudget, sixExpensesRes, sixIncomesRes] = await Promise.all([
    getEffectiveMonthlyBudget(supabase, user.id, monthKey),
    supabase
      .from('expenses')
      .select('amount, category, occurred_at, payment_method, description')
      .eq('user_id', user.id)
      .gte('occurred_at', sixMonthStart)
      .lte('occurred_at', end)
      .order('occurred_at', { ascending: true }),
    supabase
      .from('incomes')
      .select('amount, source, received_at')
      .eq('user_id', user.id)
      .gte('received_at', sixMonthStart)
      .lte('received_at', end)
      .order('received_at', { ascending: true }),
  ]);

  const allExpenses = sixExpensesRes.data ?? [];
  const allIncomes = sixIncomesRes.data ?? [];

  const currentExpenses = allExpenses.filter(
    (e) => e.occurred_at >= start && e.occurred_at <= end
  );
  const currentIncomes = allIncomes.filter(
    (i) => i.received_at >= start && i.received_at <= end
  );
  const prevExpenses = allExpenses.filter(
    (e) => e.occurred_at >= prevRange.start && e.occurred_at <= prevRange.end
  );
  const prevIncomes = allIncomes.filter(
    (i) => i.received_at >= prevRange.start && i.received_at <= prevRange.end
  );

  const dailyMap = new Map<number, number>();
  for (let d = 1; d <= daysInMonth; d++) dailyMap.set(d, 0);
  for (const e of currentExpenses) {
    const day = new Date(e.occurred_at).getDate();
    dailyMap.set(day, (dailyMap.get(day) ?? 0) + Number(e.amount));
  }
  const dailySpending = Array.from(dailyMap.entries()).map(([day, amount]) => ({
    day: `${day}`,
    amount,
  }));

  const weeklyMap = new Map<string, number>([
    ['Week 1', 0],
    ['Week 2', 0],
    ['Week 3', 0],
    ['Week 4', 0],
    ['Week 5', 0],
  ]);
  for (const e of currentExpenses) {
    const day = new Date(e.occurred_at).getDate();
    const weekIdx = Math.min(5, Math.ceil(day / 7));
    const key = `Week ${weekIdx}`;
    weeklyMap.set(key, (weeklyMap.get(key) ?? 0) + Number(e.amount));
  }
  const weeklySpending = Array.from(weeklyMap.entries()).map(([week, amount]) => ({
    week,
    amount,
  }));

  const monthlySeries = monthKeys.map((mk) => {
    const r = getMonthDateRange(mk);
    const exp = allExpenses
      .filter((e) => e.occurred_at >= r.start && e.occurred_at <= r.end)
      .reduce((s, e) => s + Number(e.amount), 0);
    const inc = allIncomes
      .filter((i) => i.received_at >= r.start && i.received_at <= r.end)
      .reduce((s, i) => s + Number(i.amount), 0);
    return {
      month: mk,
      income: inc,
      expenses: exp,
      savings: Math.max(0, inc - exp),
    };
  });

  const catMap = new Map<string, number>();
  for (const e of currentExpenses) {
    catMap.set(e.category, (catMap.get(e.category) ?? 0) + Number(e.amount));
  }
  const categoryBreakdown = Array.from(catMap.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  const totalExpenses = currentExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const totalIncome = currentIncomes.reduce((s, i) => s + Number(i.amount), 0);
  const prevTotalExpenses = prevExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const prevTotalIncome = prevIncomes.reduce((s, i) => s + Number(i.amount), 0);

  return NextResponse.json({
    monthKey,
    prevMonthKey,
    summary: {
      totalIncome,
      totalExpenses,
      savings: Math.max(0, totalIncome - totalExpenses),
      savingsPercentage:
        totalIncome > 0 ? Math.round(((totalIncome - totalExpenses) / totalIncome) * 100) : 0,
      monthlyBudget,
      budgetUtilizationPct:
        monthlyBudget > 0 ? Math.round((totalExpenses / monthlyBudget) * 1000) / 10 : 0,
      prevTotalExpenses,
      prevTotalIncome,
      expenseChangePct:
        prevTotalExpenses > 0
          ? Math.round(((totalExpenses - prevTotalExpenses) / prevTotalExpenses) * 100)
          : 0,
    },
    dailySpending,
    weeklySpending,
    monthlySeries,
    categoryBreakdown,
    transactions: currentExpenses,
  });
}
