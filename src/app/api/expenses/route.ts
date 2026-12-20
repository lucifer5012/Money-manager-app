import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/api-auth';
import { expenseSchema } from '@/lib/validations';
import {
  computeTransactionHash,
  syncBudgetAndBillNotifications,
} from '@/lib/finance-engine';
import { getMonthKey } from '@/lib/constants';

export async function GET(request: NextRequest) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const sp = request.nextUrl.searchParams;
  const search = sp.get('search')?.trim() || '';
  const category = sp.get('category')?.trim() || '';
  const from = sp.get('from')?.trim() || '';
  const to = sp.get('to')?.trim() || '';
  const limit = Math.min(Number(sp.get('limit') || 200), 500);

  let query = supabase
    .from('expenses')
    .select('*')
    .eq('user_id', user.id)
    .order('occurred_at', { ascending: false })
    .limit(limit);

  if (category && category !== 'ALL') query = query.eq('category', category);
  if (from) query = query.gte('occurred_at', new Date(from).toISOString());
  if (to) {
    const toDate = new Date(to);
    toDate.setHours(23, 59, 59, 999);
    query = query.lte('occurred_at', toDate.toISOString());
  }
  if (search) {
    query = query.or(`description.ilike.%${search}%,notes.ilike.%${search}%,category.ilike.%${search}%`);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ expenses: data ?? [] });
}

export async function POST(request: NextRequest) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const body = await request.json();
  const parsed = expenseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid expense data' },
      { status: 400 }
    );
  }

  const occurredIso = new Date(parsed.data.occurred_at).toISOString();
  const hash = computeTransactionHash(
    user.id,
    occurredIso,
    parsed.data.amount,
    parsed.data.description
  );

  const { data, error } = await supabase
    .from('expenses')
    .insert({
      user_id: user.id,
      amount: parsed.data.amount,
      category: parsed.data.category,
      occurred_at: occurredIso,
      payment_method: parsed.data.payment_method,
      description: parsed.data.description,
      notes: parsed.data.notes || null,
      upi_app: parsed.data.upi_app || null,
      upi_reference: parsed.data.upi_reference || null,
      source: 'manual',
      external_hash: hash,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await syncBudgetAndBillNotifications(supabase, user.id, getMonthKey(new Date(occurredIso)));
  return NextResponse.json({ expense: data }, { status: 201 });
}
