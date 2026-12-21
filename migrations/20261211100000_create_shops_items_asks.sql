-- Shops, the items customers ask for, and each ask.
-- Owners read and write only their own shops. Anyone may read the demo shop.
-- Counter writes come through the app's server route as service_role, so anon gets no insert grant.

create table public.shops (
  id           uuid primary key default gen_random_uuid(),
  owner_id     text default auth.uid() references auth."user"(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 80),
  kind         text not null default 'cafe' check (kind in ('cafe', 'pharmacy', 'grocery', 'bakery', 'other')),
  area         text check (char_length(area) <= 80),
  currency     text not null default 'EGP' check (currency ~ '^[A-Z]{3}$'),
  counter_code text not null unique default substr(md5(gen_random_uuid()::text), 1, 12),
  is_demo      boolean not null default false,
  created_at   timestamptz not null default now()
);
create index shops_owner_id_idx on public.shops (owner_id);

create table public.items (
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid not null references public.shops(id) on delete cascade,
  name_en      text not null check (char_length(name_en) between 1 and 80),
  name_ar      text check (char_length(name_ar) <= 80),
  price        numeric(10, 2) check (price is null or price >= 0),
  price_source text not null default 'none' check (price_source in ('owner', 'estimate', 'none')),
  known_words  text[] not null default '{}',
  created_at   timestamptz not null default now()
);
create index items_shop_id_idx on public.items (shop_id);
create index items_known_words_idx on public.items using gin (known_words);

create table public.asks (
  id          bigint generated always as identity primary key,
  shop_id     uuid not null references public.shops(id) on delete cascade,
  item_id     uuid not null references public.items(id) on delete cascade,
  said        text not null check (char_length(said) between 1 and 120),
  via         text not null default 'typed' check (via in ('typed', 'voice', 'repeat')),
  matched_by  text not null default 'new' check (matched_by in ('known', 'ai', 'fuzzy', 'new', 'seed')),
  visitor     text check (char_length(visitor) <= 40),
  created_at  timestamptz not null default now()
);
create index asks_shop_created_idx on public.asks (shop_id, created_at desc);
create index asks_item_id_idx on public.asks (item_id);

alter table public.shops enable row level security;
alter table public.items enable row level security;
alter table public.asks  enable row level security;

-- shops
create policy "shops_select_own_or_demo" on public.shops for select
  to anon, authenticated using (is_demo or (select auth.uid()) = owner_id);
create policy "shops_insert_own" on public.shops for insert
  to authenticated with check ((select auth.uid()) = owner_id and not is_demo);
create policy "shops_update_own" on public.shops for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id and not is_demo);
create policy "shops_delete_own" on public.shops for delete
  to authenticated using ((select auth.uid()) = owner_id);

-- items: visible with their shop; only the owner changes them
create policy "items_select_visible_shop" on public.items for select
  to anon, authenticated using (
    exists (select 1 from public.shops s where s.id = shop_id
            and (s.is_demo or s.owner_id = (select auth.uid()))));
create policy "items_update_own" on public.items for update
  to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = (select auth.uid())));
create policy "items_delete_own" on public.items for delete
  to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = (select auth.uid())));

-- asks: visible with their shop; the owner may delete a wrong one
create policy "asks_select_visible_shop" on public.asks for select
  to anon, authenticated using (
    exists (select 1 from public.shops s where s.id = shop_id
            and (s.is_demo or s.owner_id = (select auth.uid()))));
create policy "asks_delete_own" on public.asks for delete
  to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = (select auth.uid())));

grant select on public.shops, public.items, public.asks to anon;
grant select, insert, update, delete on public.shops to authenticated;
grant select, update, delete on public.items to authenticated;
grant select, delete on public.asks to authenticated;
grant all on public.shops, public.items, public.asks to service_role;
grant usage, select on sequence public.asks_id_seq to service_role;
