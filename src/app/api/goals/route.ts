import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/api-auth';
import { savingsGoalSchema } from '@/lib/validations';

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const { data, error } = await supabase
    .from('savings_goals')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ goals: data ?? [] });
}

export async function POST(request: NextRequest) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const body = await request.json();
  const parsed = savingsGoalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid savings goal' },
      { status: 400 }
    );
  }

  const status =
    parsed.data.current_amount >= parsed.data.target_amount ? 'completed' : parsed.data.status;

  const { data, error } = await supabase
    .from('savings_goals')
    .insert({
      user_id: user.id,
      title: parsed.data.title,
      target_amount: parsed.data.target_amount,
      current_amount: parsed.data.current_amount,
      monthly_contribution: parsed.data.monthly_contribution,
      target_date: parsed.data.target_date || null,
      status,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ goal: data }, { status: 201 });
}
