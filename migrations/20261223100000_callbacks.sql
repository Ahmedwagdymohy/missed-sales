-- "Tell me when it's back": a customer leaves a phone number at the counter, and the owner messages them
-- (through a wa.me link they tap) once the item is stocked. Also: brand names out of the sample café's words.
--
-- A phone number is personal data:
-- - it is written only by the app's server route (service_role), for a request recorded on that phone;
-- - it is read only by the shop's owner and managers (staff and strangers never see it);
-- - it is kept 30 days from when it was given, then deleted (by shop_callbacks on read, and by the hourly
--   demo refresh for every shop). Rows past 30 days are hidden even before they are deleted;
-- - the sample café holds invented numbers only: the server route refuses numbers for the demo shop.
--
-- A callback points at the request it was given with (ask_id), not at an item. The item is read through the
-- request, so merging, unmerging or undoing a request carries the callback along (or deletes it) with no
-- extra code. Every function is security definer with an empty search_path and checks the caller itself.

-- 1. Table ------------------------------------------------------------------------------------------------------

create table public.callbacks (
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid not null references public.shops(id) on delete cascade,
  ask_id       bigint not null unique references public.asks(id) on delete cascade,
  phone        text not null check (phone ~ '^[1-9][0-9]{7,14}$'),  -- digits with the country code, no plus
  lang         text not null default 'en' check (lang in ('en', 'ar')),
  created_at   timestamptz not null default now(),
  told_at      timestamptz,
  came_back_at timestamptz
);
create index callbacks_shop_created_idx on public.callbacks (shop_id, created_at);

alter table public.callbacks enable row level security;
revoke all on public.callbacks from public, anon, authenticated;

-- Owner and manager see their shop's numbers; anyone sees the sample café's invented ones. Never past 30 days.
create policy "callbacks_select_owner_manager_or_demo" on public.callbacks for select
  to anon, authenticated using (
    created_at > now() - interval '30 days'
    and (exists (select 1 from public.shops s where s.id = shop_id and s.is_demo)
         or public.shop_role(shop_id) in ('owner', 'manager')));
-- Owner and manager may delete one (a customer changed their mind). No insert or update policy:
-- numbers come in through the server route, and "told" goes through set_callback.
create policy "callbacks_delete_owner_manager" on public.callbacks for delete
  to authenticated using (public.shop_role(shop_id) in ('owner', 'manager'));

grant select, delete on public.callbacks to authenticated;
grant select on public.callbacks to anon;
grant all on public.callbacks to service_role;

-- 2. Functions -------------------------------------------------------------------------------------------------

-- A shop's live callbacks with the item each is for. Owners and managers only, or anyone for the sample café.
-- Deletes the shop's numbers older than 30 days first, so expiry needs no scheduled job.
create function public.shop_callbacks(p_shop uuid)
returns table (id uuid, item_id uuid, phone text, lang text, created_at timestamptz, told_at timestamptz, came_back_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_demo boolean;
begin
  select s.is_demo into v_demo from public.shops s where s.id = p_shop;
  if not found then
    raise exception using errcode = 'P0001', message = 'not_allowed';
  end if;
  if not v_demo then
    if coalesce(public.shop_role(p_shop), '') not in ('owner', 'manager') then
      raise exception using errcode = 'P0001', message = 'not_allowed';
    end if;
    delete from public.callbacks c where c.shop_id = p_shop and c.created_at <= now() - interval '30 days';
  end if;

  return query
    select c.id, a.item_id, c.phone, c.lang, c.created_at, c.told_at, c.came_back_at
      from public.callbacks c
      join public.asks a on a.id = c.ask_id
     where c.shop_id = p_shop
       and c.created_at > now() - interval '30 days'
     order by c.created_at;
end;
$$;

-- Records that the owner messaged a customer (p_told) and that the customer came back (p_came_back).
-- Each stamp is set once (a repeat tap keeps the first time) or cleared. Came back implies told.
-- Owners and managers only, never on the sample café (its ticks stay in the visitor's browser).
create function public.set_callback(p_id uuid, p_told boolean, p_came_back boolean) returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_shop uuid;
  v_demo boolean;
  v_row  public.callbacks%rowtype;
begin
  select c.shop_id, s.is_demo into v_shop, v_demo
    from public.callbacks c join public.shops s on s.id = c.shop_id
   where c.id = p_id;
  if not found or v_demo or p_told is null or p_came_back is null
     or coalesce(public.shop_role(v_shop), '') not in ('owner', 'manager') then
    raise exception using errcode = 'P0001', message = 'not_allowed';
  end if;

  update public.callbacks c
     set told_at      = case when p_told or p_came_back then coalesce(c.told_at, now()) else null end,
         came_back_at = case when p_came_back then coalesce(c.came_back_at, now()) else null end
   where c.id = p_id
  returning * into v_row;
  return jsonb_build_object('told_at', v_row.told_at, 'came_back_at', v_row.came_back_at);
end;
$$;

revoke execute on function public.shop_callbacks(uuid)                  from public, anon, authenticated;
revoke execute on function public.set_callback(uuid, boolean, boolean)  from public, anon, authenticated;
grant execute on function public.shop_callbacks(uuid)                   to anon, authenticated;
grant execute on function public.set_callback(uuid, boolean, boolean)   to authenticated;

-- 3. Expiry on the refresh the app already runs --------------------------------------------------------------

-- The same refresh as before (migration 20261214100000), plus: the sample café's callbacks move with its seeded
-- requests, and every shop's numbers older than 30 days are deleted. The app calls this at most once an hour per
-- server instance, whenever someone opens a sample page; shop_callbacks also deletes on read.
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
    update public.callbacks c
       set created_at   = c.created_at + v_delta,
           told_at      = c.told_at + v_delta,
           came_back_at = c.came_back_at + v_delta
     where c.shop_id = '00000000-0000-4000-8000-000000000001';
  end if;

  delete from public.asks a
   where a.shop_id = '00000000-0000-4000-8000-000000000001'
     and a.matched_by <> 'seed' and a.created_at < now() - interval '2 days';
  delete from public.items i
   where i.shop_id = '00000000-0000-4000-8000-000000000001'
     and i.id::text not like '00000000-0000-4000-8000-0000000000a%'
     and not exists (select 1 from public.asks a where a.item_id = i.id);

  delete from public.callbacks c where c.created_at <= now() - interval '30 days';
end;
$$;

revoke execute on function public.refresh_demo_shop() from public, anon, authenticated;
grant execute on function public.refresh_demo_shop() to service_role;

-- 4. The sample café: invented numbers ---------------------------------------------------------------------------

-- Iced Spanish latte (stocked ten days ago): three customers asked to hear; all three were told, two came back.
-- Cold brew (not stocked): two customers are waiting, so a visitor who marks it stocked sees the WhatsApp buttons.
-- The numbers are invented (+20 100 000 01xx), on the café's seeded requests.
with latte as (
  select a.id, a.created_at, row_number() over (order by a.created_at desc) as n, i.stocked_at
    from public.asks a join public.items i on i.id = a.item_id
   where a.item_id = '00000000-0000-4000-8000-0000000000aa' and a.matched_by = 'seed' and a.created_at < i.stocked_at
)
insert into public.callbacks (shop_id, ask_id, phone, lang, created_at, told_at, came_back_at)
select '00000000-0000-4000-8000-000000000001', l.id, '20100000010' || l.n, case when l.n = 2 then 'en' else 'ar' end,
       l.created_at, l.stocked_at + interval '3 hours', case when l.n < 3 then l.stocked_at + interval '2 days' end
  from latte l
 where l.n <= 3;

with brew as (
  select a.id, a.created_at, row_number() over (order by a.created_at desc) as n
    from public.asks a
   where a.item_id = '00000000-0000-4000-8000-0000000000a6' and a.matched_by = 'seed'
)
insert into public.callbacks (shop_id, ask_id, phone, lang, created_at)
select '00000000-0000-4000-8000-000000000001', b.id, '20100000011' || b.n, case when b.n = 1 then 'ar' else 'en' end, b.created_at
  from brew b
 where b.n <= 2;

-- 5. The sample café: brand names out of its words ---------------------------------------------------------------

-- "oatly" and "iphone cable" were known words (and so the words of some seeded requests). Generic words replace them.
update public.asks a
   set said = case a.said when 'oatly' then 'oat milk latte' when 'iphone cable' then 'phone cable' else a.said end
 where a.shop_id = '00000000-0000-4000-8000-000000000001' and a.said in ('oatly', 'iphone cable');

update public.items i
   set known_words = array(
         select d.w from (
           select distinct on (lower(t.w)) t.w, t.n
             from unnest(array_replace(array_replace(i.known_words, 'oatly', 'oat milk latte'), 'iphone cable', 'phone cable'))
                  with ordinality as t(w, n)
            order by lower(t.w), t.n) d
          order by d.n)
 where i.shop_id = '00000000-0000-4000-8000-000000000001'
   and i.known_words && array['oatly', 'iphone cable'];
