import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import type {
  CollectionEventConfig,
  CoverThemeId,
  GiftClaimRecord,
  WishlistEventType,
} from "@/lib/event-lists";
import {
  DEFAULT_COLLECTIONS,
  type PricePoint,
  type WishlistProduct,
} from "@/lib/wishlist";

const LOCAL_PRODUCTS_KEY = "precioradar_wishlist_items_v2";
const LOCAL_COLLECTIONS_KEY = "precioradar_collections_v2";
const LOCAL_COLLECTION_CONFIGS_KEY = "precioradar_collection_configs_v1";

const DEFAULT_COLLECTION_CONFIGS: Record<string, CollectionEventConfig> = {
  Cumpleaños: {
    eventType: "cumpleanos",
    coverTheme: "celebration",
    welcomeMessage:
      "¡Hola! Si querés regalarme algo para mi cumple, acá tenés ideas de todos los precios 🎈",
  },
  "Regalos de Casamiento": {
    eventType: "casamiento",
    coverTheme: "wedding",
    welcomeMessage:
      "¡Nos casamos! Gracias por acompañarnos en esta etapa. Acá dejamos nuestra lista para nuestro hogar ✨",
  },
  "Baby Shower": {
    eventType: "baby_shower",
    coverTheme: "baby",
    welcomeMessage:
      "¡Qué alegría esperar al bebé con ustedes! Acá anotamos lo que más vamos a necesitar 🧸",
  },
};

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
  collectionConfigs: Record<string, CollectionEventConfig>;
  hasSavedProducts: boolean;
} {
  if (typeof window === "undefined") {
    return {
      products: fallbackProducts,
      collections: [...DEFAULT_COLLECTIONS],
      collectionConfigs: { ...DEFAULT_COLLECTION_CONFIGS },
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

  let collectionConfigs: Record<string, CollectionEventConfig> = {
    ...DEFAULT_COLLECTION_CONFIGS,
  };
  try {
    const rawConfigs = window.localStorage.getItem(
      LOCAL_COLLECTION_CONFIGS_KEY
    );
    if (rawConfigs) {
      const parsed = JSON.parse(rawConfigs) as unknown;
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        collectionConfigs = {
          ...DEFAULT_COLLECTION_CONFIGS,
          ...(parsed as Record<string, CollectionEventConfig>),
        };
      }
    }
  } catch {
    // Mantener configuraciones por defecto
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
            item.comparedOffers?.some(
              (o) =>
                o.id.startsWith("sim-") ||
                typeof (o as { shippingInfo?: unknown }).shippingInfo !==
                  "string"
            );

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
          collectionConfigs,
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
    collectionConfigs,
    hasSavedProducts: false,
  };
}

export function saveLocalWishlistState(
  products: WishlistProduct[],
  collections: string[],
  collectionConfigs?: Record<string, CollectionEventConfig>
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_PRODUCTS_KEY, JSON.stringify(products));
    window.localStorage.setItem(
      LOCAL_COLLECTIONS_KEY,
      JSON.stringify(collections)
    );
    if (collectionConfigs) {
      window.localStorage.setItem(
        LOCAL_COLLECTION_CONFIGS_KEY,
        JSON.stringify(collectionConfigs)
      );
    }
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
  alert_whatsapp?: string | null;
  notify_installments?: boolean;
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
      "id, collection_name, target_price, alert_whatsapp, notify_installments, created_at, products ( id, url, title, image_url, store_domain, current_price, currency, last_checked_at, price_history ( price, recorded_at ) )"
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    if (
      error.code === "42703" ||
      error.message.includes("collection_name") ||
      error.message.includes("alert_whatsapp")
    ) {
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
      alertWhatsapp: row.alert_whatsapp ?? null,
      notifyInstallments: Boolean(row.notify_installments),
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

  await supabase.from("price_history").insert({
    product_id: productId,
    price: product.currentPrice,
  });

  const { data: wishlistRow, error: wishlistError } = await supabase
    .from("wishlist_items")
    .upsert(
      {
        user_id: userId,
        product_id: productId,
        collection_name: product.collection || "Setup",
        target_price: product.targetPrice ?? null,
        alert_email: userEmail ?? null,
        alert_whatsapp: product.alertWhatsapp ?? null,
        notify_installments: Boolean(product.notifyInstallments),
      },
      { onConflict: "user_id,product_id" }
    )
    .select("id")
    .single();

  if (wishlistError) {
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
  userEmail?: string | null,
  extra?: {
    notifyInstallments?: boolean;
    alertWhatsapp?: string | null;
  }
): Promise<void> {
  if (!isUuid(productId)) return;

  const { error } = await supabase
    .from("wishlist_items")
    .update({
      target_price: targetPrice,
      alert_email: userEmail ?? null,
      ...(extra?.notifyInstallments !== undefined
        ? { notify_installments: extra.notifyInstallments }
        : {}),
      ...(extra?.alertWhatsapp !== undefined
        ? { alert_whatsapp: extra.alertWhatsapp }
        : {}),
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
    eventType?: WishlistEventType;
    eventDate?: string | null;
    coverTheme?: CoverThemeId;
    welcomeMessage?: string | null;
    shippingAddress?: string | null;
    surpriseMode?: boolean;
    itemsSnapshot: unknown;
  }
): Promise<boolean> {
  try {
    const cleanAddress = params.shippingAddress?.trim() || null;

    const { error } = await supabase.from("shared_lists").insert({
      slug: params.slug,
      user_id: params.userId ?? null,
      title: params.title,
      event_type: params.eventType ?? "personal",
      event_date: params.eventDate || null,
      cover_theme: params.coverTheme ?? "aurora",
      welcome_message: params.welcomeMessage?.trim() || null,
      has_shipping_address: Boolean(cleanAddress),
      surprise_mode: Boolean(params.surpriseMode),
      items_snapshot:
        params.itemsSnapshot as Database["public"]["Tables"]["shared_lists"]["Insert"]["items_snapshot"],
    });

    if (error) {
      return false;
    }

    if (cleanAddress && cleanAddress.length >= 3) {
      await supabase.from("shared_list_addresses").insert({
        list_slug: params.slug,
        shipping_address: cleanAddress,
      });
    }

    return true;
  } catch {
    return false;
  }
}

export async function fetchSharedListClaimsFromCloud(
  supabase: SupabaseClient<Database>,
  slug: string
): Promise<GiftClaimRecord[] | null> {
  try {
    const { data, error } = await supabase
      .from("shared_list_claims")
      .select(
        "id, item_id, claim_type, guest_name, guest_message, contribution_amount, currency, is_anonymous, created_at"
      )
      .eq("list_slug", slug)
      .order("created_at", { ascending: true });

    if (error || !data) return null;

    return data.map((row) => ({
      id: row.id,
      itemId: row.item_id,
      claimType: row.claim_type === "group" ? "group" : "full",
      guestName: row.guest_name,
      guestMessage: row.guest_message,
      contributionAmount:
        row.contribution_amount !== null
          ? Number(row.contribution_amount)
          : null,
      currency: row.currency,
      isAnonymous: row.is_anonymous,
      createdAt: row.created_at,
    }));
  } catch {
    return null;
  }
}

export async function insertSharedListClaimInCloud(
  supabase: SupabaseClient<Database>,
  params: {
    slug: string;
    itemId: string;
    claimType: "full" | "group";
    guestName: string;
    guestMessage?: string | null;
    contributionAmount?: number | null;
    currency: string;
    isAnonymous?: boolean;
  }
): Promise<GiftClaimRecord | null> {
  try {
    const { data, error } = await supabase
      .from("shared_list_claims")
      .insert({
        list_slug: params.slug,
        item_id: params.itemId,
        claim_type: params.claimType,
        guest_name: params.guestName.trim(),
        guest_message: params.guestMessage?.trim() || null,
        contribution_amount:
          params.claimType === "group"
            ? Number(params.contributionAmount)
            : null,
        currency: params.currency,
        is_anonymous: Boolean(params.isAnonymous),
      })
      .select(
        "id, item_id, claim_type, guest_name, guest_message, contribution_amount, currency, is_anonymous, created_at"
      )
      .single();

    if (error || !data) return null;

    return {
      id: data.id,
      itemId: data.item_id,
      claimType: data.claim_type === "group" ? "group" : "full",
      guestName: data.guest_name,
      guestMessage: data.guest_message,
      contributionAmount:
        data.contribution_amount !== null
          ? Number(data.contribution_amount)
          : null,
      currency: data.currency,
      isAnonymous: data.is_anonymous,
      createdAt: data.created_at,
    };
  } catch {
    return null;
  }
}

export async function fetchUnlockedShippingAddressFromCloud(
  supabase: SupabaseClient<Database>,
  slug: string
): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from("shared_list_addresses")
      .select("shipping_address")
      .eq("list_slug", slug)
      .maybeSingle();

    if (error || !data) return null;
    return data.shipping_address;
  } catch {
    return null;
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
