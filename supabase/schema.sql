-- ============================================================================
-- PrecioRadar (mi-wishlist) - Esquema completo de producción, RLS y RPCs
-- Sincronizado con Supabase (PostgreSQL 17) - Idempotente
-- ============================================================================

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. TABLAS PRINCIPALES
-- ============================================================================

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  url text not null unique,
  title text not null,
  image_url text,
  store_domain text not null,
  current_price numeric not null check (current_price >= 0),
  currency text not null default 'USD',
  last_checked_at timestamptz not null default now(),
  consecutive_failures integer not null default 0 check (consecutive_failures >= 0),
  last_error text,
  created_at timestamptz not null default now()
);

alter table public.products
  add column if not exists consecutive_failures integer not null default 0 check (consecutive_failures >= 0),
  add column if not exists last_error text;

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

-- ============================================================================
-- 2. ÍNDICES DE RENDIMIENTO
-- ============================================================================

create index if not exists idx_products_store_domain
  on public.products (store_domain);

create index if not exists idx_products_last_checked_at
  on public.products (last_checked_at asc);

create index if not exists idx_products_cron_queue
  on public.products (consecutive_failures asc, last_checked_at asc);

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

-- ============================================================================
-- 3. PERMISOS DE ROLES Y ROW LEVEL SECURITY (RLS)
-- ============================================================================

grant usage on schema public to anon, authenticated;
grant select on public.products, public.price_history, public.shared_lists, public.shared_list_claims to anon, authenticated;
grant select, insert, update, delete on public.wishlist_items to authenticated;
grant insert on public.shared_lists, public.shared_list_claims, public.shared_list_addresses, public.outbound_clicks to anon, authenticated;
grant update, delete on public.shared_lists, public.shared_list_claims to authenticated;
grant select, update on public.shared_list_addresses to authenticated;

alter table public.products enable row level security;
alter table public.price_history enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.shared_lists enable row level security;
alter table public.shared_list_claims enable row level security;
alter table public.shared_list_addresses enable row level security;
alter table public.outbound_clicks enable row level security;

-- Catálogo global: lectura pública; escritura reservada a service_role o RPC validada
drop policy if exists "products_select_public" on public.products;
create policy "products_select_public"
  on public.products
  for select
  to anon, authenticated
  using (true);

drop policy if exists "price_history_select_public" on public.price_history;
create policy "price_history_select_public"
  on public.price_history
  for select
  to anon, authenticated
  using (true);

-- Ítems privados de cada usuario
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

-- Listas compartidas colaborativas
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

drop policy if exists "shared_lists_update_own" on public.shared_lists;
create policy "shared_lists_update_own"
  on public.shared_lists
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "shared_lists_delete_own" on public.shared_lists;
create policy "shared_lists_delete_own"
  on public.shared_lists
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Reservas y aportes grupales
drop policy if exists "shared_list_claims_select_public" on public.shared_list_claims;
create policy "shared_list_claims_select_public"
  on public.shared_list_claims
  for select
  to anon, authenticated
  using (true);

drop policy if exists "shared_list_claims_insert_valid" on public.shared_list_claims;
create policy "shared_list_claims_insert_valid"
  on public.shared_list_claims
  for insert
  to anon, authenticated
  with check (
    length(item_id) >= 1
    and claim_type in ('full', 'group')
    and length(trim(guest_name)) >= 1
    and (claim_type = 'full' or (contribution_amount is not null and contribution_amount > 0))
  );

drop policy if exists "shared_list_claims_delete_owner" on public.shared_list_claims;
create policy "shared_list_claims_delete_owner"
  on public.shared_list_claims
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.shared_lists sl
      where sl.slug = shared_list_claims.list_slug
        and sl.user_id = (select auth.uid())
    )
  );

-- Domicilios protegidos: lectura directa SOLO para el propietario autenticado
-- (los invitados obtienen la dirección únicamente en la respuesta atómica de claim_shared_list_gift)
drop policy if exists "shared_list_addresses_select_unlocked" on public.shared_list_addresses;
create policy "shared_list_addresses_select_unlocked"
  on public.shared_list_addresses
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.shared_lists sl
      where sl.slug = shared_list_addresses.list_slug
        and sl.user_id is not null
        and sl.user_id = (select auth.uid())
    )
  );

drop policy if exists "shared_list_addresses_insert_valid" on public.shared_list_addresses;
create policy "shared_list_addresses_insert_valid"
  on public.shared_list_addresses
  for insert
  to anon, authenticated
  with check (
    length(trim(shipping_address)) >= 3
    and exists (
      select 1
      from public.shared_lists sl
      where sl.slug = shared_list_addresses.list_slug
        and (sl.user_id is null or sl.user_id = (select auth.uid()))
    )
  );

drop policy if exists "shared_list_addresses_update_own" on public.shared_list_addresses;
create policy "shared_list_addresses_update_own"
  on public.shared_list_addresses
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.shared_lists sl
      where sl.slug = shared_list_addresses.list_slug
        and sl.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.shared_lists sl
      where sl.slug = shared_list_addresses.list_slug
        and sl.user_id = (select auth.uid())
    )
  );

-- Clics salientes de afiliación
drop policy if exists "outbound_clicks_insert_valid" on public.outbound_clicks;
create policy "outbound_clicks_insert_valid"
  on public.outbound_clicks
  for insert
  to anon, authenticated
  with check (
    length(store_domain) > 0
    and destination_url like 'http%'
  );

-- ============================================================================
-- 4. FUNCIONES RPC SEGURAS (SECURITY DEFINER + search_path = '')
-- ============================================================================

create or replace function public.upsert_user_wishlist_product(
  p_url text,
  p_title text,
  p_image_url text,
  p_store_domain text,
  p_price numeric,
  p_currency text default 'ARS',
  p_collection_name text default 'Setup',
  p_target_price numeric default null,
  p_alert_email text default null,
  p_alert_whatsapp text default null,
  p_notify_installments boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_existing_id uuid;
  v_existing_price numeric;
  v_product_id uuid;
  v_wishlist_id uuid;
  v_clean_url text;
  v_clean_title text;
  v_clean_domain text;
  v_clean_currency text;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  v_clean_url := trim(coalesce(p_url, ''));
  v_clean_title := left(trim(coalesce(p_title, '')), 280);
  v_clean_domain := lower(trim(coalesce(p_store_domain, '')));
  v_clean_currency := upper(trim(coalesce(nullif(p_currency, ''), 'ARS')));

  if v_clean_url !~* '^https?://' or length(v_clean_url) > 2048 then
    raise exception 'URL de producto inválida';
  end if;

  if length(v_clean_title) < 2 or length(v_clean_domain) < 3 then
    raise exception 'Datos del producto incompletos';
  end if;

  if p_price is null or p_price <= 0 then
    raise exception 'El precio debe ser mayor a 0';
  end if;

  select id, current_price
    into v_existing_id, v_existing_price
    from public.products
   where url = v_clean_url
   limit 1;

  if v_existing_id is null then
    insert into public.products (
      url,
      title,
      image_url,
      store_domain,
      current_price,
      currency,
      last_checked_at,
      consecutive_failures,
      last_error
    )
    values (
      v_clean_url,
      v_clean_title,
      nullif(trim(coalesce(p_image_url, '')), ''),
      v_clean_domain,
      p_price,
      v_clean_currency,
      now(),
      0,
      null
    )
    returning id into v_product_id;

    insert into public.price_history (product_id, price)
    values (v_product_id, p_price);
  else
    v_product_id := v_existing_id;

    if v_existing_price > 0
       and p_price >= (v_existing_price * 0.15)
       and p_price <= (v_existing_price * 6.0)
       and p_price <> v_existing_price then
      update public.products
         set current_price = p_price,
             title = v_clean_title,
             image_url = coalesce(nullif(trim(coalesce(p_image_url, '')), ''), image_url),
             last_checked_at = now(),
             consecutive_failures = 0,
             last_error = null
       where id = v_product_id;

      insert into public.price_history (product_id, price)
      values (v_product_id, p_price);
    end if;
  end if;

  insert into public.wishlist_items (
    user_id,
    product_id,
    collection_name,
    target_price,
    alert_email,
    alert_whatsapp,
    notify_installments
  )
  values (
    v_uid,
    v_product_id,
    coalesce(nullif(trim(p_collection_name), ''), 'Setup'),
    p_target_price,
    nullif(trim(coalesce(p_alert_email, '')), ''),
    nullif(trim(coalesce(p_alert_whatsapp, '')), ''),
    coalesce(p_notify_installments, false)
  )
  on conflict (user_id, product_id) do update
    set collection_name = excluded.collection_name,
        target_price = coalesce(excluded.target_price, public.wishlist_items.target_price),
        alert_email = coalesce(excluded.alert_email, public.wishlist_items.alert_email),
        alert_whatsapp = coalesce(excluded.alert_whatsapp, public.wishlist_items.alert_whatsapp),
        notify_installments = excluded.notify_installments
  returning id into v_wishlist_id;

  return jsonb_build_object(
    'product_id', v_product_id,
    'wishlist_item_id', v_wishlist_id
  );
end;
$$;

revoke all on function public.upsert_user_wishlist_product(
  text, text, text, text, numeric, text, text, numeric, text, text, boolean
) from public;
grant execute on function public.upsert_user_wishlist_product(
  text, text, text, text, numeric, text, text, numeric, text, text, boolean
) to authenticated;

create or replace function public.claim_shared_list_gift(
  p_slug text,
  p_item_id text,
  p_claim_type text,
  p_guest_name text,
  p_guest_message text default null,
  p_contribution_amount numeric default null,
  p_currency text default 'ARS',
  p_is_anonymous boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_items jsonb;
  v_has_address boolean;
  v_item_exists boolean;
  v_already_full boolean;
  v_claim_row public.shared_list_claims%rowtype;
  v_shipping_address text := null;
  v_clean_name text;
begin
  v_clean_name := trim(coalesce(p_guest_name, ''));
  if length(v_clean_name) < 2 or length(v_clean_name) > 80 then
    raise exception 'El nombre del invitado debe tener entre 2 y 80 caracteres.';
  end if;

  if p_claim_type not in ('full', 'group') then
    raise exception 'Tipo de reserva inválido.';
  end if;

  if p_claim_type = 'group' and (p_contribution_amount is null or p_contribution_amount <= 0) then
    raise exception 'El monto de aporte grupal debe ser mayor a 0.';
  end if;

  select items_snapshot, has_shipping_address
    into v_items, v_has_address
    from public.shared_lists
   where slug = p_slug
   limit 1;

  if v_items is null then
    raise exception 'La lista compartida no existe.';
  end if;

  select exists (
    select 1
      from jsonb_array_elements(v_items) as elem
     where elem->>'i' = p_item_id
  ) into v_item_exists;

  if not v_item_exists then
    raise exception 'El regalo indicado no pertenece a esta lista.';
  end if;

  select exists (
    select 1
      from public.shared_list_claims c
     where c.list_slug = p_slug
       and c.item_id = p_item_id
       and c.claim_type = 'full'
  ) into v_already_full;

  if v_already_full then
    raise exception 'Este regalo ya fue reservado de forma completa por otro invitado.';
  end if;

  insert into public.shared_list_claims (
    list_slug,
    item_id,
    claim_type,
    guest_name,
    guest_message,
    contribution_amount,
    currency,
    is_anonymous
  )
  values (
    p_slug,
    p_item_id,
    p_claim_type,
    v_clean_name,
    nullif(left(trim(coalesce(p_guest_message, '')), 280), ''),
    case when p_claim_type = 'group' then p_contribution_amount else null end,
    upper(trim(coalesce(nullif(p_currency, ''), 'ARS'))),
    coalesce(p_is_anonymous, false)
  )
  returning * into v_claim_row;

  if v_has_address then
    select sa.shipping_address
      into v_shipping_address
      from public.shared_list_addresses sa
     where sa.list_slug = p_slug
     limit 1;
  end if;

  return jsonb_build_object(
    'claim', jsonb_build_object(
      'id', v_claim_row.id,
      'item_id', v_claim_row.item_id,
      'claim_type', v_claim_row.claim_type,
      'guest_name', v_claim_row.guest_name,
      'guest_message', v_claim_row.guest_message,
      'contribution_amount', v_claim_row.contribution_amount,
      'currency', v_claim_row.currency,
      'is_anonymous', v_claim_row.is_anonymous,
      'created_at', v_claim_row.created_at
    ),
    'shipping_address', v_shipping_address
  );
end;
$$;

revoke all on function public.claim_shared_list_gift(
  text, text, text, text, text, numeric, text, boolean
) from public;
grant execute on function public.claim_shared_list_gift(
  text, text, text, text, text, numeric, text, boolean
) to anon, authenticated;
