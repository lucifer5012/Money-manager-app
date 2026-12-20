import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/api-auth';
import { recurringPaymentSchema } from '@/lib/validations';
import { syncBudgetAndBillNotifications } from '@/lib/finance-engine';

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const { data, error } = await supabase
    .from('recurring_payments')
    .select('*')
    .eq('user_id', user.id)
    .order('next_due_date', { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ recurring: data ?? [] });
}

export async function POST(request: NextRequest) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const body = await request.json();
  const parsed = recurringPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid recurring payment' },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from('recurring_payments')
    .insert({
      user_id: user.id,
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
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await syncBudgetAndBillNotifications(supabase, user.id);
  return NextResponse.json({ recurring: data }, { status: 201 });
}
