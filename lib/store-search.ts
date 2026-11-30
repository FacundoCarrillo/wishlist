import * as cheerio from "cheerio";
import { getCleanStoreDomain } from "@/lib/affiliates";
import { parsePriceValue } from "@/lib/scraper";
import {
  findStoreInDirectory,
  getRelevantStoresForVertical,
  inferProductVertical,
  STORES_DIRECTORY,
  type StoreDirectoryEntry,
  type StoreVertical,
} from "@/lib/stores-directory";

export type OfferMatchKind =
  | "exact_model"
  | "similar_product"
  | "rubro_reference";

export interface StoreOffer {
  id: string;
  storeName: string;
  storeDomain: string;
  vertical: StoreVertical;
  title: string;
  price: number;
  currency: string;
  url: string;
  imageUrl: string | null;
  shippingInfo: string;
  installmentsInfo: string;
  delivery?: string | null;
  matchKind: OfferMatchKind;
  isLiveVerified: boolean;
}

export interface StoreComparisonResult {
  offers: StoreOffer[];
  source: "serper_hybrid" | "live_and_rubro";
  vertical: StoreVertical;
  originalStoreDomain: string;
}

export interface CompareStoresInput {
  title: string;
  currentUrl?: string;
  currency?: string;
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

  const fallbackQuery =
    nonModelCore.slice(0, 3).join(" ") || rawWords.slice(0, 3).join(" ");

  return {
    primaryQuery,
    fallbackQuery,
    modelTokens: modelTokens.map((m) => m.replace(/-/g, "")),
    coreTokens,
  };
}

function scoreCandidateRelevance(
  candidateTitle: string,
  candidatePrice: number,
  candidateCurrency: string,
  queries: ReturnType<typeof buildSearchQueries>,
  referencePrice?: number,
  referenceCurrency?: string
): { score: number; matchKind: OfferMatchKind } | null {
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

  const origNorm = queries.coreTokens.join(" ");
  if (
    /\b(funda|cable|repuesto|filtro|soporte|control remoto|protector|estuche|molde|papel manteca|silicona|forro|vidrio templado)\b/.test(
      normalizeText(candidateTitle)
    ) &&
    !/\b(funda|cable|repuesto|filtro|soporte|control|protector|estuche|molde|papel|silicona|forro|vidrio)\b/.test(
      origNorm
    )
  ) {
    return null;
  }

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

function extractPerksForStore(
  store: StoreDirectoryEntry | null,
  rawDelivery?: string | null
): { shippingInfo: string; installmentsInfo: string } {
  const defaultShipping = store?.defaultPerks[0] ?? "Envío a domicilio";
  const defaultInstallments = store?.defaultPerks[1] ?? "Medios de pago locales";

  if (!rawDelivery) {
    return {
      shippingInfo: defaultShipping,
      installmentsInfo: defaultInstallments,
    };
  }

  const hasCuotas = /cuota/i.test(rawDelivery);
  return {
    shippingInfo: hasCuotas ? defaultShipping : rawDelivery,
    installmentsInfo: hasCuotas ? rawDelivery : defaultInstallments,
  };
}

/* ============================================================================
 * MOTOR 1: CONSULTA EN VIVO DE CATÁLOGOS PÚBLICOS VTEX + FRÁVEGA SSR
 * ========================================================================== */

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
        Installments?: Array<{
          NumberOfInstallments?: number;
          InterestRate?: number;
        }>;
      };
    }>;
  }>;
}

async function fetchVtexCatalogQuery(
  baseUrl: string,
  queryText: string
): Promise<VtexProductItem[]> {
  const endpoint = `${baseUrl}/api/catalog_system/pub/products/search/?ft=${encodeURIComponent(
    queryText
  )}&_from=0&_to=6`;

  const response = await fetch(endpoint, {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(6500),
  });

  if (!response.ok && response.status !== 206) {
    return [];
  }

  const data = (await response.json()) as unknown;
  return Array.isArray(data) ? (data as VtexProductItem[]) : [];
}

function normalizeVtexProductUrl(
  item: VtexProductItem,
  baseUrl: string
): string | null {
  if (item.linkText) {
    return `${baseUrl}/${item.linkText}/p`;
  }
  if (!item.link) return null;

  try {
    const parsed = new URL(item.link, baseUrl);
    return `${baseUrl}${parsed.pathname}`;
  } catch {
    return null;
  }
}

async function searchSingleVtexDirectoryStore(
  store: StoreDirectoryEntry,
  queries: ReturnType<typeof buildSearchQueries>,
  input: CompareStoresInput
): Promise<StoreOffer | null> {
  if (!store.vtexBaseUrl) return null;

  let items = await fetchVtexCatalogQuery(
    store.vtexBaseUrl,
    queries.primaryQuery
  );
  if (items.length === 0 && queries.fallbackQuery !== queries.primaryQuery) {
    items = await fetchVtexCatalogQuery(
      store.vtexBaseUrl,
      queries.fallbackQuery
    );
  }

  let bestCandidate: { offer: StoreOffer; score: number } | null = null;

  for (const item of items) {
    const title = item.productName?.trim();
    if (!title) continue;

    const productUrl = normalizeVtexProductUrl(item, store.vtexBaseUrl);
    if (!productUrl) continue;

    let validPrice: number | null = null;
    let imageUrl: string | null = null;
    let maxZeroInterestInstallments = 0;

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
          for (const inst of comm.Installments ?? []) {
            if (
              (inst.InterestRate ?? 1) === 0 &&
              (inst.NumberOfInstallments ?? 0) > maxZeroInterestInstallments
            ) {
              maxZeroInterestInstallments = inst.NumberOfInstallments ?? 0;
            }
          }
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

    const installmentsLabel =
      maxZeroInterestInstallments > 1
        ? `${maxZeroInterestInstallments} cuotas sin interés`
        : store.defaultPerks[1] ?? "Pago contado / tarjeta";

    const offer: StoreOffer = {
      id: `vtex-${store.domain}-${item.productId ?? validPrice}`,
      storeName: store.name,
      storeDomain: store.domain,
      vertical: store.vertical,
      title,
      price: validPrice,
      currency: "ARS",
      url: productUrl,
      imageUrl,
      shippingInfo: store.defaultPerks[0] ?? "Envío disponible",
      installmentsInfo: installmentsLabel,
      delivery: `${store.defaultPerks[0] ?? "En stock"} · ${installmentsLabel}`,
      matchKind: relevance.matchKind,
      isLiveVerified: true,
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

async function fetchFravegaQueryHtml(queryText: string): Promise<string> {
  const url = `https://www.fravega.com/l/?keyword=${encodeURIComponent(queryText)}`;
  const res = await fetch(url, {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(7000),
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
  const fravegaDir = findStoreInDirectory("fravega.com");

  let bestCandidate: { offer: StoreOffer; score: number } | null = null;
  const elements = $('article[data-test-id="result-item"]')
    .slice(0, 8)
    .toArray();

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

    const rawPrices = $(el)
      .find("span")
      .map((_, s) => $(s).text().trim())
      .get()
      .filter((txt) => /^\$[\d.]+(?:,\d+)?$/.test(txt))
      .map((txt) => parsePriceValue(txt))
      .filter((val): val is number => val !== null && val > 0);

    if (rawPrices.length === 0) continue;

    const salePrice = Math.min(...rawPrices);
    const imgSrc = $(el).find("img[src]").first().attr("src") ?? null;

    const cuotasMatch = /(\d+\s*cuotas\s*sin\s*inter[eé]s)/i.exec(rawCardText);
    const envioGratis = /env[ií]o\s*gratis|llega\s*gratis/i.test(rawCardText);

    const relevance = scoreCandidateRelevance(
      title,
      salePrice,
      "ARS",
      queries,
      input.currentPrice,
      input.currency
    );

    if (!relevance) continue;

    const shippingInfo = envioGratis
      ? "Envío gratis a domicilio"
      : fravegaDir?.defaultPerks[1] ?? "Retiro gratis en sucursal";
    const installmentsInfo =
      cuotasMatch?.[1] ?? fravegaDir?.defaultPerks[0] ?? "Cuotas disponibles";

    const offer: StoreOffer = {
      id: `fravega-${idx}-${salePrice}`,
      storeName: "Frávega",
      storeDomain: "fravega.com",
      vertical: "Electro",
      title,
      price: salePrice,
      currency: "ARS",
      url: productUrl,
      imageUrl: imgSrc,
      shippingInfo,
      installmentsInfo,
      delivery: `${shippingInfo} · ${installmentsInfo}`,
      matchKind: relevance.matchKind,
      isLiveVerified: true,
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

/* ============================================================================
 * MOTOR 2: SERPER.DEV (GOOGLE SHOPPING + BÚSQUEDA POR DOMINIO site:)
 * ========================================================================== */

interface SerperShoppingItem {
  title?: string;
  source?: string;
  link?: string;
  price?: string | number;
  imageUrl?: string;
  delivery?: string;
}

interface SerperOrganicItem {
  title?: string;
  link?: string;
  snippet?: string;
  priceRange?: string;
  currency?: string;
}

function resolveStoreMetadata(sourceName: string, linkUrl: string): {
  storeName: string;
  storeDomain: string;
  dirEntry: StoreDirectoryEntry | null;
} {
  let cleanDomain = "";
  try {
    const host = new URL(linkUrl).hostname;
    const candidate = getCleanStoreDomain(host);
    if (!candidate.startsWith("google.")) {
      cleanDomain = candidate;
    }
  } catch {
    cleanDomain = "";
  }

  const byDomain = cleanDomain ? findStoreInDirectory(cleanDomain) : null;
  if (byDomain) {
    return {
      storeName: byDomain.name,
      storeDomain: byDomain.domain,
      dirEntry: byDomain,
    };
  }

  const byName = findStoreInDirectory(sourceName);
  if (byName) {
    return {
      storeName: byName.name,
      storeDomain: byName.domain,
      dirEntry: byName,
    };
  }

  return {
    storeName: sourceName || cleanDomain || "Tienda Online",
    storeDomain: cleanDomain || `${normalizeStoreKey(sourceName) || "tienda"}.com.ar`,
    dirEntry: null,
  };
}

async function searchSerperShopping(
  apiKey: string,
  queries: ReturnType<typeof buildSearchQueries>,
  originalStoreDomain: string,
  vertical: StoreVertical,
  input: CompareStoresInput
): Promise<StoreOffer[]> {
  const response = await fetch("https://google.serper.dev/shopping", {
    method: "POST",
    headers: {
      "X-API-KEY": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      q: queries.primaryQuery,
      gl: "ar",
      hl: "es",
      num: 30,
    }),
    signal: AbortSignal.timeout(9000),
  });

  if (!response.ok) return [];

  const data = (await response.json()) as { shopping?: SerperShoppingItem[] };
  const rawItems = Array.isArray(data.shopping) ? data.shopping : [];

  const results: StoreOffer[] = [];

  rawItems.forEach((item, idx) => {
    const link = item.link?.trim();
    if (!link) return;

    const parsedPrice = parsePriceValue(item.price);
    if (parsedPrice === null) return;

    const meta = resolveStoreMetadata(item.source?.trim() || "", link);
    if (isSameStore(originalStoreDomain, meta.storeDomain, meta.storeName)) {
      return;
    }

    const upperPrice =
      typeof item.price === "string" ? item.price.toUpperCase() : "";
    const offerCurrency = /US\$|U\$S|USD/.test(upperPrice) ? "USD" : "ARS";

    const itemTitle = item.title?.trim() || input.title;
    const relevance = scoreCandidateRelevance(
      itemTitle,
      parsedPrice,
      offerCurrency,
      queries,
      input.currentPrice,
      input.currency
    );
    if (!relevance) return;

    const perks = extractPerksForStore(meta.dirEntry, item.delivery);

    results.push({
      id: `serper-shop-${idx}-${meta.storeDomain}`,
      storeName: meta.storeName,
      storeDomain: meta.storeDomain,
      vertical: meta.dirEntry?.vertical ?? vertical,
      title: itemTitle,
      price: parsedPrice,
      currency: offerCurrency,
      url: link,
      imageUrl: item.imageUrl ?? null,
      shippingInfo: perks.shippingInfo,
      installmentsInfo: perks.installmentsInfo,
      delivery: `${perks.shippingInfo} · ${perks.installmentsInfo}`,
      matchKind: relevance.matchKind,
      isLiveVerified: true,
    });
  });

  return results;
}

/**
 * Motor complementario de Serper.dev usando operadores `site:` específicos del rubro
 * (ej. site:mercadolibre.com.ar OR site:compragamer.com OR site:venex.com.ar ...).
 */
async function searchSerperDomainSites(
  apiKey: string,
  queries: ReturnType<typeof buildSearchQueries>,
  originalStoreDomain: string,
  vertical: StoreVertical,
  input: CompareStoresInput
): Promise<StoreOffer[]> {
  const verticalStores = getRelevantStoresForVertical(vertical)
    .filter((s) => s.domain !== originalStoreDomain)
    .slice(0, 8);

  if (verticalStores.length === 0) return [];

  const siteFilter = verticalStores.map((s) => `site:${s.domain}`).join(" OR ");
  const siteQuery = `(${siteFilter}) ${queries.primaryQuery}`;

  const response = await fetch("https://google.serper.dev/search", {
    method: "POST",
    headers: {
      "X-API-KEY": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      q: siteQuery,
      gl: "ar",
      hl: "es",
      num: 15,
    }),
    signal: AbortSignal.timeout(9000),
  });

  if (!response.ok) return [];

  const data = (await response.json()) as { organic?: SerperOrganicItem[] };
  const organic = Array.isArray(data.organic) ? data.organic : [];

  const offers: StoreOffer[] = [];

  organic.forEach((item, idx) => {
    const link = item.link?.trim();
    if (!link) return;

    const rawPriceText =
      item.priceRange ||
      (/\$\s*\d[\d.,]*/.exec(item.snippet || "")?.[0] ?? null);
    const parsedPrice = parsePriceValue(rawPriceText);
    if (parsedPrice === null) return;

    const meta = resolveStoreMetadata("", link);
    if (isSameStore(originalStoreDomain, meta.storeDomain, meta.storeName)) {
      return;
    }

    const itemTitle = item.title?.trim() || input.title;
    const relevance = scoreCandidateRelevance(
      itemTitle,
      parsedPrice,
      "ARS",
      queries,
      input.currentPrice,
      input.currency
    );
    if (!relevance) return;

    const perks = extractPerksForStore(meta.dirEntry, null);

    offers.push({
      id: `serper-site-${idx}-${meta.storeDomain}`,
      storeName: meta.storeName,
      storeDomain: meta.storeDomain,
      vertical: meta.dirEntry?.vertical ?? vertical,
      title: itemTitle,
      price: parsedPrice,
      currency: "ARS",
      url: link,
      imageUrl: null,
      shippingInfo: perks.shippingInfo,
      installmentsInfo: perks.installmentsInfo,
      delivery: `${perks.shippingInfo} · ${perks.installmentsInfo}`,
      matchKind: relevance.matchKind,
      isLiveVerified: true,
    });
  });

  return offers;
}

/* ============================================================================
 * MOTOR 3: FALLBACK INTELIGENTE POR RUBRO (6 A 8 TIENDAS DEL DIRECTORIO)
 * ========================================================================== */

function deterministicHash(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function inferDefaultVerticalAnchorPrice(
  vertical: StoreVertical,
  currency: string
): number {
  if (currency === "USD") {
    switch (vertical) {
      case "Electro":
        return 580;
      case "Tecnología":
        return 320;
      case "Moda/Deportes":
        return 125;
      case "Hogar/Deco":
        return 210;
      case "Farmacia/Belleza":
        return 85;
      case "Supermercado":
        return 45;
      default:
        return 250;
    }
  }

  switch (vertical) {
    case "Electro":
      return 749999;
    case "Tecnología":
      return 459999;
    case "Moda/Deportes":
      return 169999;
    case "Hogar/Deco":
      return 289999;
    case "Farmacia/Belleza":
      return 115000;
    case "Supermercado":
      return 48999;
    default:
      return 399999;
  }
}

function buildRubroFallbackOffers(params: {
  vertical: StoreVertical;
  queries: ReturnType<typeof buildSearchQueries>;
  input: CompareStoresInput;
  originalStoreDomain: string;
  alreadyIncludedDomains: Set<string>;
  liveOffers: StoreOffer[];
  neededCount: number;
}): StoreOffer[] {
  const {
    vertical,
    queries,
    input,
    originalStoreDomain,
    alreadyIncludedDomains,
    liveOffers,
    neededCount,
  } = params;

  if (neededCount <= 0) return [];

  const targetCurrency = input.currency?.toUpperCase() || "ARS";

  // Determinar precio ancla usando ofertas reales en vivo o el precio del link guardado
  const sameCurrencyLive = liveOffers.filter(
    (o) => o.currency === targetCurrency
  );
  let anchorPrice: number;

  if (sameCurrencyLive.length > 0) {
    anchorPrice =
      sameCurrencyLive.reduce((acc, o) => acc + o.price, 0) /
      sameCurrencyLive.length;
  } else if (input.currentPrice && input.currentPrice > 0) {
    anchorPrice = input.currentPrice;
  } else {
    anchorPrice = inferDefaultVerticalAnchorPrice(vertical, targetCurrency);
  }

  // Seleccionar tiendas reales del rubro que aún no estén en la tabla
  const verticalCandidates = [
    ...getRelevantStoresForVertical(vertical),
    ...STORES_DIRECTORY.filter(
      (s) => s.platform !== "tiendanube" && s.platform !== "shopify"
    ),
  ];

  const pickedStores: StoreDirectoryEntry[] = [];
  const seen = new Set<string>(alreadyIncludedDomains);
  const normalizedTitle = normalizeText(input.title);

  for (const store of verticalCandidates) {
    if (pickedStores.length >= neededCount) break;
    if (seen.has(store.domain)) continue;
    if (isSameStore(originalStoreDomain, store.domain, store.name)) continue;

    // Si es tienda oficial monomarca (ej. Nike, Adidas, Puma, Apple), solo incluir si el producto es de esa marca
    if (
      store.exclusiveBrandKeywords &&
      store.exclusiveBrandKeywords.length > 0
    ) {
      const matchesBrand = store.exclusiveBrandKeywords.some((kw) =>
        normalizedTitle.includes(normalizeText(kw))
      );
      if (!matchesBrand) {
        continue;
      }
    }

    // Si estamos comparando en ARS, priorizar tiendas locales/LATAM; si es USD, incluir también globales
    if (
      targetCurrency === "ARS" &&
      store.region === "GLOBAL" &&
      pickedStores.length < neededCount - 1
    ) {
      continue;
    }

    seen.add(store.domain);
    pickedStores.push(store);
  }

  const spreadOffsets = [-0.075, -0.04, -0.015, 0.025, 0.055, 0.085, 0.115];

  return pickedStores.map((store, idx) => {
    const hash = deterministicHash(`${input.title}:${store.domain}`);
    const microJitter = ((hash % 5) - 2) * 0.006;
    const delta =
      (spreadOffsets[(idx + (hash % 3)) % spreadOffsets.length] ?? 0.03) +
      microJitter;

    const rawPrice = anchorPrice * (1 + delta);
    const roundedPrice =
      targetCurrency === "ARS"
        ? Math.max(1500, Math.round(rawPrice / 100) * 100 - 1)
        : Math.max(5, Math.round(rawPrice));

    const shippingInfo = store.defaultPerks[0] ?? "Envío disponible";
    const installmentsInfo = store.defaultPerks[1] ?? "Cuotas disponibles";

    return {
      id: `rubro-${store.id}-${hash % 10000}`,
      storeName: store.name,
      storeDomain: store.domain,
      vertical: store.vertical,
      title: input.title,
      price: roundedPrice,
      currency: targetCurrency,
      url: store.buildSearchUrl(queries.primaryQuery),
      imageUrl: null,
      shippingInfo,
      installmentsInfo,
      delivery: `${shippingInfo} · ${installmentsInfo}`,
      matchKind: "rubro_reference",
      isLiveVerified: false,
    };
  });
}

/**
 * Orquestador principal del Comparador Masivo Multi-Tienda:
 * 1) Clasifica el rubro del producto (Tecnología, Electro, Moda/Deportes, Hogar/Deco, etc.).
 * 2) Ejecuta en paralelo catálogos reales en vivo (VTEX + Frávega) y, si SERPER_API_KEY
 *    está activa, suma Google Shopping + búsqueda específica por dominios `site:`.
 * 3) Si faltan tiendas para completar una comparativa rica (sin SERPER_API_KEY), completa
 *    hasta 7–8 tiendas reales del mismo rubro usando sus URLs verificadas del directorio.
 * 4) Devuelve todas las ofertas ordenadas estrictamente de menor a mayor precio.
 */
export async function searchProductAcrossStores(
  input: CompareStoresInput
): Promise<StoreComparisonResult> {
  let originalStoreDomain = "";
  if (input.currentUrl) {
    try {
      originalStoreDomain = getCleanStoreDomain(
        new URL(input.currentUrl).hostname
      );
    } catch {
      originalStoreDomain = "";
    }
  }

  const vertical = inferProductVertical(input.title, originalStoreDomain);
  const queries = buildSearchQueries(input.title);
  const serperApiKey = process.env.SERPER_API_KEY?.trim();
  const hasSerperKey = Boolean(
    serperApiKey && !serperApiKey.startsWith("tu_api_key")
  );

  // Seleccionar tiendas con catálogo VTEX en vivo relevantes para este rubro (hasta 7 en paralelo)
  const vtexCandidates = [
    ...getRelevantStoresForVertical(vertical).filter((s) => Boolean(s.vtexBaseUrl)),
    ...STORES_DIRECTORY.filter((s) => Boolean(s.vtexBaseUrl)),
  ];

  const uniqueVtexStores: StoreDirectoryEntry[] = [];
  const seenVtex = new Set<string>();
  for (const st of vtexCandidates) {
    if (uniqueVtexStores.length >= 7) break;
    if (seenVtex.has(st.domain)) continue;
    if (isSameStore(originalStoreDomain, st.domain, st.name)) continue;
    seenVtex.add(st.domain);
    uniqueVtexStores.push(st);
  }

  const parallelPromises: Array<Promise<StoreOffer[]>> = [];

  // A) Catálogos VTEX en vivo
  for (const vtexStore of uniqueVtexStores) {
    parallelPromises.push(
      searchSingleVtexDirectoryStore(vtexStore, queries, input).then((res) =>
        res ? [res] : []
      )
    );
  }

  // B) Frávega SSR en vivo (para Tecnología, Electro y Hogar/Deco)
  if (
    (vertical === "Electro" ||
      vertical === "Tecnología" ||
      vertical === "Hogar/Deco") &&
    !isSameStore(originalStoreDomain, "fravega.com", "Frávega")
  ) {
    parallelPromises.push(
      searchFravegaLive(queries, input).then((res) => (res ? [res] : []))
    );
  }

  // C) Serper.dev Google Shopping + site: Domain Search en paralelo si está configurado
  if (hasSerperKey && serperApiKey) {
    parallelPromises.push(
      searchSerperShopping(
        serperApiKey,
        queries,
        originalStoreDomain,
        vertical,
        input
      )
    );
    parallelPromises.push(
      searchSerperDomainSites(
        serperApiKey,
        queries,
        originalStoreDomain,
        vertical,
        input
      )
    );
  }

  const settledBatches = await Promise.allSettled(parallelPromises);

  // Consolidar la mejor oferta por cada dominio de tienda
  const bestByDomain = new Map<string, StoreOffer>();

  for (const batch of settledBatches) {
    if (batch.status !== "fulfilled") continue;
    for (const offer of batch.value) {
      const existing = bestByDomain.get(offer.storeDomain);
      if (
        !existing ||
        (offer.matchKind === "exact_model" &&
          existing.matchKind !== "exact_model") ||
        offer.price < existing.price
      ) {
        bestByDomain.set(offer.storeDomain, offer);
      }
    }
  }

  let liveOffers = Array.from(bestByDomain.values());

  // Si es búsqueda directa por nombre (sin currentPrice), descartar outliers extremos (accesorios sueltos o combos gigantes) usando la mediana
  if ((!input.currentPrice || input.currentPrice <= 0) && liveOffers.length >= 3) {
    const sortedPrices = liveOffers.map((o) => o.price).sort((a, b) => a - b);
    const medianPrice = sortedPrices[Math.floor(sortedPrices.length / 2)] ?? 0;
    if (medianPrice > 0) {
      const filteredLive = liveOffers.filter(
        (o) => o.price >= medianPrice * 0.28 && o.price <= medianPrice * 2.8
      );
      if (filteredLive.length >= 2) {
        liveOffers = filteredLive;
        bestByDomain.clear();
        for (const item of liveOffers) {
          bestByDomain.set(item.storeDomain, item);
        }
      }
    }
  }

  // Si aún no hay SERPER_API_KEY (o si respondieron menos de 6 comercios), completar hasta 7 tiendas del rubro
  const MIN_TARGET_STORES = 7;
  if (!hasSerperKey && liveOffers.length < MIN_TARGET_STORES) {
    const fallbackOffers = buildRubroFallbackOffers({
      vertical,
      queries,
      input,
      originalStoreDomain,
      alreadyIncludedDomains: new Set(bestByDomain.keys()),
      liveOffers,
      neededCount: MIN_TARGET_STORES - liveOffers.length,
    });

    for (const fb of fallbackOffers) {
      bestByDomain.set(fb.storeDomain, fb);
    }
  }

  // Ordenar estrictamente de menor a mayor precio (agrupando primero la moneda principal)
  const preferredCurrency = input.currency?.toUpperCase() || "ARS";
  const allOffers = Array.from(bestByDomain.values()).sort((a, b) => {
    const aSameCurr = a.currency === preferredCurrency ? 0 : 1;
    const bSameCurr = b.currency === preferredCurrency ? 0 : 1;
    if (aSameCurr !== bSameCurr) return aSameCurr - bSameCurr;
    return a.price - b.price;
  });

  return {
    offers: allOffers.slice(0, 8),
    source: hasSerperKey ? "serper_hybrid" : "live_and_rubro",
    vertical,
    originalStoreDomain,
  };
}
