import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/api-auth';
import {
  autoCategorizeTransaction,
  computeTransactionHash,
  normalizeCategory,
} from '@/lib/finance-engine';

interface IncomingRow {
  date: string;
  description: string;
  amount: number;
  direction?: 'debit' | 'credit';
  payment_method?: string;
  category?: string;
}

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const { data, error } = await supabase
    .from('imported_transactions')
    .select('*')
    .eq('user_id', user.id)
    .order('raw_date', { ascending: false })
    .limit(200);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ imports: data ?? [] });
}

export async function POST(request: NextRequest) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const body = await request.json();
  const rows: IncomingRow[] = Array.isArray(body.rows) ? body.rows : [];
  const bankAccountId: string | null = body.bank_account_id || null;

  if (rows.length === 0) {
    return NextResponse.json({ error: 'No valid statement rows provided' }, { status: 400 });
  }

  const [expHashesRes, impHashesRes] = await Promise.all([
    supabase
      .from('expenses')
      .select('external_hash')
      .eq('user_id', user.id)
      .not('external_hash', 'is', null),
    supabase.from('imported_transactions').select('external_hash').eq('user_id', user.id),
  ]);

  const existingHashes = new Set<string>();
  for (const r of expHashesRes.data ?? []) {
    if (r.external_hash) existingHashes.add(r.external_hash);
  }
  for (const r of impHashesRes.data ?? []) {
    if (r.external_hash) existingHashes.add(r.external_hash);
  }

  const stagedRecords = [];
  let duplicateCount = 0;

  for (const row of rows.slice(0, 500)) {
    const amount = Math.abs(Number(row.amount));
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const parsedDate = new Date(row.date);
    const isoDate = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();
    const description = String(row.description || 'Bank Statement Entry').trim().slice(0, 200);
    const direction = row.direction === 'credit' ? 'credit' : 'debit';
    const hash = computeTransactionHash(user.id, isoDate, amount, description);
    const isDuplicate = existingHashes.has(hash);
    if (isDuplicate) duplicateCount++;
    existingHashes.add(hash);

    const suggestedCategory = row.category
      ? normalizeCategory(row.category)
      : autoCategorizeTransaction(description);

    const paymentMethod =
      row.payment_method || (/\bupi\b/i.test(description) ? 'UPI' : 'Bank Transfer');

    stagedRecords.push({
      user_id: user.id,
      bank_account_id: bankAccountId,
      raw_date: isoDate,
      raw_description: description,
      amount,
      direction,
      suggested_category: suggestedCategory,
      payment_method: paymentMethod,
      external_hash: hash,
      is_duplicate: isDuplicate,
      status: 'pending',
    });
  }

  if (stagedRecords.length === 0) {
    return NextResponse.json({ error: 'No valid positive amount rows found' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('imported_transactions')
    .insert(stagedRecords)
    .select();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (bankAccountId) {
    await supabase
      .from('bank_accounts')
      .update({ last_synced_at: new Date().toISOString() })
      .eq('id', bankAccountId)
      .eq('user_id', user.id);
  }

  return NextResponse.json(
    { imported: data ?? [], totalStaged: stagedRecords.length, duplicateCount },
    { status: 201 }
  );
}
