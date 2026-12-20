import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/api-auth';
import { expenseSchema } from '@/lib/validations';
import { syncBudgetAndBillNotifications } from '@/lib/finance-engine';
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
  const parsed = expenseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid expense data' },
      { status: 400 }
    );
  }

  const occurredIso = new Date(parsed.data.occurred_at).toISOString();

  const { data, error } = await supabase
    .from('expenses')
    .update({
      amount: parsed.data.amount,
      category: parsed.data.category,
      occurred_at: occurredIso,
      payment_method: parsed.data.payment_method,
      description: parsed.data.description,
      notes: parsed.data.notes || null,
      upi_app: parsed.data.upi_app || null,
      upi_reference: parsed.data.upi_reference || null,
    })
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await syncBudgetAndBillNotifications(supabase, user.id, getMonthKey(new Date(occurredIso)));
  return NextResponse.json({ expense: data });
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
    .from('expenses')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await syncBudgetAndBillNotifications(supabase, user.id, getMonthKey());
  return NextResponse.json({ deleted: true });
}
