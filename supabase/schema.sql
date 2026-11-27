-- ============================================================================
-- PrecioRadar (mi-wishlist) - Esquema de producción y políticas RLS (Supabase)
-- Sincronizado con la migración init_precioradar_schema
-- ============================================================================

create extension if not exists "pgcrypto";

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  url text not null unique,
  title text not null,
  image_url text,
  store_domain text not null,
  current_price numeric not null check (current_price >= 0),
  currency text not null default 'USD',
  last_checked_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.price_history (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  price numeric not null check (price >= 0),
  recorded_at timestamptz not null default now()
);

create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  collection_name text not null default 'Setup',
  target_price numeric check (target_price is null or target_price >= 0),
  alert_email text,
  last_notified_price numeric,
  created_at timestamptz not null default now(),
  constraint wishlist_items_user_product_unique unique (user_id, product_id)
);

create table if not exists public.shared_lists (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  title text not null,
  items_snapshot jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.outbound_clicks (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  store_domain text not null,
  destination_url text not null,
  clicked_at timestamptz not null default now()
);

create index if not exists idx_products_store_domain
  on public.products (store_domain);

create index if not exists idx_products_last_checked_at
  on public.products (last_checked_at asc);

create index if not exists idx_price_history_product_recorded_at
  on public.price_history (product_id, recorded_at desc);

create index if not exists idx_wishlist_items_user_id
  on public.wishlist_items (user_id);

create index if not exists idx_wishlist_items_product_id
  on public.wishlist_items (product_id);

create index if not exists idx_shared_lists_slug
  on public.shared_lists (slug);

create index if not exists idx_shared_lists_user_id
  on public.shared_lists (user_id);

create index if not exists idx_outbound_clicks_product_id
  on public.outbound_clicks (product_id);

create index if not exists idx_outbound_clicks_store_domain
  on public.outbound_clicks (store_domain, clicked_at desc);

grant usage on schema public to anon, authenticated;
grant select on public.products, public.price_history, public.shared_lists to anon, authenticated;
grant insert, update on public.products to authenticated;
grant insert on public.price_history to authenticated;
grant select, insert, update, delete on public.wishlist_items to authenticated;
grant insert on public.shared_lists, public.outbound_clicks to anon, authenticated;

alter table public.products enable row level security;
alter table public.price_history enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.shared_lists enable row level security;
alter table public.outbound_clicks enable row level security;

drop policy if exists "products_select_public" on public.products;
create policy "products_select_public"
  on public.products
  for select
  to anon, authenticated
  using (true);

drop policy if exists "products_insert_authenticated" on public.products;
create policy "products_insert_authenticated"
  on public.products
  for insert
  to authenticated
  with check (url like 'http%' and current_price >= 0);

drop policy if exists "products_update_authenticated" on public.products;
create policy "products_update_authenticated"
  on public.products
  for update
  to authenticated
  using (url like 'http%')
  with check (url like 'http%' and current_price >= 0);

drop policy if exists "price_history_select_public" on public.price_history;
create policy "price_history_select_public"
  on public.price_history
  for select
  to anon, authenticated
  using (true);

drop policy if exists "price_history_insert_authenticated" on public.price_history;
create policy "price_history_insert_authenticated"
  on public.price_history
  for insert
  to authenticated
  with check (price >= 0);

drop policy if exists "wishlist_items_select_own" on public.wishlist_items;
create policy "wishlist_items_select_own"
  on public.wishlist_items
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "wishlist_items_insert_own" on public.wishlist_items;
create policy "wishlist_items_insert_own"
  on public.wishlist_items
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "wishlist_items_update_own" on public.wishlist_items;
create policy "wishlist_items_update_own"
  on public.wishlist_items
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "wishlist_items_delete_own" on public.wishlist_items;
create policy "wishlist_items_delete_own"
  on public.wishlist_items
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "shared_lists_select_public" on public.shared_lists;
create policy "shared_lists_select_public"
  on public.shared_lists
  for select
  to anon, authenticated
  using (true);

drop policy if exists "shared_lists_insert_valid" on public.shared_lists;
create policy "shared_lists_insert_valid"
  on public.shared_lists
  for insert
  to anon, authenticated
  with check (
    length(slug) >= 3
    and (user_id is null or (select auth.uid()) = user_id)
  );

drop policy if exists "outbound_clicks_insert_valid" on public.outbound_clicks;
create policy "outbound_clicks_insert_valid"
  on public.outbound_clicks
  for insert
  to anon, authenticated
  with check (
    length(store_domain) > 0
    and destination_url like 'http%'
  );
