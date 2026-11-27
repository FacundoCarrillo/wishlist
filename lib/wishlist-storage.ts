import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import {
  DEFAULT_COLLECTIONS,
  type PricePoint,
  type WishlistProduct,
} from "@/lib/wishlist";

const LOCAL_PRODUCTS_KEY = "precioradar_wishlist_items_v2";
const LOCAL_COLLECTIONS_KEY = "precioradar_collections_v2";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(id: string): boolean {
  return UUID_REGEX.test(id);
}

export function loadLocalWishlistState(
  fallbackProducts: WishlistProduct[]
): {
  products: WishlistProduct[];
  collections: string[];
  hasSavedProducts: boolean;
} {
  if (typeof window === "undefined") {
    return {
      products: fallbackProducts,
      collections: [...DEFAULT_COLLECTIONS],
      hasSavedProducts: false,
    };
  }

  let collections: string[] = [...DEFAULT_COLLECTIONS];
  try {
    const rawCollections = window.localStorage.getItem(LOCAL_COLLECTIONS_KEY);
    if (rawCollections) {
      const parsed = JSON.parse(rawCollections) as unknown;
      if (Array.isArray(parsed)) {
        const merged = new Set<string>([
          ...DEFAULT_COLLECTIONS,
          ...parsed.filter(
            (item): item is string =>
              typeof item === "string" && item.trim().length > 0
          ),
        ]);
        collections = Array.from(merged);
      }
    }
  } catch {
    // Mantener colecciones por defecto si el JSON local es inválido
  }

  try {
    const rawProducts = window.localStorage.getItem(LOCAL_PRODUCTS_KEY);
    if (rawProducts) {
      const parsed = JSON.parse(rawProducts) as unknown;
      if (Array.isArray(parsed)) {
        const sanitized = (parsed as WishlistProduct[]).map((item) => {
          const hasLegacySimulated =
            (item as { comparisonSource?: string }).comparisonSource ===
              "simulated" ||
            item.comparedOffers?.some((o) => o.id.startsWith("sim-"));

          return {
            ...item,
            collection: item.collection?.trim() || "Setup",
            comparedOffers: hasLegacySimulated ? undefined : item.comparedOffers,
            comparisonSource: hasLegacySimulated
              ? undefined
              : item.comparisonSource,
          };
        });
        return {
          products: sanitized,
          collections,
          hasSavedProducts: true,
        };
      }
    }
  } catch {
    // Si falla la lectura, devolver fallback
  }

  return {
    products: fallbackProducts,
    collections,
    hasSavedProducts: false,
  };
}

export function saveLocalWishlistState(
  products: WishlistProduct[],
  collections: string[]
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_PRODUCTS_KEY, JSON.stringify(products));
    window.localStorage.setItem(
      LOCAL_COLLECTIONS_KEY,
      JSON.stringify(collections)
    );
  } catch {
    // Ignorar cuota excedida o modo incógnito restringido
  }
}

function formatShortDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return "Hoy";
    }
    return new Intl.DateTimeFormat("es-AR", {
      day: "2-digit",
      month: "short",
    }).format(date);
  } catch {
    return "Reciente";
  }
}

function formatRelativeLabel(isoString: string): string {
  try {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const mins = Math.max(0, Math.floor(diffMs / 60000));
    if (mins < 2) return "Recién verificado";
    if (mins < 60) return `Hace ${mins} min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `Hace ${hours} h`;
    const days = Math.floor(hours / 24);
    return `Hace ${days} d`;
  } catch {
    return "Verificado";
  }
}

interface CloudWishlistQueryRow {
  id: string;
  collection_name?: string;
  target_price: number | null;
  created_at: string;
  products: {
    id: string;
    url: string;
    title: string;
    image_url: string | null;
    store_domain: string;
    current_price: number;
    currency: string;
    last_checked_at: string;
    price_history: Array<{
      price: number;
      recorded_at: string;
    }>;
  } | null;
}

export async function fetchCloudWishlist(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<{
  products: WishlistProduct[];
  schemaReady: boolean;
}> {
  const { data, error } = await supabase
    .from("wishlist_items")
    .select(
      "id, collection_name, target_price, created_at, products ( id, url, title, image_url, store_domain, current_price, currency, last_checked_at, price_history ( price, recorded_at ) )"
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    // Si aún no se ejecutó la migración de collection_name, reintentar sin esa columna
    if (error.code === "42703" || error.message.includes("collection_name")) {
      const retry = await supabase
        .from("wishlist_items")
        .select(
          "id, target_price, created_at, products ( id, url, title, image_url, store_domain, current_price, currency, last_checked_at, price_history ( price, recorded_at ) )"
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (retry.error) {
        return { products: [], schemaReady: false };
      }

      return {
        products: mapCloudRowsToWishlist(
          (retry.data ?? []) as unknown as CloudWishlistQueryRow[]
        ),
        schemaReady: true,
      };
    }

    return { products: [], schemaReady: false };
  }

  return {
    products: mapCloudRowsToWishlist(
      (data ?? []) as unknown as CloudWishlistQueryRow[]
    ),
    schemaReady: true,
  };
}

function mapCloudRowsToWishlist(
  rows: CloudWishlistQueryRow[]
): WishlistProduct[] {
  const mapped: WishlistProduct[] = [];

  for (const row of rows) {
    const prod = row.products;
    if (!prod) continue;

    const sortedHistory = [...(prod.price_history ?? [])].sort(
      (a, b) =>
        new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime()
    );

    const historyPoints: PricePoint[] =
      sortedHistory.length > 0
        ? sortedHistory.slice(-10).map((entry) => ({
            date: formatShortDate(entry.recorded_at),
            price: Number(entry.price),
          }))
        : [{ date: "Hoy", price: Number(prod.current_price) }];

    const currentPrice = Number(prod.current_price);
    const penultimate =
      sortedHistory.length >= 2
        ? Number(sortedHistory[sortedHistory.length - 2]!.price)
        : currentPrice;

    mapped.push({
      id: prod.id,
      wishlistItemId: row.id,
      name: prod.title,
      store: prod.store_domain,
      category: "Sincronizado",
      collection: row.collection_name?.trim() || "Setup",
      targetPrice: row.target_price !== null ? Number(row.target_price) : null,
      imageUrl: prod.image_url ?? "",
      productUrl: prod.url,
      currency: prod.currency,
      currentPrice,
      previousPrice: penultimate,
      lastCheckedLabel: formatRelativeLabel(prod.last_checked_at),
      priceHistory: historyPoints,
    });
  }

  return mapped;
}

export async function syncProductToCloud(
  supabase: SupabaseClient<Database>,
  userId: string,
  product: WishlistProduct,
  userEmail?: string | null
): Promise<{ productId: string | null; wishlistItemId: string | null }> {
  // 1. Upsert en catálogo público products
  const { data: upsertedProduct, error: productError } = await supabase
    .from("products")
    .upsert(
      {
        url: product.productUrl,
        title: product.name,
        image_url: product.imageUrl || null,
        store_domain: product.store,
        current_price: product.currentPrice,
        currency: product.currency,
        last_checked_at: new Date().toISOString(),
      },
      { onConflict: "url" }
    )
    .select("id")
    .single();

  if (productError || !upsertedProduct) {
    return { productId: null, wishlistItemId: null };
  }

  const productId = upsertedProduct.id;

  // 2. Registrar punto en price_history
  await supabase.from("price_history").insert({
    product_id: productId,
    price: product.currentPrice,
  });

  // 3. Upsert en wishlist_items del usuario autenticado
  const { data: wishlistRow, error: wishlistError } = await supabase
    .from("wishlist_items")
    .upsert(
      {
        user_id: userId,
        product_id: productId,
        collection_name: product.collection || "Setup",
        target_price: product.targetPrice ?? null,
        alert_email: userEmail ?? null,
      },
      { onConflict: "user_id,product_id" }
    )
    .select("id")
    .single();

  if (wishlistError) {
    // Fallback compatible si faltan columnas nuevas en SQL Editor
    const fallback = await supabase
      .from("wishlist_items")
      .upsert(
        {
          user_id: userId,
          product_id: productId,
          target_price: product.targetPrice ?? null,
        },
        { onConflict: "user_id,product_id" }
      )
      .select("id")
      .single();

    return {
      productId,
      wishlistItemId: fallback.data?.id ?? null,
    };
  }

  return {
    productId,
    wishlistItemId: wishlistRow?.id ?? null,
  };
}

export async function updateCloudTargetPrice(
  supabase: SupabaseClient<Database>,
  userId: string,
  productId: string,
  targetPrice: number | null,
  userEmail?: string | null
): Promise<void> {
  if (!isUuid(productId)) return;

  const { error } = await supabase
    .from("wishlist_items")
    .update({
      target_price: targetPrice,
      alert_email: userEmail ?? null,
    })
    .eq("user_id", userId)
    .eq("product_id", productId);

  if (error) {
    await supabase
      .from("wishlist_items")
      .update({ target_price: targetPrice })
      .eq("user_id", userId)
      .eq("product_id", productId);
  }
}

export async function publishSharedListToCloud(
  supabase: SupabaseClient<Database>,
  params: {
    slug: string;
    title: string;
    userId?: string | null;
    itemsSnapshot: unknown;
  }
): Promise<boolean> {
  try {
    const { error } = await supabase.from("shared_lists").insert({
      slug: params.slug,
      user_id: params.userId ?? null,
      title: params.title,
      items_snapshot:
        params.itemsSnapshot as Database["public"]["Tables"]["shared_lists"]["Insert"]["items_snapshot"],
    });
    return !error;
  } catch {
    return false;
  }
}

export async function updateCloudItemCollection(
  supabase: SupabaseClient<Database>,
  userId: string,
  productId: string,
  collectionName: string
): Promise<void> {
  if (!isUuid(productId)) return;

  await supabase
    .from("wishlist_items")
    .update({ collection_name: collectionName })
    .eq("user_id", userId)
    .eq("product_id", productId);
}

export async function removeCloudWishlistItem(
  supabase: SupabaseClient<Database>,
  userId: string,
  productId: string
): Promise<void> {
  if (!isUuid(productId)) return;

  await supabase
    .from("wishlist_items")
    .delete()
    .eq("user_id", userId)
    .eq("product_id", productId);
}
