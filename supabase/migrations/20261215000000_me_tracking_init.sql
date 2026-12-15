-- Me-tracking: per-user data, local-first app synced by id.
-- Every table is scoped to auth.uid() through RLS; anonymous users are ordinary auth users.

create table if not exists public.me_profiles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  started_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.me_logs (
  user_id      uuid not null references auth.users (id) on delete cascade,
  id           text not null,
  ts           timestamptz not null,
  text         text not null,
  emotion      text not null check (emotion in ('calm','proud','excited','meh','anxious','irritated','tired','down')),
  should_do    boolean not null default false,
  plan_item_id text,
  outcome      text check (outcome in ('done','tensec','pass')),
  updated_at   timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists me_logs_user_ts on public.me_logs (user_id, ts);

create table if not exists public.me_plans (
  user_id    uuid not null references auth.users (id) on delete cascade,
  week       integer not null check (week >= 0),
  items      jsonb not null default '[]'::jsonb,
  cap_lock   boolean not null default false,
  unlocked   boolean not null default false,
  source     text not null check (source in ('clone','downscale','custom')),
  created_at timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, week)
);

create table if not exists public.me_rewards (
  user_id    uuid not null references auth.users (id) on delete cascade,
  id         text not null,
  title      text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.me_reward_claims (
  user_id      uuid not null references auth.users (id) on delete cascade,
  id           text not null,
  week         integer not null,
  reward_title text not null,
  memo         text not null default '',
  ts           timestamptz not null,
  updated_at   timestamptz not null default now(),
  primary key (user_id, id)
);

-- updated_at bookkeeping
create or replace function public.me_touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['me_profiles','me_logs','me_plans','me_rewards','me_reward_claims'] loop
    execute format('drop trigger if exists touch_updated_at on public.%I', t);
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.me_touch_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    -- Data API access: new projects no longer grant table privileges by
    -- default, so grant them explicitly. RLS above still scopes every
    -- row to its owner; anon (signed-out) gets nothing.
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
