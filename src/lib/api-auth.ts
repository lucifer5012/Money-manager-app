import { NextResponse } from 'next/server';
import { createClient, isSupabaseConfiguredServer } from '@/lib/supabase/server';

export async function getAuthenticatedContext() {
  if (!isSupabaseConfiguredServer()) {
    return {
      error: NextResponse.json(
        { error: 'Supabase is not configured.' },
        { status: 503 }
      ),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }

  return { supabase, user };
}
