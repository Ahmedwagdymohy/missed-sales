-- A key the counter makes for each request it records, so a request saved on the phone while offline
-- and sent again later is stored only once. The server route looks the key up before saving.
-- No grant or policy change: counter writes come through the server route as service_role.
-- Keys are random, so showing them through the existing public select on the demo shop is harmless.

alter table public.asks add column client_key text check (client_key ~ '^[A-Za-z0-9_-]{8,64}$');
create unique index asks_shop_client_key_idx on public.asks (shop_id, client_key) where client_key is not null;
