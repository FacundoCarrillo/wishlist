import type { ScrapedProduct } from "@/lib/scraper";
import type { StoreOffer } from "@/lib/store-search";

export interface PricePoint {
  date: string;
  price: number;
}

export interface WishlistProduct {
  id: string;
  wishlistItemId?: string;
  name: string;
  store: string;
  category: string;
  collection: string;
  targetPrice?: number | null;
  notifyInstallments?: boolean;
  alertWhatsapp?: string | null;
  comparedOffers?: StoreOffer[];
  comparisonSource?: "serper_hybrid" | "live_and_rubro" | "serper" | "live_catalog";
  imageUrl: string;
  productUrl: string;
  currency: string;
  currentPrice: number;
  previousPrice: number;
  lastCheckedLabel: string;
  priceHistory: PricePoint[];
}

export interface PriceStats {
  lowest: number;
  highest: number;
  average: number;
}

export type BuyingSignalKind =
  | "historic_low"
  | "good_moment"
  | "fair_price"
  | "inflated"
  | "tracking";

export interface PriceVerdict {
  kind: BuyingSignalKind;
  label: string;
  shortLabel: string;
  explanation: string;
  vsAveragePercent: number;
  priorityScore: number;
}

export type SortOption =
  | "best_signal"
  | "biggest_discount"
  | "price_asc"
  | "price_desc"
  | "recent";

export interface CurrencyFinancialSummary {
  currency: string;
  itemCount: number;
  totalCurrent: number;
  totalReference: number;
  totalSavings: number;
  opportunitiesCount: number;
}

export interface TargetPriceProgress {
  hasTarget: boolean;
  reached: boolean;
  targetPrice: number;
  remainingAmount: number;
  remainingPercent: number;
  progressPercent: number;
}

export interface MultiStoreComparison {
  totalStores: number;
  isCheapest: boolean;
  cheapestProduct: WishlistProduct;
  priceDiff: number;
}

export const DEFAULT_COLLECTIONS = [
  "Setup",
  "Cumpleaños",
  "Ropa",
  "Hogar",
] as const;

export function calculateDiscountPercentage(
  currentPrice: number,
  previousPrice: number
): number {
  if (previousPrice <= 0) return 0;
  const diff = previousPrice - currentPrice;
  return Math.round((diff / previousPrice) * 100);
}

export function formatPrice(amount: number, currency = "USD"): string {
  try {
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("es-AR")}`;
  }
}

export function getPriceStats(history: PricePoint[]): PriceStats {
  if (history.length === 0) {
    return { lowest: 0, highest: 0, average: 0 };
  }
  const prices = history.map((point) => point.price);
  const lowest = Math.min(...prices);
  const highest = Math.max(...prices);
  const average = Math.round(
    prices.reduce((acc, value) => acc + value, 0) / prices.length
  );
  return { lowest, highest, average };
}

/**
 * Evalúa si el precio actual representa un mínimo histórico, una oportunidad real,
 * un precio habitual o un precio inflado respecto a su media histórica.
 */
export function getPriceVerdict(product: WishlistProduct): PriceVerdict {
  const { currentPrice, previousPrice, priceHistory, currency } = product;

  if (priceHistory.length <= 1 && currentPrice === previousPrice) {
    return {
      kind: "tracking",
      label: "Monitoreando base",
      shortLabel: "Monitoreando",
      explanation:
        "Recién comenzamos a registrar este producto. Te avisaremos apenas detectemos su primera variación.",
      vsAveragePercent: 0,
      priorityScore: 2,
    };
  }

  const stats = getPriceStats(priceHistory);
  const avg = stats.average > 0 ? stats.average : previousPrice;
  const vsAveragePercent =
    avg > 0 ? Math.round(((currentPrice - avg) / avg) * 100) : 0;

  if (vsAveragePercent >= 5 || currentPrice > previousPrice * 1.04) {
    const pctAbove = Math.max(
      vsAveragePercent,
      Math.round(((currentPrice - previousPrice) / previousPrice) * 100)
    );
    return {
      kind: "inflated",
      label: `Precio inflado (+${pctAbove}%)`,
      shortLabel: "Precio inflado",
      explanation: `Está ${pctAbove}% por encima de su promedio (${formatPrice(avg, currency)}). Conviene esperar a que vuelva a bajar.`,
      vsAveragePercent: pctAbove,
      priorityScore: 0,
    };
  }

  if (
    priceHistory.length >= 3 &&
    currentPrice <= stats.lowest &&
    stats.highest > stats.lowest
  ) {
    const pctBelowAvg = Math.abs(vsAveragePercent);
    return {
      kind: "historic_low",
      label: "Mínimo histórico",
      shortLabel: "Mínimo histórico",
      explanation: `Es el precio más bajo registrado (${pctBelowAvg > 0 ? `${pctBelowAvg}% debajo del promedio de ${formatPrice(avg, currency)}` : "en su piso histórico"}). Excelente momento para comprar.`,
      vsAveragePercent,
      priorityScore: 5,
    };
  }

  const discount = calculateDiscountPercentage(currentPrice, previousPrice);
  if (vsAveragePercent <= -6 || discount >= 10) {
    const pctSaved = Math.max(Math.abs(vsAveragePercent), discount);
    return {
      kind: "good_moment",
      label: "Buen momento para comprar",
      shortLabel: "Buen momento",
      explanation: `Está ${pctSaved}% por debajo de su referencia habitual (${formatPrice(avg, currency)}). Es una baja genuina.`,
      vsAveragePercent,
      priorityScore: 4,
    };
  }

  return {
    kind: "fair_price",
    label: "Precio habitual",
    shortLabel: "Precio habitual",
    explanation: `Se mantiene cerca de su promedio histórico (${formatPrice(avg, currency)}) sin sobreprecios ni grandes rebajas.`,
    vsAveragePercent,
    priorityScore: 2,
  };
}

export function isOpportunityProduct(product: WishlistProduct): boolean {
  const verdict = getPriceVerdict(product);
  return verdict.kind === "historic_low" || verdict.kind === "good_moment";
}

/**
 * Calcula qué tan cerca está el precio actual del precio objetivo deseado por el usuario.
 */
export function getTargetPriceProgress(
  product: WishlistProduct
): TargetPriceProgress {
  const target = product.targetPrice ?? null;
  if (target === null || target <= 0) {
    return {
      hasTarget: false,
      reached: false,
      targetPrice: 0,
      remainingAmount: 0,
      remainingPercent: 0,
      progressPercent: 0,
    };
  }

  if (product.currentPrice <= target) {
    return {
      hasTarget: true,
      reached: true,
      targetPrice: target,
      remainingAmount: 0,
      remainingPercent: 0,
      progressPercent: 100,
    };
  }

  const remainingAmount = product.currentPrice - target;
  const remainingPercent = Math.max(
    1,
    Math.round((remainingAmount / product.currentPrice) * 100)
  );
  const ratio = Math.min(0.96, Math.max(0.12, target / product.currentPrice));

  return {
    hasTarget: true,
    reached: false,
    targetPrice: target,
    remainingAmount,
    remainingPercent,
    progressPercent: Math.round(ratio * 100),
  };
}

const STOP_WORDS = new Set([
  "con",
  "para",
  "por",
  "los",
  "las",
  "del",
  "una",
  "uno",
  "the",
  "and",
  "with",
  "pro",
  "wireless",
  "inalambrico",
  "inalambricos",
  "auriculares",
  "teclado",
  "monitor",
  "zapatillas",
  "cafetera",
  "color",
  "negro",
  "blanco",
]);

function extractSignificantTokens(title: string): string[] {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

/**
 * Radar Multi-Tienda: detecta si el usuario sigue el mismo producto (por coincidencia de modelo/tokens)
 * en 2 o más tiendas con la misma moneda, destacando cuál tiene el mejor precio hoy.
 */
export function findMultiStoreComparison(
  product: WishlistProduct,
  allProducts: WishlistProduct[]
): MultiStoreComparison | null {
  const baseTokens = new Set(extractSignificantTokens(product.name));
  if (baseTokens.size < 2) return null;

  const group: WishlistProduct[] = [product];

  for (const candidate of allProducts) {
    if (
      candidate.id === product.id ||
      candidate.store === product.store ||
      candidate.currency !== product.currency
    ) {
      continue;
    }

    const candTokens = extractSignificantTokens(candidate.name);
    let shared = 0;
    for (const tok of candTokens) {
      if (baseTokens.has(tok)) shared += 1;
    }

    const minLen = Math.min(baseTokens.size, candTokens.length);
    if (shared >= 2 && minLen > 0 && shared / minLen >= 0.45) {
      group.push(candidate);
    }
  }

  if (group.length < 2) return null;

  const sorted = [...group].sort((a, b) => a.currentPrice - b.currentPrice);
  const cheapest = sorted[0]!;

  return {
    totalStores: group.length,
    isCheapest: cheapest.id === product.id,
    cheapestProduct: cheapest,
    priceDiff: Math.max(0, product.currentPrice - cheapest.currentPrice),
  };
}

/**
 * Calcula el resumen financiero de una lista o carpeta agrupado por moneda,
 * evitando mezclar ARS con USD.
 */
export function calculateCollectionFinancialSummary(
  products: WishlistProduct[]
): CurrencyFinancialSummary[] {
  const map = new Map<string, CurrencyFinancialSummary>();

  for (const product of products) {
    const currency = product.currency || "USD";
    const stats = getPriceStats(product.priceHistory);
    const referencePrice = Math.max(
      product.previousPrice,
      stats.average,
      product.currentPrice
    );
    const saving = Math.max(0, referencePrice - product.currentPrice);
    const isDeal = isOpportunityProduct(product);

    const existing = map.get(currency) ?? {
      currency,
      itemCount: 0,
      totalCurrent: 0,
      totalReference: 0,
      totalSavings: 0,
      opportunitiesCount: 0,
    };

    existing.itemCount += 1;
    existing.totalCurrent += product.currentPrice;
    existing.totalReference += referencePrice;
    existing.totalSavings += saving;
    if (isDeal) {
      existing.opportunitiesCount += 1;
    }

    map.set(currency, existing);
  }

  return Array.from(map.values()).sort((a, b) => b.itemCount - a.itemCount);
}

export function filterAndSortProducts(
  products: WishlistProduct[],
  options: {
    selectedCollection?: string;
    searchQuery: string;
    selectedStore: string;
    onlyDeals: boolean;
    sortBy: SortOption;
  }
): WishlistProduct[] {
  const query = options.searchQuery.trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (
      options.selectedCollection &&
      options.selectedCollection !== "Todas" &&
      product.collection !== options.selectedCollection
    ) {
      return false;
    }

    if (
      options.selectedStore !== "Todas" &&
      product.store !== options.selectedStore
    ) {
      return false;
    }

    if (options.onlyDeals && !isOpportunityProduct(product)) {
      return false;
    }

    if (query) {
      const haystack =
        `${product.name} ${product.store} ${product.category} ${product.collection}`.toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (options.sortBy) {
      case "best_signal": {
        const vA = getPriceVerdict(a);
        const vB = getPriceVerdict(b);
        if (vB.priorityScore !== vA.priorityScore) {
          return vB.priorityScore - vA.priorityScore;
        }
        return (
          calculateDiscountPercentage(b.currentPrice, b.previousPrice) -
          calculateDiscountPercentage(a.currentPrice, a.previousPrice)
        );
      }
      case "biggest_discount":
        return (
          calculateDiscountPercentage(b.currentPrice, b.previousPrice) -
          calculateDiscountPercentage(a.currentPrice, a.previousPrice)
        );
      case "price_asc":
        return a.currentPrice - b.currentPrice;
      case "price_desc":
        return b.currentPrice - a.currentPrice;
      case "recent":
      default:
        return 0;
    }
  });

  return sorted;
}

export function getStoreFaviconUrl(productUrl: string): string | null {
  try {
    const hostname = new URL(productUrl).hostname;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=32`;
  } catch {
    return null;
  }
}

export function getStoreFaviconByDomain(storeDomain: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(storeDomain)}&sz=32`;
}

const RECOGNIZED_BARE_TLDS = new Set([
  "com",
  "ar",
  "net",
  "org",
  "es",
  "cl",
  "mx",
  "br",
  "uy",
  "co",
  "pe",
  "us",
  "uk",
  "de",
  "fr",
  "it",
  "io",
  "shop",
  "store",
  "tech",
  "me",
  "tv",
  "info",
  "biz",
  "edu",
  "gov",
]);

/**
 * Extrae una URL http(s) limpia si el usuario pegó un texto compartido desde
 * apps móviles (ej. "¡Mirá este producto en Mercado Libre! https://articulo.mercadolibre.com.ar/...").
 */
export function extractEmbeddedUrl(rawText: string): string | null {
  const match = /https?:\/\/[^\s<>"']+/i.exec(rawText);
  if (!match) return null;
  return match[0].replace(/[),.;!?]+$/, "").trim();
}

export function parseProductUrl(rawUrl: string): {
  valid: boolean;
  storeName: string;
  normalizedUrl: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, storeName: "", normalizedUrl: "" };
  }

  const embedded = extractEmbeddedUrl(trimmed);
  const candidate = embedded ?? trimmed;

  if (/\s/.test(candidate)) {
    return { valid: false, storeName: "", normalizedUrl: "" };
  }

  const hasExplicitProtocol = /^https?:\/\//i.test(candidate);
  const startsWithWww = /^www\./i.test(candidate);
  const withProtocol = hasExplicitProtocol ? candidate : `https://${candidate}`;

  try {
    const parsed = new URL(withProtocol);
    if (
      !parsed.hostname.includes(".") ||
      !/\.[a-z]{2,}$/i.test(parsed.hostname)
    ) {
      return { valid: false, storeName: "", normalizedUrl: "" };
    }

    if (!hasExplicitProtocol && !startsWithWww) {
      const tld = parsed.hostname.split(".").pop()?.toLowerCase() ?? "";
      if (!RECOGNIZED_BARE_TLDS.has(tld)) {
        return { valid: false, storeName: "", normalizedUrl: "" };
      }
    }

    const host = parsed.hostname.replace(/^www\./i, "");
    const baseName = host.split(".")[0] ?? "Tienda";
    const storeName =
      baseName.charAt(0).toUpperCase() + baseName.slice(1).toLowerCase();

    return {
      valid: true,
      storeName,
      normalizedUrl: parsed.toString(),
    };
  } catch {
    return { valid: false, storeName: "", normalizedUrl: "" };
  }
}

/**
 * Detecta si la entrada en la barra principal corresponde a una URL / dominio
 * (ej. "https://...", "http://...", "fravega.com/p/...") o a una búsqueda de texto libre.
 */
export function isLikelyUrlInput(rawInput: string): boolean {
  const trimmed = rawInput.trim();
  if (!trimmed) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (extractEmbeddedUrl(trimmed) !== null) return true;
  return parseProductUrl(trimmed).valid;
}

export function createWishlistProductFromScrape(
  scraped: ScrapedProduct,
  existingProduct?: WishlistProduct,
  targetCollection = "Setup"
): WishlistProduct {
  if (existingProduct) {
    const updatedHistory: PricePoint[] = [
      ...existingProduct.priceHistory.slice(-7),
      { date: "Ahora", price: scraped.price },
    ];
    return {
      ...existingProduct,
      name: scraped.title || existingProduct.name,
      imageUrl: scraped.image_url ?? existingProduct.imageUrl,
      store: scraped.store_domain,
      currency: scraped.currency,
      previousPrice:
        scraped.price !== existingProduct.currentPrice
          ? existingProduct.currentPrice
          : existingProduct.previousPrice,
      currentPrice: scraped.price,
      lastCheckedLabel: "Recién actualizado",
      priceHistory: updatedHistory,
    };
  }

  return {
    id: `scraped-${Date.now()}`,
    name: scraped.title,
    store: scraped.store_domain,
    category: "Seguimiento activo",
    collection: targetCollection === "Todas" ? "Setup" : targetCollection,
    imageUrl: scraped.image_url ?? "",
    productUrl: scraped.url,
    currency: scraped.currency,
    currentPrice: scraped.price,
    previousPrice: scraped.price,
    lastCheckedLabel: "Recién consultado",
    priceHistory: [{ date: "Hoy", price: scraped.price }],
  };
}

export const QUICK_SAMPLE_URLS: Array<{ label: string; url: string }> = [
  {
    label: "Sony WH-1000XM5 (Amazon)",
    url: "https://www.amazon.com/dp/B09XS7JWHH",
  },
  {
    label: "Aire Inverter Hyundai (Frávega)",
    url: "https://www.fravega.com/p/aire-acondicionado-inverter-split-frio-calor-hyundai-2700f-3200w-hy11inv-3200fcw-20939/",
  },
];

export const MOCK_WISHLIST_PRODUCTS: WishlistProduct[] = [
  {
    id: "sony-wh1000xm5",
    name: "Sony WH-1000XM5 Auriculares Inalámbricos con Cancelación de Ruido",
    store: "amazon.com",
    category: "Audio",
    collection: "Setup",
    targetPrice: 310,
    imageUrl:
      "https://images.unsplash.com/photo-1618366712010-f4ae9c647dcb?auto=format&fit=crop&w=800&q=80",
    productUrl: "https://www.amazon.com/dp/B09XS7JWHH",
    currency: "USD",
    currentPrice: 298,
    previousPrice: 399,
    lastCheckedLabel: "Hace 12 min",
    priceHistory: [
      { date: "01 Oct", price: 399 },
      { date: "15 Oct", price: 379 },
      { date: "01 Nov", price: 349 },
      { date: "14 Nov", price: 399 },
      { date: "22 Nov", price: 328 },
      { date: "Hoy", price: 298 },
    ],
  },
  {
    id: "keychron-q1-pro",
    name: "Keychron Q1 Pro Teclado Mecánico Inalámbrico QMK/VIA Aluminio",
    store: "mercadolibre.com.ar",
    category: "Periféricos",
    collection: "Setup",
    imageUrl:
      "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80",
    productUrl: "https://www.mercadolibre.com.ar/",
    currency: "USD",
    currentPrice: 169,
    previousPrice: 219,
    lastCheckedLabel: "Hace 5 min",
    priceHistory: [
      { date: "05 Oct", price: 229 },
      { date: "19 Oct", price: 219 },
      { date: "02 Nov", price: 205 },
      { date: "16 Nov", price: 219 },
      { date: "23 Nov", price: 185 },
      { date: "Hoy", price: 169 },
    ],
  },
  {
    id: "macbook-air-m3",
    name: 'Apple MacBook Air 13" Chip M3, 16GB RAM, 512GB SSD - Medianoche',
    store: "apple.com",
    category: "Computación",
    collection: "Setup",
    targetPrice: 1099,
    imageUrl:
      "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80",
    productUrl: "https://www.apple.com/macbook-air/",
    currency: "USD",
    currentPrice: 1149,
    previousPrice: 1299,
    lastCheckedLabel: "Hace 28 min",
    priceHistory: [
      { date: "01 Oct", price: 1299 },
      { date: "18 Oct", price: 1299 },
      { date: "03 Nov", price: 1249 },
      { date: "15 Nov", price: 1129 },
      { date: "22 Nov", price: 1199 },
      { date: "Hoy", price: 1149 },
    ],
  },
  {
    id: "lg-ultragear-oled",
    name: 'Monitor LG UltraGear 27" OLED QHD 240Hz 0.03ms G-Sync',
    store: "fravega.com",
    category: "Monitores",
    collection: "Setup",
    imageUrl:
      "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=800&q=80",
    productUrl: "https://www.fravega.com/",
    currency: "ARS",
    currentPrice: 1189999,
    previousPrice: 999999,
    lastCheckedLabel: "Hace 18 min",
    priceHistory: [
      { date: "04 Oct", price: 989999 },
      { date: "17 Oct", price: 999999 },
      { date: "01 Nov", price: 1020000 },
      { date: "14 Nov", price: 999999 },
      { date: "22 Nov", price: 1149999 },
      { date: "Hoy", price: 1189999 },
    ],
  },
  {
    id: "nike-pegasus-41",
    name: "Nike Air Zoom Pegasus 41 Zapatillas de Running Hombre",
    store: "nike.com",
    category: "Deportes",
    collection: "Ropa",
    imageUrl:
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80",
    productUrl: "https://www.nike.com/",
    currency: "USD",
    currentPrice: 138,
    previousPrice: 140,
    lastCheckedLabel: "Hace 41 min",
    priceHistory: [
      { date: "01 Oct", price: 140 },
      { date: "14 Oct", price: 138 },
      { date: "29 Oct", price: 136 },
      { date: "12 Nov", price: 140 },
      { date: "20 Nov", price: 139 },
      { date: "Hoy", price: 138 },
    ],
  },
  {
    id: "espresso-barista",
    name: "Cafetera Espresso Breville Barista Express Acero Inoxidable",
    store: "bestbuy.com",
    category: "Hogar",
    collection: "Cumpleaños",
    imageUrl:
      "https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?auto=format&fit=crop&w=800&q=80",
    productUrl: "https://www.bestbuy.com/",
    currency: "USD",
    currentPrice: 599,
    previousPrice: 749,
    lastCheckedLabel: "Hace 1 h",
    priceHistory: [
      { date: "02 Oct", price: 749 },
      { date: "16 Oct", price: 729 },
      { date: "01 Nov", price: 699 },
      { date: "13 Nov", price: 749 },
      { date: "21 Nov", price: 649 },
      { date: "Hoy", price: 599 },
    ],
  },
];
