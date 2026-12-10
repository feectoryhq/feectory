-- Stripe customers and subscriptions, one of each per user, written with the
-- service-role key by the checkout route and the Stripe webhook
-- (POST /api/billing/webhook). Users can read their own subscription so the
-- app can check their plan; nobody can write through the API.
--
-- Only used when billing is turned on (STRIPE_SECRET_KEY set). Without it the
-- tables stay empty and access works through PILOT_EMAILS and ADMIN_EMAILS.

-- The Stripe customer made for a user before their first checkout, so every
-- checkout (even two at once) uses the same customer and Stripe can be asked
-- whether that customer already has a subscription.
create table public.billing_customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique check (stripe_customer_id like 'cus_%'),
  created_at timestamptz not null default now()
);

create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique check (stripe_customer_id like 'cus_%'),
  stripe_subscription_id text not null unique check (stripe_subscription_id like 'sub_%'),
  -- Stripe's subscription status, as sent. trialing, active and past_due
  -- unlock the workspace (see libs/billing/access.ts); anything else,
  -- including statuses Stripe may add later, doesn't.
  status text not null check (char_length(status) between 1 and 40),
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

alter table public.billing_customers enable row level security;
alter table public.subscriptions enable row level security;
alter table public.stripe_webhook_events enable row level security;

revoke all on public.billing_customers, public.subscriptions, public.stripe_webhook_events from anon, authenticated;

grant select on public.subscriptions to authenticated;

create policy "Users read their own subscription"
on public.subscriptions for select to authenticated
using (auth.uid() = user_id);

-- billing_customers and stripe_webhook_events have no policies: only the
-- service role reads or writes them.
