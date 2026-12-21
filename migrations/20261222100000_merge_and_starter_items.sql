-- Merge two items ("these are the same"), undo a merge, and start a new shop with common requests.
-- Functions only; no table changes. Every function is security definer with an empty search_path, checks the
-- caller's role itself through public.shop_role(), and refuses the demo shop (its merges run in the browser).

-- 1. Merge -----------------------------------------------------------------------------------------------------

-- Moves every request from p_source to p_target, adds the source's names and words to the target's known words,
-- keeps the target's price (or the source's when the owner priced only the source, or the target has none), keeps
-- the earlier stocked date, then deletes the source. One transaction. Owners and managers only.
-- Returns what an undo needs: the source row, the target's fields before the merge, and the moved request ids.
create function public.merge_items(p_source uuid, p_target uuid) returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_source public.items%rowtype;
  v_target public.items%rowtype;
  v_demo   boolean;
  v_moved  bigint[];
  v_words  text[];
begin
  if p_source is null or p_target is null or p_source = p_target then
    raise exception using errcode = 'P0001', message = 'not_allowed';
  end if;

  -- Lock both rows in a fixed order, so two merges of the same pair can't deadlock.
  perform 1 from public.items i where i.id in (p_source, p_target) order by i.id for update;
  select * into v_source from public.items i where i.id = p_source;
  if not found then raise exception using errcode = 'P0001', message = 'not_allowed'; end if;
  select * into v_target from public.items i where i.id = p_target;
  if not found then raise exception using errcode = 'P0001', message = 'not_allowed'; end if;

  select s.is_demo into v_demo from public.shops s where s.id = v_target.shop_id;
  if v_source.shop_id <> v_target.shop_id or v_demo
     or coalesce(public.shop_role(v_target.shop_id), '') not in ('owner', 'manager') then
    raise exception using errcode = 'P0001', message = 'not_allowed';
  end if;

  with moved as (
    update public.asks a set item_id = p_target where a.item_id = p_source returning a.id
  )
  select coalesce(array_agg(id), '{}') into v_moved from moved;

  -- The target's words first, then the source's names and words, without repeats (case-insensitive), at most 80.
  select coalesce(array_agg(d.w order by d.n), '{}') into v_words
    from (
      select distinct on (lower(t.w)) t.w, t.n
        from unnest(v_target.known_words || array[v_source.name_en, v_source.name_ar] || v_source.known_words)
             with ordinality as t(w, n)
       where t.w is not null and btrim(t.w) <> ''
       order by lower(t.w), t.n
    ) d;

  update public.items i
     set known_words  = v_words[1:80],
         name_ar      = coalesce(v_target.name_ar, v_source.name_ar),
         price        = case when v_target.price_source = 'owner' or (v_target.price is not null and v_source.price_source <> 'owner')
                             then v_target.price else v_source.price end,
         price_source = case when v_target.price_source = 'owner' or (v_target.price is not null and v_source.price_source <> 'owner')
                             then v_target.price_source else v_source.price_source end,
         stocked_at   = case when v_target.stocked_at is null then v_source.stocked_at
                             when v_source.stocked_at is null then v_target.stocked_at
                             else least(v_target.stocked_at, v_source.stocked_at) end
   where i.id = p_target;

  delete from public.items i where i.id = p_source;

  return jsonb_build_object(
    'source', jsonb_build_object(
      'id', v_source.id, 'name_en', v_source.name_en, 'name_ar', v_source.name_ar, 'price', v_source.price,
      'price_source', v_source.price_source, 'known_words', to_jsonb(v_source.known_words),
      'stocked_at', v_source.stocked_at, 'created_at', v_source.created_at),
    'target_before', jsonb_build_object(
      'id', v_target.id, 'name_ar', v_target.name_ar, 'price', v_target.price, 'price_source', v_target.price_source,
      'known_words', to_jsonb(v_target.known_words), 'stocked_at', v_target.stocked_at),
    'asks', to_jsonb(v_moved));
end;
$$;

-- Undoes a merge from what merge_items returned: recreates the source item with its old id, restores the target's
-- fields, and moves the listed requests back. Requests recorded since the merge stay on the target.
-- The snapshot comes from the browser, so it is checked: the target must be in a shop the caller owns or manages,
-- the source id must be free, and only requests now on the target move. Owners and managers can already edit
-- these items, so a hand-made snapshot gives them nothing they couldn't do otherwise.
create function public.unmerge_items(p_snapshot jsonb) returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_source jsonb := p_snapshot -> 'source';
  v_before jsonb := p_snapshot -> 'target_before';
  v_target public.items%rowtype;
  v_demo   boolean;
  v_ids    bigint[];
begin
  if jsonb_typeof(v_source) is distinct from 'object' or jsonb_typeof(v_before) is distinct from 'object'
     or jsonb_typeof(p_snapshot -> 'asks') is distinct from 'array'
     or jsonb_array_length(p_snapshot -> 'asks') > 20000
     or jsonb_typeof(v_source -> 'known_words') is distinct from 'array'
     or jsonb_typeof(v_before -> 'known_words') is distinct from 'array'
     or jsonb_array_length(v_source -> 'known_words') > 80
     or jsonb_array_length(v_before -> 'known_words') > 80 then
    raise exception using errcode = 'P0001', message = 'bad_snapshot';
  end if;

  select * into v_target from public.items i where i.id = (v_before ->> 'id')::uuid for update;
  if not found then raise exception using errcode = 'P0001', message = 'not_allowed'; end if;
  select s.is_demo into v_demo from public.shops s where s.id = v_target.shop_id;
  if v_demo or coalesce(public.shop_role(v_target.shop_id), '') not in ('owner', 'manager') then
    raise exception using errcode = 'P0001', message = 'not_allowed';
  end if;
  if exists (select 1 from public.items i where i.id = (v_source ->> 'id')::uuid) then
    raise exception using errcode = 'P0001', message = 'already_undone';
  end if;

  -- Column checks (name length, price range, price_source) still apply to the recreated row.
  insert into public.items (id, shop_id, name_en, name_ar, price, price_source, known_words, stocked_at, created_at)
  values ((v_source ->> 'id')::uuid, v_target.shop_id, v_source ->> 'name_en', v_source ->> 'name_ar',
          (v_source ->> 'price')::numeric, v_source ->> 'price_source',
          array(select left(jsonb_array_elements_text(v_source -> 'known_words'), 120)),
          (v_source ->> 'stocked_at')::timestamptz, coalesce((v_source ->> 'created_at')::timestamptz, now()));

  update public.items i
     set name_ar      = v_before ->> 'name_ar',
         price        = (v_before ->> 'price')::numeric,
         price_source = v_before ->> 'price_source',
         known_words  = array(select left(jsonb_array_elements_text(v_before -> 'known_words'), 120)),
         stocked_at   = (v_before ->> 'stocked_at')::timestamptz
   where i.id = v_target.id;

  select array(select (jsonb_array_elements_text(p_snapshot -> 'asks'))::bigint) into v_ids;
  update public.asks a
     set item_id = (v_source ->> 'id')::uuid
   where a.item_id = v_target.id and a.shop_id = v_target.shop_id and a.id = any (v_ids);
  return true;
end;
$$;

-- 2. Starter items ---------------------------------------------------------------------------------------------

-- Adds common requests to a shop the caller owns or manages, as items with no price and their known words.
-- The list is the app's hand-written dictionary (src/lib/starter-items.ts); this checks its shape and sizes.
-- Items whose English name the shop already has are skipped. Returns how many were added.
create function public.add_starter_items(p_shop uuid, p_items jsonb) returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_demo  boolean;
  v_item  jsonb;
  v_name  text;
  v_ar    text;
  v_words text[];
  v_added integer := 0;
begin
  select s.is_demo into v_demo from public.shops s where s.id = p_shop;
  if not found or v_demo or coalesce(public.shop_role(p_shop), '') not in ('owner', 'manager') then
    raise exception using errcode = 'P0001', message = 'not_allowed';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 40 then
    raise exception using errcode = 'P0001', message = 'bad_items';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_name := btrim(v_item ->> 'name_en');
    v_ar := nullif(btrim(coalesce(v_item ->> 'name_ar', '')), '');
    if v_name is null or char_length(v_name) not between 1 and 80 or char_length(coalesce(v_ar, '')) > 80
       or jsonb_typeof(v_item -> 'known_words') is distinct from 'array'
       or jsonb_array_length(v_item -> 'known_words') > 12 then
      raise exception using errcode = 'P0001', message = 'bad_items';
    end if;
    select array(select left(btrim(w), 120) from jsonb_array_elements_text(v_item -> 'known_words') w where btrim(w) <> '')
      into v_words;

    if not exists (select 1 from public.items i where i.shop_id = p_shop and lower(i.name_en) = lower(v_name)) then
      insert into public.items (shop_id, name_en, name_ar, price, price_source, known_words)
      values (p_shop, v_name, v_ar, null, 'none', v_words);
      v_added := v_added + 1;
    end if;
  end loop;
  return v_added;
end;
$$;

revoke execute on function public.merge_items(uuid, uuid)        from public, anon, authenticated;
revoke execute on function public.unmerge_items(jsonb)           from public, anon, authenticated;
revoke execute on function public.add_starter_items(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.merge_items(uuid, uuid)         to authenticated;
grant execute on function public.unmerge_items(jsonb)            to authenticated;
grant execute on function public.add_starter_items(uuid, jsonb)  to authenticated;

-- 3. The sample café: a few more known words, so its items group across French, Spanish and Franco-Arabic too --

update public.items i
   set known_words = i.known_words || array(
         select w from unnest(extra.words) w where not (lower(w) = any (select lower(k) from unnest(i.known_words) k)))
  from (values
    ('00000000-0000-4000-8000-0000000000a1'::uuid, array['leche de avena', 'lait d''avoine', 'halib shofan', 'laban shofan', 'لبن شوفان']),
    ('00000000-0000-4000-8000-0000000000a2'::uuid, array['matsha', 'té matcha', 'thé matcha']),
    ('00000000-0000-4000-8000-0000000000a3'::uuid, array['gâteau sans gluten', 'pastel sin gluten', 'كيكة من غير جلوتين']),
    ('00000000-0000-4000-8000-0000000000a4'::uuid, array['descafeinado', 'café décaféiné', 'ahwa men gher caffeine']),
    ('00000000-0000-4000-8000-0000000000a5'::uuid, array['croissant aux amandes', 'croissant de almendra', 'krwason loz', 'كرواسان باللوز']),
    ('00000000-0000-4000-8000-0000000000a7'::uuid, array['agua de coco', 'eau de coco', 'maya goz hend'])
  ) as extra(id, words)
 where i.id = extra.id
   and i.shop_id = '00000000-0000-4000-8000-000000000001';
