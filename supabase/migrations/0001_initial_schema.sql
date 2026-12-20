-- My Money Manager: Initial Database Schema & Row Level Security
-- Compatible with Supabase PostgreSQL 15+

create extension if not exists pgcrypto;
create schema if not exists private;

-- 1. Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  currency text not null default 'INR',
  monthly_budget numeric(12, 2) not null default 5000.00 check (monthly_budget >= 0),
  daily_limit_override numeric(12, 2) check (daily_limit_override is null or daily_limit_override >= 0),
  email_alerts_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 2. Bank Accounts (Account Aggregator & manual statement sources)
-- Security: NEVER stores UPI PINs, banking passwords, or OTPs.
create table if not exists public.bank_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  institution_name text not null,
  account_mask text not null,
  account_type text not null default 'savings' check (account_type in ('savings', 'current', 'upi_linked')),
  aa_provider text not null default 'Manual Statement',
  consent_id text,
  consent_status text not null default 'manual_import' check (consent_status in ('not_connected', 'pending_consent', 'active', 'revoked', 'manual_import')),
  consent_expires_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.bank_accounts enable row level security;

create policy "bank_accounts_select_own" on public.bank_accounts
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "bank_accounts_insert_own" on public.bank_accounts
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "bank_accounts_update_own" on public.bank_accounts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "bank_accounts_delete_own" on public.bank_accounts
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create index if not exists idx_bank_accounts_user_id on public.bank_accounts(user_id);

-- 3. Expenses
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  category text not null,
  occurred_at timestamptz not null default now(),
  payment_method text not null default 'UPI',
  description text not null,
  notes text,
  upi_app text,
  upi_reference text,
  source text not null default 'manual' check (source in ('manual', 'csv_import', 'excel_import', 'pdf_import', 'aa_sync', 'recurring')),
  bank_account_id uuid references public.bank_accounts(id) on delete set null,
  external_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.expenses enable row level security;

create policy "expenses_select_own" on public.expenses
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "expenses_insert_own" on public.expenses
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "expenses_update_own" on public.expenses
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "expenses_delete_own" on public.expenses
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create index if not exists idx_expenses_user_occurred on public.expenses(user_id, occurred_at desc);
create index if not exists idx_expenses_user_category on public.expenses(user_id, category);
create index if not exists idx_expenses_user_hash on public.expenses(user_id, external_hash) where external_hash is not null;

-- 4. Incomes
create table if not exists public.incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  source text not null check (source in ('Salary', 'Freelancing', 'Business', 'Other Income')),
  received_at timestamptz not null default now(),
  description text not null,
  notes text,
  external_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.incomes enable row level security;

create policy "incomes_select_own" on public.incomes
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "incomes_insert_own" on public.incomes
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "incomes_update_own" on public.incomes
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "incomes_delete_own" on public.incomes
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create index if not exists idx_incomes_user_received on public.incomes(user_id, received_at desc);

-- 5. Budgets (Overall monthly budget + per-category budgets)
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month_key text not null, -- e.g., '2026-12' or 'default'
  category text not null,  -- 'TOTAL' or exact expense category name
  amount numeric(12, 2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month_key, category)
);

alter table public.budgets enable row level security;

create policy "budgets_select_own" on public.budgets
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "budgets_insert_own" on public.budgets
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "budgets_update_own" on public.budgets
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "budgets_delete_own" on public.budgets
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create index if not exists idx_budgets_user_month on public.budgets(user_id, month_key);

-- 6. Savings Goals
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  target_amount numeric(12, 2) not null check (target_amount > 0),
  current_amount numeric(12, 2) not null default 0 check (current_amount >= 0),
  monthly_contribution numeric(12, 2) not null default 0 check (monthly_contribution >= 0),
  target_date date,
  status text not null default 'active' check (status in ('active', 'completed', 'paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.savings_goals enable row level security;

create policy "savings_goals_select_own" on public.savings_goals
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "savings_goals_insert_own" on public.savings_goals
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "savings_goals_update_own" on public.savings_goals
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "savings_goals_delete_own" on public.savings_goals
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create index if not exists idx_savings_goals_user on public.savings_goals(user_id);

-- 7. Recurring Payments
create table if not exists public.recurring_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  amount numeric(12, 2) not null check (amount > 0),
  category text not null,
  payment_method text not null default 'UPI',
  frequency text not null default 'monthly' check (frequency in ('weekly', 'monthly', 'quarterly', 'yearly')),
  next_due_date date not null,
  reminder_days_before integer not null default 3 check (reminder_days_before >= 0 and reminder_days_before <= 30),
  is_active boolean not null default true,
  last_paid_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.recurring_payments enable row level security;

create policy "recurring_payments_select_own" on public.recurring_payments
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "recurring_payments_insert_own" on public.recurring_payments
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "recurring_payments_update_own" on public.recurring_payments
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "recurring_payments_delete_own" on public.recurring_payments
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create index if not exists idx_recurring_payments_user_due on public.recurring_payments(user_id, next_due_date);

-- 8. Imported Bank / Statement Transactions (Staging + Deduplication)
create table if not exists public.imported_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bank_account_id uuid references public.bank_accounts(id) on delete set null,
  raw_date timestamptz not null,
  raw_description text not null,
  amount numeric(12, 2) not null check (amount > 0),
  direction text not null check (direction in ('debit', 'credit')),
  suggested_category text not null,
  payment_method text not null default 'Bank Transfer',
  external_hash text not null,
  is_duplicate boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'ignored')),
  linked_expense_id uuid references public.expenses(id) on delete set null,
  linked_income_id uuid references public.incomes(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.imported_transactions enable row level security;

create policy "imported_transactions_select_own" on public.imported_transactions
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "imported_transactions_insert_own" on public.imported_transactions
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "imported_transactions_update_own" on public.imported_transactions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "imported_transactions_delete_own" on public.imported_transactions
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create index if not exists idx_imported_tx_user_status on public.imported_transactions(user_id, status);
create index if not exists idx_imported_tx_user_hash on public.imported_transactions(user_id, external_hash);

-- 9. Notifications (Budget thresholds & recurring bill reminders)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('budget_50', 'budget_75', 'budget_90', 'budget_100', 'budget_exceeded', 'recurring_due', 'system')),
  title text not null,
  message text not null,
  dedupe_key text,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);

alter table public.notifications enable row level security;

create policy "notifications_select_own" on public.notifications
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "notifications_insert_own" on public.notifications
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "notifications_update_own" on public.notifications
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "notifications_delete_own" on public.notifications
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create index if not exists idx_notifications_user_read on public.notifications(user_id, is_read, created_at desc);

-- 10. AI Coach Conversation History
create table if not exists public.ai_coach_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

alter table public.ai_coach_messages enable row level security;

create policy "ai_coach_messages_select_own" on public.ai_coach_messages
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "ai_coach_messages_insert_own" on public.ai_coach_messages
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "ai_coach_messages_delete_own" on public.ai_coach_messages
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create index if not exists idx_ai_coach_user_created on public.ai_coach_messages(user_id, created_at asc);

-- Updated_at trigger helper
create or replace function private.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger trg_bank_accounts_updated_at before update on public.bank_accounts
  for each row execute function private.set_updated_at();
create trigger trg_expenses_updated_at before update on public.expenses
  for each row execute function private.set_updated_at();
create trigger trg_incomes_updated_at before update on public.incomes
  for each row execute function private.set_updated_at();
create trigger trg_budgets_updated_at before update on public.budgets
  for each row execute function private.set_updated_at();
create trigger trg_savings_goals_updated_at before update on public.savings_goals
  for each row execute function private.set_updated_at();
create trigger trg_recurring_payments_updated_at before update on public.recurring_payments
  for each row execute function private.set_updated_at();

-- Auto-create profile with ₹5,000 default monthly budget on user signup
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, currency, monthly_budget)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    'INR',
    5000.00
  )
  on conflict (id) do nothing;

  insert into public.budgets (user_id, month_key, category, amount)
  values (new.id, 'default', 'TOTAL', 5000.00)
  on conflict (user_id, month_key, category) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
