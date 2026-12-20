import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/api-auth';
import { normalizeCategory, syncBudgetAndBillNotifications } from '@/lib/finance-engine';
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

  const { data: row, error: fetchErr } = await supabase
    .from('imported_transactions')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (fetchErr || !row) {
    return NextResponse.json({ error: 'Imported transaction not found' }, { status: 404 });
  }

  if (body.suggested_category && !body.action) {
    const { data, error } = await supabase
      .from('imported_transactions')
      .update({ suggested_category: normalizeCategory(body.suggested_category) })
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ item: data });
  }

  if (body.action === 'ignore') {
    const { data, error } = await supabase
      .from('imported_transactions')
      .update({ status: 'ignored' })
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ item: data });
  }

  if (body.action === 'approve') {
    if (row.status === 'approved') return NextResponse.json({ item: row });

    const category = body.suggested_category
      ? normalizeCategory(body.suggested_category)
      : row.suggested_category;

    if (row.direction === 'debit') {
      const { data: expense, error: expErr } = await supabase
        .from('expenses')
        .insert({
          user_id: user.id,
          amount: row.amount,
          category,
          occurred_at: row.raw_date,
          payment_method: row.payment_method,
          description: row.raw_description,
          source: 'csv_import',
          bank_account_id: row.bank_account_id,
          external_hash: row.external_hash,
        })
        .select()
        .single();

      if (expErr) return NextResponse.json({ error: expErr.message }, { status: 500 });

      const { data: updated, error: updErr } = await supabase
        .from('imported_transactions')
        .update({
          status: 'approved',
          suggested_category: category,
          linked_expense_id: expense.id,
        })
        .eq('id', id)
        .eq('user_id', user.id)
        .select()
        .single();

      if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 });
      await syncBudgetAndBillNotifications(supabase, user.id, getMonthKey(new Date(row.raw_date)));
      return NextResponse.json({ item: updated });
    } else {
      const { data: income, error: incErr } = await supabase
        .from('incomes')
        .insert({
          user_id: user.id,
          amount: row.amount,
          source: 'Other Income',
          received_at: row.raw_date,
          description: row.raw_description,
          external_hash: row.external_hash,
        })
        .select()
        .single();

      if (incErr) return NextResponse.json({ error: incErr.message }, { status: 500 });

      const { data: updated, error: updErr } = await supabase
        .from('imported_transactions')
        .update({ status: 'approved', linked_income_id: income.id })
        .eq('id', id)
        .eq('user_id', user.id)
        .select()
        .single();

      if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 });
      return NextResponse.json({ item: updated });
    }
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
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
    .from('imported_transactions')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
