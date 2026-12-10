-- Stripe subscriptions, one row per user, written by the Stripe webhook
-- (POST /api/billing/webhook) with the service-role key. Users can read their
-- own row so the app can check their plan; nobody can write through the API.
--
-- Only used when billing is turned on (STRIPE_SECRET_KEY set). Without it the
-- tables stay empty and access works through PILOT_EMAILS and ADMIN_EMAILS.

create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique check (stripe_customer_id like 'cus_%'),
  stripe_subscription_id text not null unique check (stripe_subscription_id like 'sub_%'),
  -- Stripe's subscription status. trialing, active and past_due unlock the
  -- workspace (see libs/billing/access.ts).
  status text not null check (status in (
    'trialing', 'active', 'past_due', 'unpaid', 'canceled',
    'incomplete', 'incomplete_expired', 'paused'
  )),
  price_id text check (char_length(price_id) <= 255),
  plan_interval text check (plan_interval in ('month', 'year')),
  trial_start timestamptz,
  trial_end timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  cancel_at timestamptz,
  canceled_at timestamptz,
  ended_at timestamptz,
  livemode boolean not null default false,
  -- When the user asked for immediate access and acknowledged losing the EU
  -- right of withdrawal at checkout.
  withdrawal_consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger subscriptions_touch
before update on public.subscriptions
for each row execute function public.touch_updated_at();

-- Stripe event ids already applied, so retried deliveries are skipped.
create table public.stripe_webhook_events (
  id text primary key check (char_length(id) between 1 and 255),
  type text not null check (char_length(type) <= 255),
  processed_at timestamptz not null default now()
);

-- Access ----------------------------------------------------------------------

alter table public.subscriptions enable row level security;
alter table public.stripe_webhook_events enable row level security;

revoke all on public.subscriptions, public.stripe_webhook_events from anon, authenticated;

grant select on public.subscriptions to authenticated;

create policy "Users read their own subscription"
on public.subscriptions for select to authenticated
using (auth.uid() = user_id);

-- stripe_webhook_events has no policies: only the service role reads or writes it.
