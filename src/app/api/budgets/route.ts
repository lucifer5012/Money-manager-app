import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/api-auth';
import { budgetUpsertSchema } from '@/lib/validations';
import { getMonthDateRange, getMonthKey } from '@/lib/constants';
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
  const { start, end } = getMonthDateRange(monthKey);

  const [monthlyBudget, budgetsRes, expensesRes] = await Promise.all([
    getEffectiveMonthlyBudget(supabase, user.id, monthKey),
    supabase.from('budgets').select('*').eq('user_id', user.id).eq('month_key', monthKey),
    supabase
      .from('expenses')
      .select('category, amount')
      .eq('user_id', user.id)
      .gte('occurred_at', start)
      .lte('occurred_at', end),
  ]);

  const spentByCategory: Record<string, number> = {};
  let totalSpent = 0;
  for (const exp of expensesRes.data ?? []) {
    const amt = Number(exp.amount);
    totalSpent += amt;
    spentByCategory[exp.category] = (spentByCategory[exp.category] ?? 0) + amt;
  }

  return NextResponse.json({
    monthKey,
    monthlyBudget,
    totalSpent,
    status: evaluateBudgetStatus(totalSpent, monthlyBudget),
    budgets: budgetsRes.data ?? [],
    spentByCategory,
  });
}

export async function POST(request: NextRequest) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const body = await request.json();
  const parsed = budgetUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid budget data' },
      { status: 400 }
    );
  }

  const { month_key, category, amount } = parsed.data;

  const { data, error } = await supabase
    .from('budgets')
    .upsert(
      { user_id: user.id, month_key, category, amount },
      { onConflict: 'user_id,month_key,category' }
    )
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (category === 'TOTAL') {
    await supabase.from('profiles').update({ monthly_budget: amount }).eq('id', user.id);
  }

  await syncBudgetAndBillNotifications(
    supabase,
    user.id,
    month_key === 'default' ? getMonthKey() : month_key
  );

  return NextResponse.json({ budget: data });
}
