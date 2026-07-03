-- ============================================================================
-- Financial Tracker — database schema (v2: projects, payments, auth)
-- Run in Supabase SQL Editor, then run seed.sql. Safe to re-run (idempotent).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Tables
-- ----------------------------------------------------------------------------
create table if not exists projects (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  color       text,
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now()
);
alter table categories add column if not exists project_id uuid references projects(id) on delete cascade;
create index if not exists categories_project_idx on categories(project_id);

create table if not exists vendors (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references categories(id) on delete cascade,
  name         text not null,
  notes        text,
  sort_order   int  not null default 0,
  created_at   timestamptz not null default now()
);

create table if not exists line_items (
  id                  uuid primary key default gen_random_uuid(),
  vendor_id           uuid not null references vendors(id) on delete cascade,
  seq                 int,
  target_date         text,
  target_date_parsed  date,
  milestone           text,
  trigger_dep         text,
  qty_pct             text,
  base_fx             text,
  gst_tax             text,
  amount_inr          numeric not null default 0,   -- principal / total owed
  include_in_total    boolean not null default true,
  status              text not null default 'Upcoming',  -- Upcoming | Milestone | Commitment
  notes               text,
  sort_order          int,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- Individual payments made against a line item; outstanding = amount_inr - sum(payments).
create table if not exists payments (
  id            uuid primary key default gen_random_uuid(),
  line_item_id  uuid not null references line_items(id) on delete cascade,
  amount        numeric not null default 0,
  paid_on       date,
  note          text,
  created_at    timestamptz not null default now()
);
create index if not exists payments_line_item_idx on payments(line_item_id);

create table if not exists edit_logs (
  id            uuid primary key default gen_random_uuid(),
  line_item_id  uuid,
  label         text,
  action        text not null,
  changes       jsonb not null default '{}'::jsonb,
  changed_at    timestamptz not null default now()
);
create index if not exists edit_logs_line_item_idx on edit_logs(line_item_id);
create index if not exists edit_logs_changed_at_idx on edit_logs(changed_at desc);

create table if not exists reports (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  description   text,
  storage_path  text,
  url           text,
  created_at    timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Audit-log triggers on line_items
-- ----------------------------------------------------------------------------
create or replace function set_updated_at() returns trigger as $$
begin new.updated_at := now(); return new; end;
$$ language plpgsql;

drop trigger if exists trg_line_items_updated_at on line_items;
create trigger trg_line_items_updated_at before update on line_items
  for each row execute function set_updated_at();

create or replace function log_line_item_changes() returns trigger as $$
declare changes jsonb := '{}'::jsonb; k text; oldj jsonb; newj jsonb;
begin
  if (tg_op = 'INSERT') then
    insert into edit_logs(line_item_id, label, action, changes) values (new.id, new.milestone, 'create', to_jsonb(new));
    return new;
  elsif (tg_op = 'DELETE') then
    insert into edit_logs(line_item_id, label, action, changes) values (old.id, old.milestone, 'delete', to_jsonb(old));
    return old;
  elsif (tg_op = 'UPDATE') then
    oldj := to_jsonb(old); newj := to_jsonb(new);
    for k in select jsonb_object_keys(newj) loop
      if k not in ('updated_at','created_at') and (oldj->k) is distinct from (newj->k) then
        changes := changes || jsonb_build_object(k, jsonb_build_object('old', oldj->k, 'new', newj->k));
      end if;
    end loop;
    if changes <> '{}'::jsonb then
      insert into edit_logs(line_item_id, label, action, changes) values (new.id, new.milestone, 'update', changes);
    end if;
    return new;
  end if;
  return null;
end;
$$ language plpgsql;

drop trigger if exists trg_line_items_audit on line_items;
create trigger trg_line_items_audit after insert or update or delete on line_items
  for each row execute function log_line_item_changes();

-- ----------------------------------------------------------------------------
-- Auth: single-admin sign-up + auto-confirm
--   * The FIRST account created becomes the admin.
--   * Any further sign-up attempt is rejected (no more users).
--   * New user is auto-confirmed so login works without email verification.
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_auth_user() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if (select count(*) from auth.users) >= 1 then
    raise exception 'Sign-ups are disabled: an admin account already exists.';
  end if;
  new.email_confirmed_at := coalesce(new.email_confirmed_at, now());
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created before insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Callable by anon so the login/setup screens know whether an admin exists yet.
create or replace function public.is_setup_complete() returns boolean
language sql security definer set search_path = public, auth as $$
  select count(*) > 0 from auth.users;
$$;
grant execute on function public.is_setup_complete() to anon, authenticated;

-- ----------------------------------------------------------------------------
-- Row Level Security — all app data requires an authenticated user.
-- ----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['projects','categories','vendors','line_items','payments','edit_logs','reports'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists %I on %I', t || '_all', t);
    execute format('create policy %I on %I for all to authenticated using (true) with check (true)', t || '_all', t);
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- Storage bucket for HTML reports.
--   Public READ (so the in-app iframe can load files); writes require auth.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('reports','reports',true)
on conflict (id) do update set public = true;

drop policy if exists "reports read"   on storage.objects;
drop policy if exists "reports write"  on storage.objects;
drop policy if exists "reports update" on storage.objects;
drop policy if exists "reports delete" on storage.objects;

create policy "reports read"   on storage.objects for select to anon, authenticated using (bucket_id = 'reports');
create policy "reports write"  on storage.objects for insert to authenticated with check (bucket_id = 'reports');
create policy "reports update" on storage.objects for update to authenticated using (bucket_id = 'reports');
create policy "reports delete" on storage.objects for delete to authenticated using (bucket_id = 'reports');
