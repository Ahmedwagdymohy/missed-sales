-- The sample shop every visitor can try without signing up: Café Nour, Maadi.
-- Invented data. Two weeks of requests the café could not serve.

insert into public.shops (id, owner_id, name, kind, area, currency, counter_code, is_demo)
values ('00000000-0000-4000-8000-000000000001', null, 'Café Nour', 'cafe', 'Maadi, Cairo', 'EGP', 'cafe-nour', true);

insert into public.items (id, shop_id, name_en, name_ar, price, price_source, known_words) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000001', 'Oat milk latte', 'لاتيه بحليب الشوفان', 145, 'owner',
     array['oat milk', 'oatly', 'حليب شوفان', 'oat latte', 'لاتيه شوفان']),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-000000000001', 'Iced matcha latte', 'ماتشا لاتيه مثلج', 165, 'owner',
     array['iced matcha', 'matcha', 'ماتشا', 'ماتشا ايس']),
  ('00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-000000000001', 'Gluten-free cake', 'كيك خالي من الجلوتين', 120, 'estimate',
     array['gluten free cake', 'gluten-free', 'كيك بدون جلوتين', 'celiac cake']),
  ('00000000-0000-4000-8000-0000000000a4', '00000000-0000-4000-8000-000000000001', 'Decaf coffee', 'قهوة منزوعة الكافيين', 110, 'owner',
     array['decaf', 'decaf latte', 'ديكاف', 'بدون كافيين']),
  ('00000000-0000-4000-8000-0000000000a5', '00000000-0000-4000-8000-000000000001', 'Almond croissant', 'كرواسون باللوز', 95, 'estimate',
     array['almond croissant', 'كرواسون لوز', 'croissant amande']),
  ('00000000-0000-4000-8000-0000000000a6', '00000000-0000-4000-8000-000000000001', 'Cold brew', 'كولد برو', 130, 'owner',
     array['cold brew', 'كولد برو', 'coldbrew']),
  ('00000000-0000-4000-8000-0000000000a7', '00000000-0000-4000-8000-000000000001', 'Coconut water', 'مياه جوز الهند', 70, 'estimate',
     array['coconut water', 'مية جوز هند', 'ماء جوز الهند']),
  ('00000000-0000-4000-8000-0000000000a8', '00000000-0000-4000-8000-000000000001', 'Sugar-free syrup', 'سيروب بدون سكر', 30, 'estimate',
     array['sugar free syrup', 'سيروب دايت', 'sugar-free vanilla']),
  ('00000000-0000-4000-8000-0000000000a9', '00000000-0000-4000-8000-000000000001', 'Phone charging cable', 'وصلة شاحن', null, 'none',
     array['charger', 'شاحن', 'iphone cable', 'وصلة شاحن']);

-- item, last 7 days, the 7 days before
with spec (item_id, this_week, last_week) as (values
  ('00000000-0000-4000-8000-0000000000a1'::uuid, 14, 11),
  ('00000000-0000-4000-8000-0000000000a2'::uuid,  9,  5),
  ('00000000-0000-4000-8000-0000000000a3'::uuid,  7,  8),
  ('00000000-0000-4000-8000-0000000000a4'::uuid,  6,  6),
  ('00000000-0000-4000-8000-0000000000a5'::uuid,  5,  3),
  ('00000000-0000-4000-8000-0000000000a6'::uuid,  4,  1),
  ('00000000-0000-4000-8000-0000000000a7'::uuid,  3,  4),
  ('00000000-0000-4000-8000-0000000000a8'::uuid,  2,  3),
  ('00000000-0000-4000-8000-0000000000a9'::uuid,  3,  2)
),
expanded as (
  select s.item_id, g, g <= s.this_week as recent, i.known_words
  from spec s
  join public.items i on i.id = s.item_id
  cross join lateral generate_series(1, s.this_week + s.last_week) g
)
insert into public.asks (shop_id, item_id, said, via, matched_by, created_at)
select
  '00000000-0000-4000-8000-000000000001',
  item_id,
  known_words[1 + (g % array_length(known_words, 1))],
  case when g % 5 = 0 then 'voice' when g % 3 = 0 then 'repeat' else 'typed' end,
  'seed',
  date_trunc('hour', now())
    - case when recent then interval '0 days' else interval '7 days' end
    - make_interval(hours => 2 + ((g * 37 + ascii(item_id::text)) % 158), mins => (g * 13) % 60)
from expanded;

-- Keeps the sample café's dates current: moves the seeded requests forward so the newest is an hour
-- old, and clears visitors' requests older than two days. Called by the app's server code only.
create function public.refresh_demo_shop() returns void
language sql
set search_path = public
as $$
  update public.asks
     set created_at = created_at + (date_trunc('hour', now()) - interval '1 hour'
                                    - (select max(created_at) from public.asks
                                       where shop_id = '00000000-0000-4000-8000-000000000001' and matched_by = 'seed'))
   where shop_id = '00000000-0000-4000-8000-000000000001' and matched_by = 'seed';
  delete from public.asks
   where shop_id = '00000000-0000-4000-8000-000000000001'
     and matched_by <> 'seed' and created_at < now() - interval '2 days';
  delete from public.items i
   where i.shop_id = '00000000-0000-4000-8000-000000000001'
     and i.id::text not like '00000000-0000-4000-8000-0000000000a%'
     and not exists (select 1 from public.asks a where a.item_id = i.id);
$$;

revoke execute on function public.refresh_demo_shop() from public, anon, authenticated;
grant execute on function public.refresh_demo_shop() to service_role;
