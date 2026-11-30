-- ============================================================================
-- PrecioRadar (mi-wishlist) - Esquema de producción y políticas RLS (Supabase)
-- Sincronizado con init_precioradar_schema + collaborative_event_wishlists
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
  alert_whatsapp text,
  notify_installments boolean not null default false,
  last_notified_price numeric,
  created_at timestamptz not null default now(),
  constraint wishlist_items_user_product_unique unique (user_id, product_id)
);

create table if not exists public.shared_lists (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  title text not null,
  event_type text not null default 'personal',
  event_date date,
  cover_theme text not null default 'aurora',
  welcome_message text,
  has_shipping_address boolean not null default false,
  surprise_mode boolean not null default false,
  items_snapshot jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.shared_list_claims (
  id uuid primary key default gen_random_uuid(),
  list_slug text not null references public.shared_lists(slug) on delete cascade,
  item_id text not null,
  claim_type text not null check (claim_type in ('full', 'group')),
  guest_name text not null check (length(trim(guest_name)) >= 1 and length(guest_name) <= 80),
  guest_message text check (guest_message is null or length(guest_message) <= 280),
  contribution_amount numeric check (contribution_amount is null or contribution_amount > 0),
  currency text not null default 'ARS',
  is_anonymous boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.shared_list_addresses (
  list_slug text primary key references public.shared_lists(slug) on delete cascade,
  shipping_address text not null check (length(trim(shipping_address)) >= 3 and length(shipping_address) <= 300),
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

create index if not exists idx_shared_list_claims_slug
  on public.shared_list_claims (list_slug, created_at asc);

create index if not exists idx_outbound_clicks_product_id
  on public.outbound_clicks (product_id);

create index if not exists idx_outbound_clicks_store_domain
  on public.outbound_clicks (store_domain, clicked_at desc);
