import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/api-auth';
import { profileSettingsSchema } from '@/lib/validations';
import { DEFAULT_MONTHLY_BUDGET, getMonthKey } from '@/lib/constants';
import { syncBudgetAndBillNotifications } from '@/lib/finance-engine';

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  let { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile) {
    const { data: created } = await supabase
      .from('profiles')
      .insert({
        id: user.id,
        full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
        currency: 'INR',
        monthly_budget: DEFAULT_MONTHLY_BUDGET,
      })
      .select()
      .single();
    profile = created;
  }

  return NextResponse.json({ profile, email: user.email });
}

export async function PATCH(request: NextRequest) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const body = await request.json();
  const parsed = profileSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid settings' },
      { status: 400 }
    );
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .upsert({
      id: user.id,
      full_name: parsed.data.full_name ?? null,
      monthly_budget: parsed.data.monthly_budget,
      daily_limit_override: parsed.data.daily_limit_override ?? null,
      email_alerts_enabled: parsed.data.email_alerts_enabled,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const currentMonth = getMonthKey();
  await supabase.from('budgets').upsert(
    {
      user_id: user.id,
      month_key: currentMonth,
      category: 'TOTAL',
      amount: parsed.data.monthly_budget,
    },
    { onConflict: 'user_id,month_key,category' }
  );

  await syncBudgetAndBillNotifications(supabase, user.id, currentMonth);
  return NextResponse.json({ profile });
}
