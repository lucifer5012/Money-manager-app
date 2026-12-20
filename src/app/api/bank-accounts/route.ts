import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/api-auth';
import { bankAccountSchema } from '@/lib/validations';

export async function GET() {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const { data, error } = await supabase
    .from('bank_accounts')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const aaConfigured = Boolean(
    process.env.AA_API_BASE_URL && process.env.AA_CLIENT_ID && process.env.AA_CLIENT_SECRET
  );

  return NextResponse.json({
    accounts: data ?? [],
    aaConfigured,
    aaProviderName: process.env.AA_PROVIDER_NAME || 'Account Aggregator Partner',
  });
}

export async function POST(request: NextRequest) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;

  const body = await request.json();
  const parsed = bankAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid bank account details' },
      { status: 400 }
    );
  }

  const isAA = parsed.data.aa_provider !== 'Manual Statement';
  const aaConfigured = Boolean(
    process.env.AA_API_BASE_URL && process.env.AA_CLIENT_ID && process.env.AA_CLIENT_SECRET
  );

  const consentStatus = isAA
    ? aaConfigured
      ? 'pending_consent'
      : 'not_connected'
    : 'manual_import';

  const { data, error } = await supabase
    .from('bank_accounts')
    .insert({
      user_id: user.id,
      institution_name: parsed.data.institution_name,
      account_mask: parsed.data.account_mask.toUpperCase(),
      account_type: parsed.data.account_type,
      aa_provider: parsed.data.aa_provider,
      consent_status: consentStatus,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ account: data }, { status: 201 });
}
