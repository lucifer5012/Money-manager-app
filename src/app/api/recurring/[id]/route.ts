import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/api-auth';
import { recurringPaymentSchema } from '@/lib/validations';
import { advanceDueDate, syncBudgetAndBillNotifications } from '@/lib/finance-engine';
import { getMonthKey } from '@/lib/constants';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;
  const { id } = await context.params;

  const body = await request.json();

  if (body.action === 'mark_paid') {
    const { data: bill, error: billErr } = await supabase
      .from('recurring_payments')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (billErr || !bill) {
      return NextResponse.json({ error: 'Recurring payment not found' }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    const { error: expErr } = await supabase.from('expenses').insert({
      user_id: user.id,
      amount: bill.amount,
      category: bill.category,
      occurred_at: nowIso,
      payment_method: bill.payment_method,
      description: `${bill.title} (Recurring)`,
      notes: bill.notes,
      source: 'recurring',
    });

    if (expErr) return NextResponse.json({ error: expErr.message }, { status: 500 });

    const nextDue = advanceDueDate(bill.next_due_date, bill.frequency);
    const { data: updated, error: updErr } = await supabase
      .from('recurring_payments')
      .update({ last_paid_at: nowIso, next_due_date: nextDue })
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 });

    await syncBudgetAndBillNotifications(supabase, user.id, getMonthKey());
    return NextResponse.json({ recurring: updated });
  }

  if (typeof body.is_active === 'boolean' && Object.keys(body).length === 1) {
    const { data, error } = await supabase
      .from('recurring_payments')
      .update({ is_active: body.is_active })
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ recurring: data });
  }

  const parsed = recurringPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid recurring payment' },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from('recurring_payments')
    .update({
      title: parsed.data.title,
      amount: parsed.data.amount,
      category: parsed.data.category,
      payment_method: parsed.data.payment_method,
      frequency: parsed.data.frequency,
      next_due_date: parsed.data.next_due_date,
      reminder_days_before: parsed.data.reminder_days_before,
      is_active: parsed.data.is_active,
      notes: parsed.data.notes || null,
    })
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ recurring: data });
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
    .from('recurring_payments')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
