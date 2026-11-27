import * as cheerio from "cheerio";
import { getCleanStoreDomain } from "@/lib/affiliates";
import { parsePriceValue } from "@/lib/scraper";

export type OfferMatchKind = "exact_model" | "similar_product";

export interface StoreOffer {
  id: string;
  storeName: string;
  storeDomain: string;
  title: string;
  price: number;
  currency: string;
  url: string;
  imageUrl: string | null;
  delivery?: string | null;
  matchKind: OfferMatchKind;
}

export interface StoreComparisonResult {
  offers: StoreOffer[];
  source: "serper" | "live_catalog";
  originalStoreDomain: string;
}

interface CompareStoresInput {
  title: string;
  currentUrl: string;
  currency: string;
  currentPrice?: number;
}

const REQUEST_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "application/json, text/html, */*",
  "Accept-Language": "es-AR,es;q=0.9,en-US;q=0.8",
};

const NOISE_WORDS = new Set([
  "con",
  "sin",
  "para",
  "por",
  "los",
  "las",
  "del",
  "una",
  "uno",
  "color",
  "negro",
  "blanco",
  "gris",
  "plata",
  "plateada",
  "plateado",
  "grafito",
  "medianoche",
  "acero",
  "inoxidable",
  "inox",
  "nuevo",
  "original",
  "oficial",
  "envio",
  "gratis",
  "cuotas",
  "the",
  "with",
  "and",
  "for",
]);

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeStoreKey(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\.(com|net|org|ar|br|mx|cl|uy|es|co|uk)/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function isSameStore(
  originalDomain: string,
  candidateDomain: string,
  candidateSourceName: string
): boolean {
  if (!originalDomain) return false;
  if (candidateDomain && candidateDomain === originalDomain) return true;

  const origKey = normalizeStoreKey(originalDomain);
  const candDomainKey = normalizeStoreKey(candidateDomain);
  const candNameKey = normalizeStoreKey(candidateSourceName);

  if (!origKey) return false;

  return Boolean(
    (candDomainKey &&
      (candDomainKey.includes(origKey) || origKey.includes(candDomainKey))) ||
      (candNameKey &&
        (candNameKey.includes(origKey) || origKey.includes(candNameKey)))
  );
}

/**
 * Extrae el código de modelo/SKU (ej. "WH-1000XM5", "RDA250FVRT", "HY11INV", "Q1")
 * y los tokens principales de marca/producto para armar búsquedas precisas.
 */
function buildSearchQueries(rawTitle: string): {
  primaryQuery: string;
  fallbackQuery: string;
  modelTokens: string[];
  coreTokens: string[];
} {
  const cleaned = rawTitle
    .replace(/[|•–—"/()[\],]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const rawWords = cleaned.split(" ").filter((w) => w.length >= 2);

  // Códigos alfanuméricos de modelo (contienen letras y números, ej. WH-1000XM5, RDA250FVRT, M3, 27GS95QE)
  const modelTokens = rawWords
    .map((w) => normalizeText(w))
    .filter(
      (w) =>
        w.length >= 2 &&
        /[a-z]/.test(w) &&
        /\d/.test(w) &&
        !/^\d+(gb|tb|mb|hz|ms|lts|lt|kg|cm|mm|w|f|v)$/.test(w)
    );

  const coreTokens = rawWords
    .map((w) => normalizeText(w).replace(/-/g, ""))
    .filter((w) => w.length >= 3 && !NOISE_WORDS.has(w));

  // Query específica: tipo/marca + código de modelo si existe
  const nonModelCore = rawWords
    .filter((w) => {
      const n = normalizeText(w);
      return n.length >= 3 && !NOISE_WORDS.has(n) && !modelTokens.includes(n);
    })
    .slice(0, 3);

  const primaryQuery =
    modelTokens.length > 0
      ? `${nonModelCore.slice(0, 2).join(" ")} ${modelTokens[0]}`.trim()
      : rawWords.slice(0, 5).join(" ");

  const fallbackQuery = nonModelCore.slice(0, 3).join(" ") || rawWords.slice(0, 3).join(" ");

  return {
    primaryQuery,
    fallbackQuery,
    modelTokens: modelTokens.map((m) => m.replace(/-/g, "")),
    coreTokens,
  };
}

/**
 * Puntúa qué tan relevante es un resultado respecto al producto buscado
 * y descarta accesorios o productos no relacionados.
 */
function scoreCandidateRelevance(
  candidateTitle: string,
  candidatePrice: number,
  candidateCurrency: string,
  queries: ReturnType<typeof buildSearchQueries>,
  referencePrice?: number,
  referenceCurrency?: string
): { score: number; matchKind: OfferMatchKind } | null {
  // 1. Filtro anti-accesorios por coherencia de rango de precio
  if (referencePrice && referencePrice > 0) {
    let comparableRef = referencePrice;
    if (referenceCurrency === "USD" && candidateCurrency === "ARS") {
      comparableRef = referencePrice * 1350;
    } else if (referenceCurrency === "ARS" && candidateCurrency === "USD") {
      comparableRef = referencePrice / 1350;
    }

    if (
      candidatePrice < comparableRef * 0.32 ||
      candidatePrice > comparableRef * 2.8
    ) {
      return null;
    }
  }

  const candNorm = normalizeText(candidateTitle).replace(/-/g, "");
  const candWords = new Set(
    normalizeText(candidateTitle)
      .split(/\s+/)
      .map((w) => w.replace(/-/g, ""))
      .filter((w) => w.length >= 2)
  );

  // Descartar explícitamente fundas, cables, controles o repuestos si el original no lo es
  const origNorm = queries.coreTokens.join(" ");
  if (
    /\b(funda|cable|repuesto|filtro|soporte|control remoto|protector|estuche)\b/.test(
      normalizeText(candidateTitle)
    ) &&
    !/\b(funda|cable|repuesto|filtro|soporte|control|protector|estuche)\b/.test(
      origNorm
    )
  ) {
    return null;
  }

  // Verificar si coincide el código de modelo exacto
  let matchedModel = false;
  for (const modelTok of queries.modelTokens) {
    if (modelTok.length >= 4 && candNorm.includes(modelTok)) {
      matchedModel = true;
      break;
    }
    if (modelTok.length >= 2 && candWords.has(modelTok)) {
      matchedModel = true;
      break;
    }
  }

  let matchedCoreCount = 0;
  for (const tok of queries.coreTokens.slice(0, 6)) {
    if (candWords.has(tok) || (tok.length >= 4 && candNorm.includes(tok))) {
      matchedCoreCount += 1;
    }
  }

  // Exigir el primer token clave (categoría o marca principal) o al menos 2 tokens clave
  const firstToken = queries.coreTokens[0];
  const hasPrimaryConcept = firstToken
    ? candWords.has(firstToken) || candNorm.includes(firstToken)
    : false;

  if (!matchedModel && (!hasPrimaryConcept || matchedCoreCount < 2)) {
    return null;
  }

  const score = (matchedModel ? 100 : 0) + matchedCoreCount * 15;
  return {
    score,
    matchKind: matchedModel ? "exact_model" : "similar_product",
  };
}

interface VtexStoreConfig {
  storeName: string;
  storeDomain: string;
  baseUrl: string;
}

const LIVE_VTEX_STORES: VtexStoreConfig[] = [
  {
    storeName: "On City",
    storeDomain: "oncity.com",
    baseUrl: "https://www.oncity.com",
  },
  {
    storeName: "Cetrogar",
    storeDomain: "cetrogar.com.ar",
    baseUrl: "https://www.cetrogar.com.ar",
  },
  {
    storeName: "Carrefour",
    storeDomain: "carrefour.com.ar",
    baseUrl: "https://www.carrefour.com.ar",
  },
  {
    storeName: "Naldo",
    storeDomain: "naldo.com.ar",
    baseUrl: "https://www.naldo.com.ar",
  },
  {
    storeName: "Provincia Compras",
    storeDomain: "provinciacompras.com.ar",
    baseUrl: "https://www.provinciacompras.com.ar",
  },
  {
    storeName: "Masonline",
    storeDomain: "masonline.com.ar",
    baseUrl: "https://www.masonline.com.ar",
  },
];

interface VtexProductItem {
  productId?: string;
  productName?: string;
  link?: string;
  linkText?: string;
  items?: Array<{
    images?: Array<{ imageUrl?: string }>;
    sellers?: Array<{
      commertialOffer?: {
        Price?: number;
        AvailableQuantity?: number;
      };
    }>;
  }>;
}

async function fetchVtexCatalogQuery(
  store: VtexStoreConfig,
  queryText: string
): Promise<VtexProductItem[]> {
  const endpoint = `${store.baseUrl}/api/catalog_system/pub/products/search/?ft=${encodeURIComponent(
    queryText
  )}&_from=0&_to=7`;

  const response = await fetch(endpoint, {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(7000),
  });

  if (!response.ok && response.status !== 206) {
    return [];
  }

  const data = (await response.json()) as unknown;
  return Array.isArray(data) ? (data as VtexProductItem[]) : [];
}

function normalizeVtexProductUrl(item: VtexProductItem, baseUrl: string): string | null {
  if (item.linkText) {
    return `${baseUrl}/${item.linkText}/p`;
  }
  if (!item.link) return null;

  try {
    const parsed = new URL(item.link, baseUrl);
    // Asegurar que siempre apunte al dominio público de la tienda y no a *.vtexcommercestable.com.br
    return `${baseUrl}${parsed.pathname}`;
  } catch {
    return null;
  }
}

async function searchSingleVtexStore(
  store: VtexStoreConfig,
  queries: ReturnType<typeof buildSearchQueries>,
  input: CompareStoresInput
): Promise<StoreOffer | null> {
  let items = await fetchVtexCatalogQuery(store, queries.primaryQuery);
  if (items.length === 0 && queries.fallbackQuery !== queries.primaryQuery) {
    items = await fetchVtexCatalogQuery(store, queries.fallbackQuery);
  }

  let bestCandidate: { offer: StoreOffer; score: number } | null = null;

  for (const item of items) {
    const title = item.productName?.trim();
    if (!title) continue;

    const productUrl = normalizeVtexProductUrl(item, store.baseUrl);
    if (!productUrl) continue;

    // Buscar el primer SKU con stock disponible y precio válido
    let validPrice: number | null = null;
    let imageUrl: string | null = null;

    for (const sku of item.items ?? []) {
      if (!imageUrl && sku.images?.[0]?.imageUrl) {
        imageUrl = sku.images[0].imageUrl;
      }
      for (const seller of sku.sellers ?? []) {
        const comm = seller.commertialOffer;
        if (
          comm &&
          typeof comm.Price === "number" &&
          comm.Price > 0 &&
          (comm.AvailableQuantity ?? 0) > 0
        ) {
          validPrice = comm.Price;
          break;
        }
      }
      if (validPrice !== null) break;
    }

    if (validPrice === null) continue;

    const relevance = scoreCandidateRelevance(
      title,
      validPrice,
      "ARS",
      queries,
      input.currentPrice,
      input.currency
    );

    if (!relevance) continue;

    const offer: StoreOffer = {
      id: `vtex-${store.storeDomain}-${item.productId ?? validPrice}`,
      storeName: store.storeName,
      storeDomain: store.storeDomain,
      title,
      price: validPrice,
      currency: "ARS",
      url: productUrl,
      imageUrl,
      delivery:
        relevance.matchKind === "exact_model"
          ? "Mismo modelo · En stock"
          : "Alternativa disponible en tienda",
      matchKind: relevance.matchKind,
    };

    if (
      !bestCandidate ||
      relevance.score > bestCandidate.score ||
      (relevance.score === bestCandidate.score &&
        offer.price < bestCandidate.offer.price)
    ) {
      bestCandidate = { offer, score: relevance.score };
    }
  }

  return bestCandidate?.offer ?? null;
}

async function fetchFravegaQueryHtml(queryText: string): Promise<string> {
  const url = `https://www.fravega.com/l/?keyword=${encodeURIComponent(queryText)}`;
  const res = await fetch(url, {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(7500),
  });
  if (!res.ok) return "";
  return res.text();
}

function parseFravegaOffersFromHtml(
  html: string,
  queries: ReturnType<typeof buildSearchQueries>,
  input: CompareStoresInput
): StoreOffer | null {
  if (!html) return null;
  const $ = cheerio.load(html);

  let bestCandidate: { offer: StoreOffer; score: number } | null = null;
  const elements = $('article[data-test-id="result-item"]').slice(0, 8).toArray();

  for (let idx = 0; idx < elements.length; idx++) {
    const el = elements[idx]!;
    const href = $(el).find('a[href*="/p/"]').first().attr("href")?.trim();
    if (!href) continue;

    const productUrl = href.startsWith("http")
      ? href
      : `https://www.fravega.com${href}`;

    const imgAlt = $(el).find("img[alt]").first().attr("alt")?.trim();
    const rawCardText = $(el).text().replace(/\s+/g, " ").trim();
    const beforeVendido = rawCardText.split(/Vendido por/i)[0]?.trim();
    const title = imgAlt || beforeVendido || "";
    if (!title) continue;

    // En las tarjetas de Frávega los spans con formato "$123.456" son [precioLista, precioOferta]
    const rawPrices = $(el)
      .find("span")
      .map((_, s) => $(s).text().trim())
      .get()
      .filter((txt) => /^\$[\d.]+(?:,\d+)?$/.test(txt))
      .map((txt) => parsePriceValue(txt))
      .filter((val): val is number => val !== null && val > 0);

    if (rawPrices.length === 0) continue;

    // El menor entre precio de lista y precio de venta actual es el precio vigente al público
    const salePrice = Math.min(...rawPrices);
    const imgSrc = $(el).find("img[src]").first().attr("src") ?? null;

    const relevance = scoreCandidateRelevance(
      title,
      salePrice,
      "ARS",
      queries,
      input.currentPrice,
      input.currency
    );

    if (!relevance) continue;

    const offer: StoreOffer = {
      id: `fravega-${idx}-${salePrice}`,
      storeName: "Frávega",
      storeDomain: "fravega.com",
      title,
      price: salePrice,
      currency: "ARS",
      url: productUrl,
      imageUrl: imgSrc,
      delivery:
        relevance.matchKind === "exact_model"
          ? "Mismo modelo · Precio online real"
          : "Alternativa disponible en Frávega",
      matchKind: relevance.matchKind,
    };

    if (
      !bestCandidate ||
      relevance.score > bestCandidate.score ||
      (relevance.score === bestCandidate.score &&
        offer.price < bestCandidate.offer.price)
    ) {
      bestCandidate = { offer, score: relevance.score };
    }
  }

  return bestCandidate ? bestCandidate.offer : null;
}

async function searchFravegaLive(
  queries: ReturnType<typeof buildSearchQueries>,
  input: CompareStoresInput
): Promise<StoreOffer | null> {
  const primaryHtml = await fetchFravegaQueryHtml(queries.primaryQuery);
  const primaryMatch = parseFravegaOffersFromHtml(primaryHtml, queries, input);
  if (primaryMatch) return primaryMatch;

  if (queries.fallbackQuery !== queries.primaryQuery) {
    const fallbackHtml = await fetchFravegaQueryHtml(queries.fallbackQuery);
    return parseFravegaOffersFromHtml(fallbackHtml, queries, input);
  }

  return null;
}

interface SerperShoppingItem {
  title?: string;
  source?: string;
  link?: string;
  price?: string | number;
  imageUrl?: string;
  delivery?: string;
}

interface SerperShoppingResponse {
  shopping?: SerperShoppingItem[];
}

function inferDomainFromSourceName(sourceName: string, linkUrl: string): string {
  try {
    const host = new URL(linkUrl).hostname;
    const domain = getCleanStoreDomain(host);
    if (!domain.startsWith("google.")) {
      return domain;
    }
  } catch {
    // Continuar con mapeo por nombre
  }

  const key = normalizeStoreKey(sourceName);
  if (key.includes("fravega")) return "fravega.com";
  if (key.includes("mercadolibre") || key.includes("meli"))
    return "mercadolibre.com.ar";
  if (key.includes("oncity") || key.includes("musimundo")) return "oncity.com";
  if (key.includes("megatone")) return "megatone.net";
  if (key.includes("cetrogar")) return "cetrogar.com.ar";
  if (key.includes("carrefour")) return "carrefour.com.ar";
  if (key.includes("naldo")) return "naldo.com.ar";
  if (key.includes("provinciacompras")) return "provinciacompras.com.ar";
  if (key.includes("masonline")) return "masonline.com.ar";
  if (key.includes("amazon")) return "amazon.com";

  return key ? `${key}.com.ar` : "tienda.com";
}

async function searchViaSerperApi(
  serperApiKey: string,
  queries: ReturnType<typeof buildSearchQueries>,
  originalStoreDomain: string,
  input: CompareStoresInput
): Promise<StoreOffer[]> {
  const response = await fetch("https://google.serper.dev/shopping", {
    method: "POST",
    headers: {
      "X-API-KEY": serperApiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      q: queries.primaryQuery,
      gl: "ar",
      hl: "es",
      num: 20,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) return [];

  const data = (await response.json()) as SerperShoppingResponse;
  const rawItems = Array.isArray(data.shopping) ? data.shopping : [];

  const bestByStore = new Map<string, { offer: StoreOffer; score: number }>();

  rawItems.forEach((item, idx) => {
    const link = item.link?.trim();
    const sourceName = item.source?.trim() || "Tienda online";
    const itemTitle = item.title?.trim() || input.title;
    if (!link) return;

    const parsedPrice = parsePriceValue(item.price);
    if (parsedPrice === null) return;

    const storeDomain = inferDomainFromSourceName(sourceName, link);
    if (isSameStore(originalStoreDomain, storeDomain, sourceName)) {
      return;
    }

    const upperPrice = typeof item.price === "string" ? item.price.toUpperCase() : "";
    const offerCurrency = /US\$|U\$S|USD/.test(upperPrice) ? "USD" : "ARS";

    const relevance = scoreCandidateRelevance(
      itemTitle,
      parsedPrice,
      offerCurrency,
      queries,
      input.currentPrice,
      input.currency
    );
    if (!relevance) return;

    const offer: StoreOffer = {
      id: `serper-${idx}-${storeDomain}`,
      storeName: sourceName,
      storeDomain,
      title: itemTitle,
      price: parsedPrice,
      currency: offerCurrency,
      url: link,
      imageUrl: item.imageUrl ?? null,
      delivery:
        item.delivery ??
        (relevance.matchKind === "exact_model"
          ? "Mismo modelo · Google Shopping"
          : "Alternativa similar"),
      matchKind: relevance.matchKind,
    };

    const storeKey = normalizeStoreKey(sourceName) || storeDomain;
    const existing = bestByStore.get(storeKey);
    if (
      !existing ||
      relevance.score > existing.score ||
      (relevance.score === existing.score && offer.price < existing.offer.price)
    ) {
      bestByStore.set(storeKey, { offer, score: relevance.score });
    }
  });

  return Array.from(bestByStore.values())
    .sort((a, b) => {
      if (b.offer.matchKind !== a.offer.matchKind) {
        return a.offer.matchKind === "exact_model" ? -1 : 1;
      }
      return a.offer.price - b.offer.price;
    })
    .map((entry) => entry.offer)
    .slice(0, 4);
}

/**
 * Busca en tiempo real el producto en múltiples tiendas reales online:
 * 1) Usa Serper.dev (Google Shopping AR) si SERPER_API_KEY está configurada.
 * 2) En paralelo o como motor directo sin API key, consulta en vivo los catálogos
 *    reales de Frávega, On City, Cetrogar, Carrefour, Naldo, Provincia Compras y Masonline,
 *    devolviendo únicamente productos reales en stock con su URL directa `/p` y precio exacto.
 */
export async function searchProductAcrossStores(
  input: CompareStoresInput
): Promise<StoreComparisonResult> {
  let originalStoreDomain = "";
  try {
    originalStoreDomain = getCleanStoreDomain(new URL(input.currentUrl).hostname);
  } catch {
    originalStoreDomain = "";
  }

  const queries = buildSearchQueries(input.title);
  const serperApiKey = process.env.SERPER_API_KEY?.trim();

  // 1. Si SERPER_API_KEY está configurada, intentar Google Shopping primero
  if (serperApiKey && !serperApiKey.startsWith("tu_api_key")) {
    try {
      const serperOffers = await searchViaSerperApi(
        serperApiKey,
        queries,
        originalStoreDomain,
        input
      );
      if (serperOffers.length > 0) {
        return {
          offers: serperOffers,
          source: "serper",
          originalStoreDomain,
        };
      }
    } catch {
      // Continuar con el motor de catálogos directos en vivo
    }
  }

  // 2. Motor directo 100% real en paralelo sobre tiendas online argentinas (sin datos simulados)
  const tasks: Array<Promise<StoreOffer | null>> = [];

  if (!isSameStore(originalStoreDomain, "fravega.com", "Frávega")) {
    tasks.push(searchFravegaLive(queries, input));
  }

  for (const vtexStore of LIVE_VTEX_STORES) {
    if (
      !isSameStore(
        originalStoreDomain,
        vtexStore.storeDomain,
        vtexStore.storeName
      )
    ) {
      tasks.push(searchSingleVtexStore(vtexStore, queries, input));
    }
  }

  const settled = await Promise.allSettled(tasks);
  const liveOffers: StoreOffer[] = [];

  for (const result of settled) {
    if (result.status === "fulfilled" && result.value) {
      liveOffers.push(result.value);
    }
  }

  // Priorizar primero coincidencias del mismo modelo exacto, y luego ordenar de menor a mayor precio
  liveOffers.sort((a, b) => {
    if (a.matchKind !== b.matchKind) {
      return a.matchKind === "exact_model" ? -1 : 1;
    }
    return a.price - b.price;
  });

  return {
    offers: liveOffers.slice(0, 4),
    source: "live_catalog",
    originalStoreDomain,
  };
}
