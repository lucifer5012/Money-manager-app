import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/api-auth';
import { savingsGoalSchema } from '@/lib/validations';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;
  const { id } = await context.params;

  const body = await request.json();

  if (typeof body.add_amount === 'number' && body.add_amount > 0) {
    const { data: existing, error: fetchErr } = await supabase
      .from('savings_goals')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: 'Goal not found' }, { status: 404 });
    }

    const nextAmount = Number(existing.current_amount) + Number(body.add_amount);
    const nextStatus = nextAmount >= Number(existing.target_amount) ? 'completed' : existing.status;

    const { data, error } = await supabase
      .from('savings_goals')
      .update({ current_amount: nextAmount, status: nextStatus })
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ goal: data });
  }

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
    .update({
      title: parsed.data.title,
      target_amount: parsed.data.target_amount,
      current_amount: parsed.data.current_amount,
      monthly_contribution: parsed.data.monthly_contribution,
      target_date: parsed.data.target_date || null,
      status,
    })
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ goal: data });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;
  const { id } = await context.params;

  const { error } = await supabase
    .from('savings_goals')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
