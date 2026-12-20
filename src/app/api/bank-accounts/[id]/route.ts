import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/api-auth';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthenticatedContext();
  if ('error' in ctx) return ctx.error;
  const { supabase, user } = ctx;
  const { id } = await context.params;

  const body = await request.json();
  const allowedStatuses = ['not_connected', 'pending_consent', 'active', 'revoked', 'manual_import'];

  if (!allowedStatuses.includes(body.consent_status)) {
    return NextResponse.json({ error: 'Invalid consent status' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('bank_accounts')
    .update({ consent_status: body.consent_status })
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ account: data });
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
    .from('bank_accounts')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
