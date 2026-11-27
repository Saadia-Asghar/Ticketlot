-- Ticket-a-Lot: accounts, roles and gate check-ins.
-- Run once in Supabase → SQL Editor → New query → paste → Run.
--
-- Roles are per event:
--   admin     = whoever creates the event (automatic), plus anyone they promote
--   volunteer = gate team, invited by an admin; can check tickets in
--   attendee  = everyone else who signs up for the event

-- ---------- Profiles (one per signed-in user) ----------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  name       text,
  email      text,
  wallet     text unique,             -- linked Avalanche address (lower-case)
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Events ----------
create table if not exists public.events (
  id             bigserial primary key,
  title          text not null,
  details        jsonb not null default '{}'::jsonb,   -- capacity, price, resale cap...
  chain_event_id bigint,                               -- id in the TicketALot contract
  contract       text,                                 -- contract address on Fuji
  created_by     uuid not null default auth.uid() references auth.users(id),
  created_at     timestamptz not null default now()
);

-- ---------- Membership + role per event ----------
create table if not exists public.event_members (
  event_id   bigint not null references public.events(id) on delete cascade,
  user_id    uuid   not null references auth.users(id) on delete cascade,
  role       text   not null check (role in ('admin', 'volunteer', 'attendee')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- The creator of an event automatically becomes its first admin.
create or replace function public.handle_new_event() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.event_members (event_id, user_id, role) values (new.id, new.created_by, 'admin')
  on conflict (event_id, user_id) do update set role = 'admin';
  return new;
end $$;

drop trigger if exists on_event_created on public.events;
create trigger on_event_created after insert on public.events
  for each row execute function public.handle_new_event();

-- Helper used by the security rules below.
create or replace function public.role_in(e bigint) returns text
language sql stable security definer set search_path = public as $$
  select role from public.event_members where event_id = e and user_id = auth.uid()
$$;

-- ---------- Gate check-ins (one per ticket, ever) ----------
create table if not exists public.checkins (
  event_id   bigint not null references public.events(id) on delete cascade,
  token_id   bigint not null,
  checked_by uuid   not null default auth.uid() references auth.users(id),
  checked_at timestamptz not null default now(),
  primary key (event_id, token_id)           -- a second scan of the same ticket fails
);

-- ---------- Admin action: add a volunteer or admin by email ----------
create or replace function public.add_team_member(e bigint, member_email text, member_role text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if public.role_in(e) is distinct from 'admin' then raise exception 'Only event admins can manage the team'; end if;
  if member_role not in ('admin', 'volunteer') then raise exception 'Role must be admin or volunteer'; end if;
  select id into uid from public.profiles where lower(email) = lower(member_email);
  if uid is null then return 'not_found'; end if;   -- they must sign in once first
  insert into public.event_members (event_id, user_id, role) values (e, uid, member_role)
  on conflict (event_id, user_id) do update set role = excluded.role;
  return 'ok';
end $$;

-- Team list for admins (names + emails of members of one event).
create or replace function public.event_team(e bigint)
returns table (user_id uuid, name text, email text, role text)
language sql stable security definer set search_path = public as $$
  select m.user_id, p.name, p.email, m.role
  from public.event_members m join public.profiles p on p.id = m.user_id
  where m.event_id = e and m.role in ('admin', 'volunteer') and public.role_in(e) = 'admin'
  order by m.role, p.name
$$;

-- ---------- Row-level security ----------
alter table public.profiles      enable row level security;
alter table public.events        enable row level security;
alter table public.event_members enable row level security;
alter table public.checkins      enable row level security;

drop policy if exists "own profile read"   on public.profiles;
drop policy if exists "own profile update" on public.profiles;
create policy "own profile read"   on public.profiles for select using (id = auth.uid());
create policy "own profile update" on public.profiles for update using (id = auth.uid());

drop policy if exists "events public read" on public.events;
drop policy if exists "events create"      on public.events;
drop policy if exists "events admin edit"  on public.events;
create policy "events public read" on public.events for select using (true);
create policy "events create"      on public.events for insert to authenticated with check (created_by = auth.uid());
create policy "events admin edit"  on public.events for update using (public.role_in(id) = 'admin');

drop policy if exists "members read"     on public.event_members;
drop policy if exists "join as attendee" on public.event_members;
drop policy if exists "admin removes"    on public.event_members;
create policy "members read"     on public.event_members for select using (user_id = auth.uid() or public.role_in(event_id) = 'admin');
create policy "join as attendee" on public.event_members for insert to authenticated with check (user_id = auth.uid() and role = 'attendee');
create policy "admin removes"    on public.event_members for delete using (public.role_in(event_id) = 'admin');

drop policy if exists "team reads checkins" on public.checkins;
drop policy if exists "team checks in"      on public.checkins;
create policy "team reads checkins" on public.checkins for select using (public.role_in(event_id) in ('admin', 'volunteer'));
create policy "team checks in"      on public.checkins for insert to authenticated with check (public.role_in(event_id) in ('admin', 'volunteer') and checked_by = auth.uid());
