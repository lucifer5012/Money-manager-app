import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { getAuthenticatedContext } from '@/lib/api-auth';
import {
  formatINR,
  getMonthDateRange,
  getMonthKey,
  getPreviousMonthKey,
} from '@/lib/constants';
import { getEffectiveMonthlyBudget } from '@/lib/finance-engine';

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const { data, error } = await supabase
    .from('ai_coach_messages')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })
    .limit(50);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    messages: data ?? [],
    openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
  });
}

export async function POST(request: NextRequest) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const body = await request.json();
  const userMessage = String(body.message || '').trim();
  if (!userMessage) {
    return NextResponse.json({ error: 'Message is required' }, { status: 400 });
  }

  const monthKey = getMonthKey();
  const prevMonthKey = getPreviousMonthKey(monthKey);
  const { start, end, daysInMonth } = getMonthDateRange(monthKey);
  const prevRange = getMonthDateRange(prevMonthKey);

  const [
    monthlyBudget,
    expensesRes,
    prevExpensesRes,
    incomesRes,
    catBudgetsRes,
    goalsRes,
    recurringRes,
    historyRes,
  ] = await Promise.all([
    getEffectiveMonthlyBudget(supabase, user.id, monthKey),
    supabase
      .from('expenses')
      .select('amount, category, occurred_at, payment_method, description')
      .eq('user_id', user.id)
      .gte('occurred_at', start)
      .lte('occurred_at', end)
      .order('occurred_at', { ascending: false }),
    supabase
      .from('expenses')
      .select('amount, category')
      .eq('user_id', user.id)
      .gte('occurred_at', prevRange.start)
      .lte('occurred_at', prevRange.end),
    supabase
      .from('incomes')
      .select('amount, source')
      .eq('user_id', user.id)
      .gte('received_at', start)
      .lte('received_at', end),
    supabase
      .from('budgets')
      .select('category, amount')
      .eq('user_id', user.id)
      .eq('month_key', monthKey)
      .neq('category', 'TOTAL'),
    supabase
      .from('savings_goals')
      .select('title, target_amount, current_amount, monthly_contribution')
      .eq('user_id', user.id)
      .eq('status', 'active'),
    supabase
      .from('recurring_payments')
      .select('title, amount, category, next_due_date')
      .eq('user_id', user.id)
      .eq('is_active', true),
    supabase
      .from('ai_coach_messages')
      .select('role, content')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  const expenses = expensesRes.data ?? [];
  const prevExpenses = prevExpensesRes.data ?? [];
  const incomes = incomesRes.data ?? [];

  const totalSpent = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const totalIncome = incomes.reduce((s, i) => s + Number(i.amount), 0);
  const prevTotalSpent = prevExpenses.reduce((s, e) => s + Number(e.amount), 0);

  const catTotals: Record<string, number> = {};
  for (const e of expenses) {
    catTotals[e.category] = (catTotals[e.category] ?? 0) + Number(e.amount);
  }
  const prevCatTotals: Record<string, number> = {};
  for (const e of prevExpenses) {
    prevCatTotals[e.category] = (prevCatTotals[e.category] ?? 0) + Number(e.amount);
  }

  const now = new Date();
  const daysElapsed = Math.max(1, now.getDate());
  const daysRemaining = Math.max(1, daysInMonth - now.getDate() + 1);
  const dailyAverage = totalSpent / daysElapsed;
  const remainingBudget = Math.max(0, monthlyBudget - totalSpent);
  const recommendedDailyLimit = remainingBudget / daysRemaining;

  const financialContext = {
    month: monthKey,
    monthlyBudgetINR: monthlyBudget,
    totalIncomeINR: totalIncome,
    totalSpentINR: totalSpent,
    remainingBudgetINR: monthlyBudget - totalSpent,
    budgetUtilizationPct: monthlyBudget > 0 ? Math.round((totalSpent / monthlyBudget) * 100) : 0,
    dailyAverageINR: Math.round(dailyAverage),
    recommendedDailyLimitINR: Math.round(recommendedDailyLimit),
    daysElapsed,
    daysRemaining,
    previousMonthTotalSpentINR: prevTotalSpent,
    spendingByCategoryINR: catTotals,
    previousMonthByCategoryINR: prevCatTotals,
    categoryBudgets: catBudgetsRes.data ?? [],
    recentTransactions: expenses.slice(0, 25),
    activeSavingsGoals: goalsRes.data ?? [],
    upcomingRecurringBills: recurringRes.data ?? [],
  };

  let assistantReply = '';

  if (process.env.OPENAI_API_KEY) {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const systemPrompt = `You are "My Money Manager AI Coach", a practical, honest personal finance assistant for an Indian user managing their finances in INR (₹).

STRICT RULES:
1. Base EVERY number, category, and insight ONLY on the verified JSON financial data provided below. Never invent, guess, or fabricate transactions or amounts.
2. If the user has zero transactions in a category or month, state that clearly instead of making up numbers.
3. Never claim you can move money, execute UPI payments, or modify bank accounts.
4. Give concise, actionable advice tailored to their ₹${monthlyBudget} monthly budget.`;

    const priorTurns = (historyRes.data ?? [])
      .reverse()
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      temperature: 0.3,
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'system',
          content: `VERIFIED USER DATABASE SNAPSHOT:\n${JSON.stringify(financialContext)}`,
        },
        ...priorTurns,
        { role: 'user', content: userMessage },
      ],
    });

    assistantReply =
      completion.choices[0]?.message?.content?.trim() ||
      'I could not generate a response right now. Please try again.';
  } else {
    const sortedCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
    const topCat = sortedCats[0];
    const increasingCats = sortedCats
      .filter(([cat, amt]) => amt > (prevCatTotals[cat] ?? 0))
      .map(([cat, amt]) => `${cat} (+${formatINR(amt - (prevCatTotals[cat] ?? 0))})`);

    if (expenses.length === 0) {
      assistantReply = [
        `You currently have **0 recorded expenses** for ${monthKey}.`,
        `Your monthly budget is **${formatINR(monthlyBudget)}**, giving you a daily spending limit of **${formatINR(recommendedDailyLimit)}/day** for the remaining ${daysRemaining} days.`,
        `Add your daily expenses or import a bank statement so I can analyze where your money goes.`,
      ].join('\n\n');
    } else {
      assistantReply = [
        `Based on your **${expenses.length} recorded expenses** this month (${monthKey}):`,
        `- **Total Spent:** ${formatINR(totalSpent)} of ${formatINR(monthlyBudget)} (**${financialContext.budgetUtilizationPct}%** used)`,
        topCat
          ? `- **Highest Spending Category:** ${topCat[0]} at **${formatINR(topCat[1])}**`
          : '',
        increasingCats.length > 0
          ? `- **Increasing vs Last Month:** ${increasingCats.slice(0, 3).join(', ')}`
          : `- **Month-over-Month:** No category has exceeded last month's spending yet.`,
        `- **Daily Spending Limit:** Keep daily spending under **${formatINR(recommendedDailyLimit)}/day** for the remaining ${daysRemaining} days to stay within budget.`,
        `- **Projected Monthly Savings:** ${formatINR(Math.max(0, totalIncome - totalSpent))} (Income: ${formatINR(totalIncome)}).`,
      ]
        .filter(Boolean)
        .join('\n');
    }
  }

  await supabase.from('ai_coach_messages').insert([
    { user_id: user.id, role: 'user', content: userMessage },
    { user_id: user.id, role: 'assistant', content: assistantReply },
  ]);

  return NextResponse.json({ reply: assistantReply });
}

export async function DELETE() {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  await supabase.from('ai_coach_messages').delete().eq('user_id', user.id);
  return NextResponse.json({ cleared: true });
}
