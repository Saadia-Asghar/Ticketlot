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

-- =====================================================================
-- v2: one-stop organizer features (safe to re-run)
-- =====================================================================

-- Event card + lifecycle fields
alter table public.events add column if not exists kind          text not null default 'Event tickets';
alter table public.events add column if not exists tagline       text;
alter table public.events add column if not exists starts_at     text;          -- free text, e.g. "Sat 28 Nov, 6:00 PM"
alter table public.events add column if not exists venue         text;
alter table public.events add column if not exists color         text default '#e84142';
alter table public.events add column if not exists cover_url     text;          -- public URL in the event-covers bucket
alter table public.events add column if not exists capacity      int  not null default 20;
alter table public.events add column if not exists price_avax    numeric not null default 0;
alter table public.events add column if not exists resale_pct    int  not null default 110;
alter table public.events add column if not exists status        text not null default 'open'
  check (status in ('draft', 'open', 'drawn', 'cancelled', 'finished'));
alter table public.events add column if not exists published     boolean not null default true;

-- Entries: who signed up for which draw, and what happened to them
create table if not exists public.entries (
  id         bigserial primary key,
  event_id   bigint not null references public.events(id) on delete cascade,
  user_id    uuid references auth.users(id) on delete set null,
  name       text not null,
  email      text not null,
  wallet     text,
  risk       int  not null default 0,
  reasons    text[] not null default '{}',
  flagged    boolean not null default false,
  result     text not null default 'pending' check (result in ('pending', 'won', 'waitlist', 'refunded', 'flagged')),
  ticket_id  bigint,
  created_at timestamptz not null default now(),
  unique (event_id, email)                       -- one entry per email per event
);
alter table public.entries enable row level security;

drop policy if exists "enter a draw"          on public.entries;
drop policy if exists "see own entry"         on public.entries;
drop policy if exists "admins manage entries" on public.entries;
create policy "enter a draw"          on public.entries for insert to authenticated with check (user_id = auth.uid());
create policy "see own entry"         on public.entries for select using (user_id = auth.uid() or public.role_in(event_id) in ('admin', 'volunteer'));
create policy "admins manage entries" on public.entries for update using (public.role_in(event_id) = 'admin');

-- Public, aggregate-only stats so the Events page can show "N entered" without exposing anyone
create or replace function public.event_stats(e bigint)
returns table (entered bigint, flagged bigint, won bigint, checked_in bigint)
language sql stable security definer set search_path = public as $$
  select (select count(*) from public.entries where event_id = e),
         (select count(*) from public.entries where event_id = e and flagged),
         (select count(*) from public.entries where event_id = e and result = 'won'),
         (select count(*) from public.checkins where event_id = e)
$$;

-- Hide unpublished/draft events from the public
drop policy if exists "events public read" on public.events;
create policy "events public read" on public.events for select using (published or public.role_in(id) = 'admin');

-- Cover images: public bucket, only signed-in users can upload into their own folder
insert into storage.buckets (id, name, public) values ('event-covers', 'event-covers', true)
on conflict (id) do nothing;
drop policy if exists "covers public read"  on storage.objects;
drop policy if exists "covers owner upload" on storage.objects;
drop policy if exists "covers owner update" on storage.objects;
create policy "covers public read"  on storage.objects for select using (bucket_id = 'event-covers');
create policy "covers owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'event-covers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "covers owner update" on storage.objects for update to authenticated
  using (bucket_id = 'event-covers' and (storage.foldername(name))[1] = auth.uid()::text);

-- =====================================================================
-- v3: organizer pages + contract v2 settings (safe to re-run)
-- =====================================================================
create table if not exists public.organizers (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  name       text not null,
  bio        text,
  logo_url   text,
  updated_at timestamptz not null default now()
);
alter table public.organizers enable row level security;
drop policy if exists "organizers public read" on public.organizers;
drop policy if exists "organizers own insert"  on public.organizers;
drop policy if exists "organizers own update"  on public.organizers;
create policy "organizers public read" on public.organizers for select using (true);
create policy "organizers own insert"  on public.organizers for insert to authenticated with check (user_id = auth.uid());
create policy "organizers own update"  on public.organizers for update using (user_id = auth.uid());

alter table public.events add column if not exists sale_mode     text not null default 'draw' check (sale_mode in ('draw','direct','rsvp'));
alter table public.events add column if not exists refund_bps    int  not null default 10000;
alter table public.events add column if not exists gifts_allowed boolean not null default true;

-- =====================================================================
-- v4: gate team requests, reviewed per event by the organizer (safe to re-run)
-- =====================================================================
create table if not exists public.team_requests (
  event_id   bigint not null references public.events(id) on delete cascade,
  user_id    uuid   not null references auth.users(id) on delete cascade,
  name       text,
  email      text,
  status     text not null default 'pending' check (status in ('pending','approved','rejected','removed')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  primary key (event_id, user_id)
);
alter table public.team_requests enable row level security;
drop policy if exists "ask to join gate team" on public.team_requests;
drop policy if exists "see own or as admin"   on public.team_requests;
drop policy if exists "withdraw own request"  on public.team_requests;
create policy "ask to join gate team" on public.team_requests for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
create policy "see own or as admin"   on public.team_requests for select using (user_id = auth.uid() or public.role_in(event_id) = 'admin');
create policy "withdraw own request"  on public.team_requests for delete using (user_id = auth.uid());

-- Organizer decision: approve (joins the gate team), reject, or remove an existing member.
create or replace function public.review_team_request(e bigint, uid uuid, decision text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if public.role_in(e) is distinct from 'admin' then raise exception 'Only this event''s admins can manage its gate team'; end if;
  if decision not in ('approved','rejected','removed') then raise exception 'Unknown decision'; end if;
  insert into public.team_requests (event_id, user_id, status, reviewed_at) values (e, uid, decision, now())
    on conflict (event_id, user_id) do update set status = excluded.status, reviewed_at = now();
  if decision = 'approved' then
    insert into public.event_members (event_id, user_id, role) values (e, uid, 'volunteer')
      on conflict (event_id, user_id) do update set role = 'volunteer';
  else
    delete from public.event_members where event_id = e and user_id = uid and role = 'volunteer';
  end if;
  return decision;
end $$;

-- =====================================================================
-- v5: security audit fixes (safe to re-run)
-- =====================================================================
-- An event's owner can never be changed by an update
create or replace function public.lock_event_owner() returns trigger language plpgsql as $$
begin
  if new.created_by is distinct from old.created_by then raise exception 'The event owner cannot be changed'; end if;
  return new;
end $$;
drop trigger if exists lock_event_owner on public.events;
create trigger lock_event_owner before update on public.events for each row execute function public.lock_event_owner();
-- Updates must also leave the row owned by the same user
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "organizers own update" on public.organizers;
create policy "organizers own update" on public.organizers for update using (user_id = auth.uid()) with check (user_id = auth.uid());
