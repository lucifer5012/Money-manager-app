import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/api-auth';
import { incomeSchema } from '@/lib/validations';

export async function GET(request: NextRequest) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const limit = Math.min(Number(request.nextUrl.searchParams.get('limit') || 200), 500);
  const { data, error } = await supabase
    .from('incomes')
    .select('*')
    .eq('user_id', user.id)
    .order('received_at', { ascending: false })
    .limit(limit);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ incomes: data ?? [] });
}

export async function POST(request: NextRequest) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const body = await request.json();
  const parsed = incomeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid income data' },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from('incomes')
    .insert({
      user_id: user.id,
      amount: parsed.data.amount,
      source: parsed.data.source,
      received_at: new Date(parsed.data.received_at).toISOString(),
      description: parsed.data.description,
      notes: parsed.data.notes || null,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ income: data }, { status: 201 });
}
