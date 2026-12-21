-- Team roles, stocked-in-the-database, and per-person attribution.
--
-- Roles: the shop's owner, plus members (manager or staff) who joined by a one-time invite link.
-- Access is never granted by email (the auth stack does not verify it): holding the invite link is the authority.
-- public.shop_role(shop) is the single source of truth every policy below uses.
--
-- Every function is security definer with an empty search_path and schema-qualified names. Tables are owned by
-- amplify_admin, which bypasses RLS, so these functions read freely; each one checks the caller itself.
-- Note: staff can technically read items.price through the items select policy. Hiding money from staff is UI-only.

-- 1. Columns on existing tables -------------------------------------------------------------------------------

alter table public.items add column stocked_at timestamptz;  -- null = not stocked

alter table public.asks add column recorded_by text references auth."user"(id) on delete set null;
create index asks_shop_recorded_idx on public.asks (shop_id, recorded_by);

-- 2. Members and invites ----------------------------------------------------------------------------------------

create table public.shop_members (
  shop_id    uuid not null references public.shops(id) on delete cascade,
  user_id    text not null references auth."user"(id) on delete cascade,
  role       text not null check (role in ('manager', 'staff')),
  name       text check (char_length(name) <= 80),
  email      text check (char_length(email) <= 254),
  created_at timestamptz not null default now(),
  primary key (shop_id, user_id)
);
create index shop_members_user_id_idx on public.shop_members (user_id);

create table public.shop_invites (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references public.shops(id) on delete cascade,
  role       text not null check (role in ('manager', 'staff')),
  token      text not null unique
               default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')
               check (token ~ '^[a-f0-9]{64}$'),
  created_by text default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by    text references auth."user"(id) on delete set null,
  used_at    timestamptz
);
create index shop_invites_shop_id_idx on public.shop_invites (shop_id);

alter table public.shop_members enable row level security;
alter table public.shop_invites enable row level security;

revoke all on public.shop_members, public.shop_invites from public, anon, authenticated;

-- 3. Functions -------------------------------------------------------------------------------------------------

-- The caller's role in a shop: 'owner', 'manager', 'staff' or null. Never anything for a demo shop.
create function public.shop_role(p_shop uuid) returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
           when s.is_demo then null
           when s.owner_id is not null and s.owner_id = auth.uid() then 'owner'
           else (select m.role from public.shop_members m
                  where m.shop_id = s.id and m.user_id = auth.uid())
         end
    from public.shops s
   where s.id = p_shop;
$$;

-- Joins the shop an invite is for. Single use: the invite row is locked, checked, then marked used.
create function public.redeem_invite(p_token text, p_name text) returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    text := auth.uid();
  v_invite public.shop_invites%rowtype;
  v_owner  text;
  v_demo   boolean;
  v_email  text;
  v_name   text;
begin
  if v_uid is null then
    raise exception using errcode = 'P0001', message = 'not_signed_in';
  end if;
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then
    raise exception using errcode = 'P0001', message = 'invite_invalid';
  end if;

  select * into v_invite from public.shop_invites i where i.token = p_token for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'invite_invalid';
  end if;

  select s.owner_id, s.is_demo into v_owner, v_demo from public.shops s where s.id = v_invite.shop_id;
  if not found or v_demo then
    raise exception using errcode = 'P0001', message = 'invite_invalid';
  end if;

  -- The owner opening their own link just goes to the shop; the invite stays usable for the person it's for.
  if v_owner = v_uid then
    return jsonb_build_object('shop_id', v_invite.shop_id, 'role', 'owner');
  end if;

  if v_invite.used_at is not null then
    raise exception using errcode = 'P0001', message = 'invite_used';
  end if;
  if v_invite.expires_at <= now() then
    raise exception using errcode = 'P0001', message = 'invite_expired';
  end if;

  select left(u.email, 254) into v_email from auth."user" u where u.id = v_uid;
  v_name := coalesce(left(nullif(btrim(p_name), ''), 80),
                     left(nullif(split_part(coalesce(v_email, ''), '@', 1), ''), 80));

  insert into public.shop_members (shop_id, user_id, role, name, email)
  values (v_invite.shop_id, v_uid, v_invite.role, v_name, v_email)
  on conflict (shop_id, user_id) do update
     set role = excluded.role, name = excluded.name, email = excluded.email;

  update public.shop_invites
     set used_by = v_uid, used_at = now()
   where id = v_invite.id;

  return jsonb_build_object('shop_id', v_invite.shop_id, 'role', v_invite.role);
end;
$$;

-- What the join page shows before anyone signs in. Tokens are 256 random bits, so this is not a useful oracle.
create function public.invite_preview(p_token text) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role    text;
  v_used    timestamptz;
  v_expires timestamptz;
  v_shop    text;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('status', 'invalid', 'shop_name', null, 'role', null);
  end if;

  select i.role, i.used_at, i.expires_at, s.name
    into v_role, v_used, v_expires, v_shop
    from public.shop_invites i
    join public.shops s on s.id = i.shop_id
   where i.token = p_token and not s.is_demo;
  if not found then
    return jsonb_build_object('status', 'invalid', 'shop_name', null, 'role', null);
  end if;

  return jsonb_build_object(
    'status', case when v_used is not null then 'used'
                   when v_expires <= now() then 'expired'
                   else 'ok' end,
    'shop_name', v_shop,
    'role', v_role);
end;
$$;

-- The signed-in caller's role in the shop with this counter code: {role, name}, or null.
-- name is the member's display name (or email); null for the owner.
create function public.counter_role(p_code text) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid   text := auth.uid();
  v_shop  uuid;
  v_owner text;
  v_demo  boolean;
  v_role  text;
  v_name  text;
begin
  if v_uid is null or p_code is null then
    return null;
  end if;

  select s.id, s.owner_id, s.is_demo into v_shop, v_owner, v_demo
    from public.shops s where s.counter_code = p_code;
  if not found or v_demo then
    return null;
  end if;

  if v_owner = v_uid then
    return jsonb_build_object('role', 'owner', 'name', null);
  end if;

  select m.role, coalesce(m.name, m.email) into v_role, v_name
    from public.shop_members m where m.shop_id = v_shop and m.user_id = v_uid;
  if not found then
    return null;
  end if;
  return jsonb_build_object('role', v_role, 'name', v_name);
end;
$$;

-- Tags a request the caller just recorded on the counter with their user id. Best-effort: false when nothing matched.
create function public.claim_ask(p_code text, p_key text) returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid  text := auth.uid();
  v_shop uuid;
  v_demo boolean;
begin
  if v_uid is null or p_code is null or p_key is null or p_key !~ '^[A-Za-z0-9_-]{8,64}$' then
    return false;
  end if;

  select s.id, s.is_demo into v_shop, v_demo from public.shops s where s.counter_code = p_code;
  if not found or v_demo or public.shop_role(v_shop) is null then
    return false;
  end if;

  update public.asks a
     set recorded_by = v_uid
   where a.shop_id = v_shop
     and a.client_key = p_key
     and a.recorded_by is null
     and a.created_at > now() - interval '8 days';
  return found;
end;
$$;

-- Marks an item stocked (now) or not stocked (null); owners and managers only, never on the demo shop.
-- Marking an already-stocked item keeps its original date, so a repeat tap doesn't restart the proof.
create function public.set_item_stocked(p_item uuid, p_on boolean) returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_shop uuid;
  v_demo boolean;
  v_at   timestamptz;
begin
  select i.shop_id, s.is_demo into v_shop, v_demo
    from public.items i join public.shops s on s.id = i.shop_id
   where i.id = p_item;
  if not found or v_demo or p_on is null
     or coalesce(public.shop_role(v_shop), '') not in ('owner', 'manager') then
    raise exception using errcode = 'P0001', message = 'not_allowed';
  end if;

  update public.items i
     set stocked_at = case when p_on then coalesce(i.stocked_at, now()) else null end
   where i.id = p_item
  returning i.stocked_at into v_at;
  return v_at;
end;
$$;

revoke execute on function public.shop_role(uuid)              from public, anon, authenticated;
revoke execute on function public.redeem_invite(text, text)     from public, anon, authenticated;
revoke execute on function public.invite_preview(text)          from public, anon, authenticated;
revoke execute on function public.counter_role(text)            from public, anon, authenticated;
revoke execute on function public.claim_ask(text, text)         from public, anon, authenticated;
revoke execute on function public.set_item_stocked(uuid, boolean) from public, anon, authenticated;

grant execute on function public.shop_role(uuid)               to anon, authenticated, service_role;
grant execute on function public.redeem_invite(text, text)      to authenticated;
grant execute on function public.invite_preview(text)           to anon, authenticated;
grant execute on function public.counter_role(text)             to authenticated;
grant execute on function public.claim_ask(text, text)          to authenticated;
grant execute on function public.set_item_stocked(uuid, boolean) to authenticated;

-- 4. Policies --------------------------------------------------------------------------------------------------

-- shops: visible to the demo, the owner and members. Insert, update and delete stay owner-only (unchanged).
drop policy "shops_select_own_or_demo" on public.shops;
-- owner_id is checked directly as well: shop_role() runs on the statement's snapshot, so it can't see
-- a shop being inserted, and `insert … returning` (sign-up creates the shop that way) would be refused.
create policy "shops_select_member_or_demo" on public.shops for select
  to anon, authenticated using (is_demo or owner_id = (select auth.uid()) or public.shop_role(id) is not null);

-- items: visible with the shop; owner or manager edit; owner deletes (items_delete_own is unchanged).
drop policy "items_select_visible_shop" on public.items;
create policy "items_select_member_or_demo" on public.items for select
  to anon, authenticated using (
    exists (select 1 from public.shops s where s.id = shop_id and s.is_demo)
    or public.shop_role(shop_id) is not null);

drop policy "items_update_own" on public.items;
create policy "items_update_owner_manager" on public.items for update
  to authenticated
  using (public.shop_role(shop_id) in ('owner', 'manager'))
  with check (public.shop_role(shop_id) in ('owner', 'manager'));

-- Only these columns change from the browser; stocked_at goes through set_item_stocked, known_words through the server.
revoke update on public.items from authenticated;
grant update (name_en, name_ar, price, price_source) on public.items to authenticated;

-- asks: the demo's to anyone; all of a shop's to owner and manager; staff see only the ones they recorded.
drop policy "asks_select_visible_shop" on public.asks;
create policy "asks_select_by_role" on public.asks for select
  to anon, authenticated using (
    exists (select 1 from public.shops s where s.id = shop_id and s.is_demo)
    or public.shop_role(shop_id) in ('owner', 'manager')
    or (public.shop_role(shop_id) = 'staff' and recorded_by = (select auth.uid())));

drop policy "asks_delete_own" on public.asks;
create policy "asks_delete_owner_manager" on public.asks for delete
  to authenticated using (public.shop_role(shop_id) in ('owner', 'manager'));

-- shop_members: rows come only from redeem_invite (no insert or update policy).
create policy "shop_members_select" on public.shop_members for select
  to authenticated using (
    public.shop_role(shop_id) in ('owner', 'manager') or user_id = (select auth.uid()));
create policy "shop_members_delete" on public.shop_members for delete
  to authenticated using (
    public.shop_role(shop_id) = 'owner' or user_id = (select auth.uid()));

-- shop_invites: the owner only.
create policy "shop_invites_select_owner" on public.shop_invites for select
  to authenticated using (public.shop_role(shop_id) = 'owner');
create policy "shop_invites_insert_owner" on public.shop_invites for insert
  to authenticated with check (
    public.shop_role(shop_id) = 'owner'
    and role in ('manager', 'staff')
    and used_by is null
    and created_by = (select auth.uid()));
create policy "shop_invites_delete_owner" on public.shop_invites for delete
  to authenticated using (public.shop_role(shop_id) = 'owner');

grant select, delete on public.shop_members to authenticated;
grant select, delete on public.shop_invites to authenticated;
grant insert (shop_id, role) on public.shop_invites to authenticated;
grant all on public.shop_members, public.shop_invites to service_role;

-- 5. Demo shop: keep the stocked date moving with the seed requests ---------------------------------------------

-- Keeps the sample café's dates current: moves the seeded requests (and the demo items' stocked dates, by the same
-- amount) forward so the newest seed request is an hour old, and clears visitors' requests older than two days.
-- Called by the app's server code only.
create or replace function public.refresh_demo_shop() returns void
language plpgsql
set search_path = ''
as $$
declare
  v_delta interval;
begin
  select (date_trunc('hour', now()) - interval '1 hour') - max(a.created_at)
    into v_delta
    from public.asks a
   where a.shop_id = '00000000-0000-4000-8000-000000000001' and a.matched_by = 'seed';

  if v_delta is not null and v_delta <> interval '0' then
    update public.asks a
       set created_at = a.created_at + v_delta
     where a.shop_id = '00000000-0000-4000-8000-000000000001' and a.matched_by = 'seed';
    update public.items i
       set stocked_at = i.stocked_at + v_delta
     where i.shop_id = '00000000-0000-4000-8000-000000000001' and i.stocked_at is not null;
  end if;

  delete from public.asks a
   where a.shop_id = '00000000-0000-4000-8000-000000000001'
     and a.matched_by <> 'seed' and a.created_at < now() - interval '2 days';
  delete from public.items i
   where i.shop_id = '00000000-0000-4000-8000-000000000001'
     and i.id::text not like '00000000-0000-4000-8000-0000000000a%'
     and not exists (select 1 from public.asks a where a.item_id = i.id);
end;
$$;

revoke execute on function public.refresh_demo_shop() from public, anon, authenticated;
grant execute on function public.refresh_demo_shop() to service_role;

-- Bring the existing seed up to date first, so the new rows share the refresh's anchor.
select public.refresh_demo_shop();

-- The demo's proof: an item the café stocked ten days ago. 13 requests in the ~20 days before, 1 since.
insert into public.items (id, shop_id, name_en, name_ar, price, price_source, known_words, stocked_at)
values ('00000000-0000-4000-8000-0000000000aa', '00000000-0000-4000-8000-000000000001',
        'Iced Spanish latte', 'سبانش لاتيه مثلج', 135, 'owner',
        array['spanish latte', 'سبانش لاتيه', 'iced spanish'],
        date_trunc('hour', now()) - interval '1 hour' - interval '10 days');

with latte as (
  select i.stocked_at, i.known_words from public.items i where i.id = '00000000-0000-4000-8000-0000000000aa'
),
offsets (n, at_offset) as (
  select n::int, -make_interval(hours => h)
    from unnest(array[20, 41, 66, 90, 115, 140, 170, 205, 250, 300, 350, 410, 470]) with ordinality as t(h, n)
  union all
  select 14, interval '4 days'
)
insert into public.asks (shop_id, item_id, said, via, matched_by, created_at)
select
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-0000000000aa',
  l.known_words[1 + (o.n % array_length(l.known_words, 1))],
  case when o.n % 4 = 0 then 'voice' when o.n % 5 = 0 then 'repeat' else 'typed' end,
  'seed',
  l.stocked_at + o.at_offset
from offsets o cross join latte l;

-- client_key is the secret that lets a phone undo its own request (DELETE /api/asks) and tag it to a
-- team member (claim_ask). Browsers never need it, so anon and authenticated read every column but it.
revoke select on public.asks from anon, authenticated;
grant select (id, shop_id, item_id, said, via, matched_by, visitor, created_at, recorded_by)
  on public.asks to anon, authenticated;

-- Drops an item nothing uses, in one statement, so a request matched to it meanwhile can't be lost to
-- the cascade. Keeps anything the owner has priced or stocked. Server code only.
create function public.drop_unused_item(p_item uuid) returns boolean
language sql
security definer
set search_path = ''
as $$
  with removed as (
    delete from public.items i
     where i.id = p_item
       and i.stocked_at is null
       and i.price_source <> 'owner'
       and not exists (select 1 from public.asks a where a.item_id = i.id)
    returning 1)
  select exists (select 1 from removed);
$$;
revoke execute on function public.drop_unused_item(uuid) from public, anon, authenticated;
grant execute on function public.drop_unused_item(uuid) to service_role;
