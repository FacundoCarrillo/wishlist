import * as cheerio from "cheerio";
import {
  fetchRenderedHtmlWithPlaywright,
  isServerlessEnvironment,
} from "@/lib/playwright-scraper";
import { findStoreInDirectory } from "@/lib/stores-directory";

export interface ScrapedProduct {
  title: string;
  price: number;
  currency: string;
  image_url: string | null;
  store_domain: string;
  url: string;
  installments_text?: string | null;
}

export class ScrapeError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 422) {
    super(message);
    this.name = "ScrapeError";
    this.statusCode = statusCode;
  }
}

const BROWSER_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "es-AR,es;q=0.9,en-US;q=0.8,en;q=0.7",
  "Cache-Control": "no-cache",
  Pragma: "no-cache",
  "Upgrade-Insecure-Requests": "1",
};

const SECOND_LEVEL_TLDS = new Set([
  "com",
  "co",
  "org",
  "net",
  "edu",
  "gob",
  "gov",
  "mil",
]);

/**
 * Extrae el dominio limpio de una tienda (ej. "articulo.mercadolibre.com.ar" -> "mercadolibre.com.ar",
 * "www.amazon.com" -> "amazon.com").
 */
export function extractStoreDomain(hostname: string): string {
  const clean = hostname.trim().toLowerCase().replace(/^www\d*\./, "");
  const parts = clean.split(".").filter(Boolean);

  if (parts.length <= 2) {
    return clean;
  }

  const last = parts[parts.length - 1] ?? "";
  const secondLast = parts[parts.length - 2] ?? "";

  if (
    last.length === 2 &&
    SECOND_LEVEL_TLDS.has(secondLast) &&
    parts.length >= 3
  ) {
    return parts.slice(-3).join(".");
  }

  return parts.slice(-2).join(".");
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower === "[::1]" ||
    lower.endsWith(".local")
  ) {
    return true;
  }

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }

  return false;
}

export function validateAndNormalizeTargetUrl(rawUrl: string): URL {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new ScrapeError("Debes ingresar una URL válida.", 400);
  }

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    throw new ScrapeError("El formato de la URL no es válido.", 400);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ScrapeError("Solo se permiten URLs con protocolo HTTP o HTTPS.", 400);
  }

  if (!parsed.hostname.includes(".") || isPrivateOrLocalHostname(parsed.hostname)) {
    throw new ScrapeError("La URL ingresada no corresponde a una tienda pública válida.", 400);
  }

  return parsed;
}

/**
 * Convierte cadenas de precio en distintos formatos ("1299.99", "1,299.99", "1.299,99", "$ 25.999")
 * a un número flotante limpio.
 */
export function parsePriceValue(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  }

  if (typeof raw !== "string") {
    return null;
  }

  // Tomar la primera secuencia numérica con separadores si hay texto extra (ej. "US$199.99 en 6 cuotas")
  const firstNumberMatch = /\d[\d.,]*/.exec(raw);
  const cleaned = firstNumberMatch ? firstNumberMatch[0].replace(/[.,]+$/, "") : "";
  if (!cleaned) return null;

  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");

  let normalized = cleaned;

  if (lastComma !== -1 && lastDot !== -1) {
    if (lastComma > lastDot) {
      // Formato europeo / latinoamericano: 1.299,99
      normalized = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      // Formato anglosajón: 1,299.99
      normalized = cleaned.replace(/,/g, "");
    }
  } else if (lastComma !== -1) {
    const parts = cleaned.split(",");
    const afterComma = parts[parts.length - 1] ?? "";
    if (parts.length > 2 || (afterComma.length === 3 && parts[0] !== "0")) {
      // Separador de miles: 1,299 o 1,250,000
      normalized = cleaned.replace(/,/g, "");
    } else {
      // Separador decimal: 1299,99
      normalized = cleaned.replace(",", ".");
    }
  } else if (lastDot !== -1) {
    const parts = cleaned.split(".");
    const afterDot = parts[parts.length - 1] ?? "";
    if (parts.length > 2 || (afterDot.length === 3 && parts[0] !== "0")) {
      // Separador de miles sin decimales: 25.999 o 1.250.000
      normalized = cleaned.replace(/\./g, "");
    }
  }

  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function inferDefaultCurrency(storeDomain: string): string {
  if (storeDomain.endsWith(".ar")) return "ARS";
  if (storeDomain.endsWith(".cl")) return "CLP";
  if (storeDomain.endsWith(".mx")) return "MXN";
  if (storeDomain.endsWith(".br")) return "BRL";
  if (storeDomain.endsWith(".uy")) return "UYU";
  if (storeDomain.endsWith(".co")) return "COP";
  if (storeDomain.endsWith(".pe")) return "PEN";
  if (storeDomain.endsWith(".es")) return "EUR";
  if (storeDomain.endsWith(".uk")) return "GBP";
  if (storeDomain === "fravega.com" || storeDomain === "cetrogar.com.ar") return "ARS";
  return "USD";
}

function detectCurrencyFromText(text: string, storeDomain: string): string | null {
  const upper = text.toUpperCase();
  if (/US\$|U\$S|USD/.test(upper)) return "USD";
  if (/AR\$|ARS/.test(upper)) return "ARS";
  if (/R\$|BRL/.test(upper)) return "BRL";
  if (/MX\$|MXN/.test(upper)) return "MXN";
  if (/CLP/.test(upper)) return "CLP";
  if (/€|EUR/.test(upper)) return "EUR";
  if (/£|GBP/.test(upper)) return "GBP";
  if (text.includes("$")) return inferDefaultCurrency(storeDomain);
  return null;
}

function normalizeCurrency(rawCurrency: unknown, storeDomain: string): string | null {
  if (typeof rawCurrency !== "string") return null;
  const trimmed = rawCurrency.trim().toUpperCase();
  if (!trimmed) return null;

  const symbolMap: Record<string, string> = {
    US$: "USD",
    U$S: "USD",
    USD$: "USD",
    AR$: "ARS",
    ARS$: "ARS",
    R$: "BRL",
    MX$: "MXN",
    CLP$: "CLP",
    "€": "EUR",
    "£": "GBP",
  };

  if (symbolMap[trimmed]) {
    return symbolMap[trimmed];
  }

  if (trimmed === "$") {
    return inferDefaultCurrency(storeDomain);
  }

  if (/^[A-Z]{3}$/.test(trimmed)) {
    return trimmed;
  }

  return detectCurrencyFromText(trimmed, storeDomain);
}

function resolveAbsoluteUrl(candidate: unknown, baseUrl: string): string | null {
  if (typeof candidate !== "string") return null;
  const trimmed = candidate.trim();
  if (!trimmed || trimmed.startsWith("data:")) return null;

  try {
    return new URL(trimmed, baseUrl).toString();
  } catch {
    return null;
  }
}

interface PartialMetadata {
  title: string | null;
  imageUrl: string | null;
  price: number | null;
  currency: string | null;
}

function isProductType(typeVal: unknown): boolean {
  if (typeof typeVal === "string") {
    const clean = typeVal.toLowerCase();
    return (
      clean === "product" ||
      clean.endsWith("/product") ||
      clean === "productgroup" ||
      clean.endsWith("/productgroup") ||
      clean === "individualproduct"
    );
  }
  if (Array.isArray(typeVal)) {
    return typeVal.some((item) => isProductType(item));
  }
  return false;
}

function extractImageFromJsonLd(imageField: unknown, baseUrl: string): string | null {
  if (!imageField) return null;

  if (typeof imageField === "string") {
    return resolveAbsoluteUrl(imageField, baseUrl);
  }

  if (Array.isArray(imageField)) {
    for (const entry of imageField) {
      const resolved = extractImageFromJsonLd(entry, baseUrl);
      if (resolved) return resolved;
    }
    return null;
  }

  if (typeof imageField === "object") {
    const obj = imageField as Record<string, unknown>;
    return (
      resolveAbsoluteUrl(obj.url, baseUrl) ??
      resolveAbsoluteUrl(obj.contentUrl, baseUrl)
    );
  }

  return null;
}

function extractOfferPriceAndCurrency(
  offersField: unknown,
  storeDomain: string
): { price: number | null; currency: string | null } {
  if (!offersField) {
    return { price: null, currency: null };
  }

  if (Array.isArray(offersField)) {
    for (const offer of offersField) {
      const result = extractOfferPriceAndCurrency(offer, storeDomain);
      if (result.price !== null) {
        return result;
      }
    }
    return { price: null, currency: null };
  }

  if (typeof offersField === "object") {
    const offerObj = offersField as Record<string, unknown>;

    const directPrice =
      parsePriceValue(offerObj.price) ??
      parsePriceValue(offerObj.lowPrice) ??
      parsePriceValue(offerObj.highPrice);

    const directCurrency = normalizeCurrency(offerObj.priceCurrency, storeDomain);

    if (directPrice !== null) {
      return { price: directPrice, currency: directCurrency };
    }

    if (offerObj.priceSpecification) {
      const specResult = extractOfferPriceAndCurrency(
        offerObj.priceSpecification,
        storeDomain
      );
      if (specResult.price !== null) {
        return {
          price: specResult.price,
          currency: specResult.currency ?? directCurrency,
        };
      }
    }

    if (offerObj.offers) {
      const nested = extractOfferPriceAndCurrency(offerObj.offers, storeDomain);
      if (nested.price !== null) {
        return {
          price: nested.price,
          currency: nested.currency ?? directCurrency,
        };
      }
    }
  }

  return { price: null, currency: null };
}

function collectProductNodes(node: unknown, results: Record<string, unknown>[]): void {
  if (!node) return;

  if (Array.isArray(node)) {
    for (const item of node) {
      collectProductNodes(item, results);
    }
    return;
  }

  if (typeof node === "object") {
    const record = node as Record<string, unknown>;
    if (isProductType(record["@type"])) {
      results.push(record);
    }
    if (record["@graph"]) {
      collectProductNodes(record["@graph"], results);
    }
    if (record.hasVariant) {
      collectProductNodes(record.hasVariant, results);
    }
    if (record.mainEntity) {
      collectProductNodes(record.mainEntity, results);
    }
  }
}

function extractFromJsonLd(
  $: cheerio.CheerioAPI,
  baseUrl: string,
  storeDomain: string
): PartialMetadata {
  const productNodes: Record<string, unknown>[] = [];

  $('script[type="application/ld+json"]').each((_, element) => {
    const rawText = $(element).contents().text().trim();
    if (!rawText) return;

    try {
      const parsed: unknown = JSON.parse(rawText);
      collectProductNodes(parsed, productNodes);
    } catch {
      try {
        const sanitized = rawText.replace(/[\u0000-\u001F]+/g, " ");
        const parsed: unknown = JSON.parse(sanitized);
        collectProductNodes(parsed, productNodes);
      } catch {
        // Ignorar bloques JSON-LD malformados
      }
    }
  });

  const metadata: PartialMetadata = {
    title: null,
    imageUrl: null,
    price: null,
    currency: null,
  };

  for (const product of productNodes) {
    if (!metadata.title && typeof product.name === "string" && product.name.trim()) {
      metadata.title = product.name.trim();
    }

    if (!metadata.imageUrl) {
      metadata.imageUrl = extractImageFromJsonLd(product.image, baseUrl);
    }

    if (metadata.price === null && product.offers) {
      const offerData = extractOfferPriceAndCurrency(product.offers, storeDomain);
      if (offerData.price !== null) {
        metadata.price = offerData.price;
      }
      if (!metadata.currency && offerData.currency) {
        metadata.currency = offerData.currency;
      }
    }

    if (
      metadata.title &&
      metadata.imageUrl &&
      metadata.price !== null &&
      metadata.currency
    ) {
      break;
    }
  }

  return metadata;
}

function getMetaContent($: cheerio.CheerioAPI, keys: string[]): string | null {
  for (const key of keys) {
    const byProperty = $(`meta[property="${key}"]`).attr("content")?.trim();
    if (byProperty) return byProperty;

    const byName = $(`meta[name="${key}"]`).attr("content")?.trim();
    if (byName) return byName;

    const byItemProp = $(`meta[itemprop="${key}"]`).attr("content")?.trim();
    if (byItemProp) return byItemProp;
  }
  return null;
}

function isLikelyGenericLogo(url: string | null): boolean {
  if (!url) return false;
  return /logo|favicon|sprite|placeholder/i.test(url);
}

function extractFromOpenGraph(
  $: cheerio.CheerioAPI,
  baseUrl: string,
  storeDomain: string
): PartialMetadata {
  const rawTitle = getMetaContent($, ["og:title", "twitter:title"]);

  const rawImage = getMetaContent($, [
    "og:image",
    "og:image:secure_url",
    "og:image:url",
    "twitter:image",
  ]);
  const resolvedImage = resolveAbsoluteUrl(rawImage, baseUrl);

  const rawPrice = getMetaContent($, [
    "product:price:amount",
    "og:price:amount",
    "price",
    "twitter:data1",
  ]);

  const rawCurrency = getMetaContent($, [
    "product:price:currency",
    "og:price:currency",
    "priceCurrency",
  ]);

  return {
    title: rawTitle,
    imageUrl: isLikelyGenericLogo(resolvedImage) ? null : resolvedImage,
    price: parsePriceValue(rawPrice),
    currency:
      normalizeCurrency(rawCurrency, storeDomain) ??
      (rawPrice ? detectCurrencyFromText(rawPrice, storeDomain) : null),
  };
}

function extractFromMicrodata(
  $: cheerio.CheerioAPI,
  baseUrl: string,
  storeDomain: string
): PartialMetadata {
  const priceEl = $('[itemprop="price"]').first();
  const rawPrice =
    priceEl.attr("content")?.trim() || priceEl.text().trim() || null;

  const currencyEl = $('[itemprop="priceCurrency"]').first();
  const rawCurrency =
    currencyEl.attr("content")?.trim() || currencyEl.text().trim() || null;

  const nameEl = $('[itemtype*="Product"] [itemprop="name"]').first();
  const title = nameEl.attr("content")?.trim() || nameEl.text().trim() || null;

  const imgEl = $('[itemtype*="Product"] [itemprop="image"]').first();
  const rawImage =
    imgEl.attr("content")?.trim() ||
    imgEl.attr("src")?.trim() ||
    imgEl.attr("href")?.trim() ||
    null;

  return {
    title,
    imageUrl: resolveAbsoluteUrl(rawImage, baseUrl),
    price: parsePriceValue(rawPrice),
    currency:
      normalizeCurrency(rawCurrency, storeDomain) ??
      (rawPrice ? detectCurrencyFromText(rawPrice, storeDomain) : null),
  };
}

function extractAmazonImage($: cheerio.CheerioAPI, baseUrl: string): string | null {
  const landing = $("#landingImage, #imgBlkFront").first();
  if (landing.length === 0) return null;

  const hiRes = landing.attr("data-old-hires");
  if (hiRes) {
    const resolved = resolveAbsoluteUrl(hiRes, baseUrl);
    if (resolved) return resolved;
  }

  const dynamicRaw = landing.attr("data-a-dynamic-image");
  if (dynamicRaw) {
    try {
      const dynamicMap = JSON.parse(dynamicRaw) as Record<string, unknown>;
      const firstKey = Object.keys(dynamicMap)[0];
      if (firstKey) {
        const resolved = resolveAbsoluteUrl(firstKey, baseUrl);
        if (resolved) return resolved;
      }
    } catch {
      // Ignorar JSON inválido en data-a-dynamic-image
    }
  }

  return resolveAbsoluteUrl(landing.attr("src"), baseUrl);
}

function extractFromDomSelectors(
  $: cheerio.CheerioAPI,
  baseUrl: string,
  storeDomain: string
): PartialMetadata {
  let title: string | null = null;
  let imageUrl: string | null = null;
  let price: number | null = null;
  let currency: string | null = null;

  // 1. Selectores específicos para Amazon
  if (storeDomain === "amazon.com" || storeDomain.startsWith("amazon.")) {
    title = $("#productTitle").first().text().trim() || null;
    imageUrl = extractAmazonImage($, baseUrl);

    const amazonPriceSelectors = [
      "#corePriceDisplay_desktop_feature_div .a-price .a-offscreen",
      "#corePrice_feature_div .a-price .a-offscreen",
      "#apex_desktop .a-price .a-offscreen",
      "#price_inside_buybox",
      "#priceblock_ourprice",
      "#priceblock_dealprice",
      ".a-price .a-offscreen",
    ];

    for (const selector of amazonPriceSelectors) {
      const rawText = $(selector).first().text().trim();
      const parsed = parsePriceValue(rawText);
      if (parsed !== null) {
        price = parsed;
        currency = detectCurrencyFromText(rawText, storeDomain);
        break;
      }
    }
  }

  // 2. Selectores específicos para Mercado Libre / Livre
  if (
    price === null &&
    (storeDomain.startsWith("mercadolibre.") ||
      storeDomain.startsWith("mercadolivre."))
  ) {
    title = title ?? ($("h1.ui-pdp-title").first().text().trim() || null);
    const mlImg = $("figure.ui-pdp-gallery__figure img, img.ui-pdp-image").first();
    imageUrl =
      imageUrl ??
      resolveAbsoluteUrl(mlImg.attr("data-zoom") || mlImg.attr("src"), baseUrl);

    const fraction = $(
      ".ui-pdp-price__second-line .andes-money-amount__fraction"
    )
      .first()
      .text()
      .trim();
    const cents = $(".ui-pdp-price__second-line .andes-money-amount__cents")
      .first()
      .text()
      .trim();
    const symbol = $(
      ".ui-pdp-price__second-line .andes-money-amount__currency-symbol"
    )
      .first()
      .text()
      .trim();

    if (fraction) {
      const combined = cents ? `${fraction},${cents}` : fraction;
      price = parsePriceValue(combined);
      currency = normalizeCurrency(symbol, storeDomain);
    }
  }

  // 3. Selectores genéricos de e-commerce (Frávega, VTEX, Tiendanube, Shopify, WooCommerce, etc.)
  if (!title) {
    const h1Text = $(
      'h1[data-test-id="product-title"], h1[class*="title" i], h1[class*="name" i], main h1, h1'
    )
      .first()
      .text()
      .trim();
    if (h1Text && h1Text.length >= 4) {
      title = h1Text;
    }
  }

  if (price === null) {
    const genericPriceSelectors = [
      '[data-test-id="product-price"]',
      '[data-test-id="price-wrapper"]',
      '[data-testid="product-price"]',
      '[data-test-id*="sale-price" i]',
      '[data-test-id*="price" i]',
      '[data-testid*="price" i]',
      ".vtex-product-price-1-x-sellingPriceValue",
      ".vtex-product-price-1-x-currencyContainer",
      ".price-tag-fraction",
      '[class*="SalePrice"]',
      '[class*="salePrice"]',
      '[class*="sellingPrice"]',
      '[class*="BestPrice"]',
      '[class*="product-price" i]',
      '[class*="ProductPrice"]',
    ];

    for (const selector of genericPriceSelectors) {
      const elements = $(selector).slice(0, 5);
      elements.each((_, el) => {
        if (price !== null) return;
        const text = $(el).text().trim();
        // Evitar cuotas tipo "6 cuotas sin interés de $12.000" o textos demasiado largos
        if (!text || text.length > 60 || /cuota|inter[eé]s|ahorr/i.test(text)) {
          return;
        }
        // Exigir un símbolo de moneda o que el elemento sea puramente numérico
        if (!/[$€£]|USD|ARS|BRL|MXN|EUR|^\d[\d.,\s]*$/i.test(text)) {
          return;
        }
        const parsed = parsePriceValue(text);
        if (parsed !== null) {
          price = parsed;
          currency = detectCurrencyFromText(text, storeDomain);
        }
      });
      if (price !== null) break;
    }
  }

  if (!imageUrl) {
    const imgCandidates = $(
      '[data-test-id*="gallery" i] img, [data-test-id*="product" i] img, [class*="gallery" i] img, [class*="slider" i] img, main img'
    ).slice(0, 10);

    imgCandidates.each((_, el) => {
      if (imageUrl) return;
      const src =
        $(el).attr("src") ||
        $(el).attr("data-src") ||
        $(el).attr("data-original");
      const resolved = resolveAbsoluteUrl(src, baseUrl);
      if (resolved && !isLikelyGenericLogo(resolved)) {
        imageUrl = resolved;
      }
    });
  }

  return { title, imageUrl, price, currency };
}

function extractProductFromHtml(
  html: string,
  finalUrl: string,
  storeDomain: string
): PartialMetadata {
  const $ = cheerio.load(html);

  // 1. JSON-LD (Product)
  const jsonLd = extractFromJsonLd($, finalUrl, storeDomain);

  const isJsonLdComplete =
    Boolean(jsonLd.title) &&
    Boolean(jsonLd.imageUrl) &&
    jsonLd.price !== null &&
    Boolean(jsonLd.currency);

  if (isJsonLdComplete) {
    return jsonLd;
  }

  // 2. Fallback a OpenGraph
  const og = extractFromOpenGraph($, finalUrl, storeDomain);

  // 3. Fallback a Microdata Schema.org
  const microdata = extractFromMicrodata($, finalUrl, storeDomain);

  // 4. Fallback a selectores DOM específicos y genéricos
  const dom = extractFromDomSelectors($, finalUrl, storeDomain);

  const fallbackPageTitle = $("title").first().text().trim() || null;

  return {
    // Priorizar JSON-LD -> DOM h1 / título específico -> OpenGraph -> Microdata -> <title>
    title:
      jsonLd.title ??
      dom.title ??
      microdata.title ??
      og.title ??
      fallbackPageTitle,
    imageUrl:
      jsonLd.imageUrl ?? og.imageUrl ?? microdata.imageUrl ?? dom.imageUrl,
    price: jsonLd.price ?? og.price ?? microdata.price ?? dom.price,
    currency:
      jsonLd.currency ??
      og.currency ??
      microdata.currency ??
      dom.currency ??
      inferDefaultCurrency(storeDomain),
  };
}

function looksBlockedByAntiBot(html: string): boolean {
  const $ = cheerio.load(html);
  const pageTitle = $("title").first().text().toLowerCase();
  const lowerHtml = html.slice(0, 15000).toLowerCase();

  return (
    pageTitle.includes("just a moment") ||
    pageTitle.includes("attention required") ||
    pageTitle.includes("access denied") ||
    pageTitle.includes("robot or human") ||
    pageTitle.includes("robot check") ||
    lowerHtml.includes("cf-browser-verification") ||
    lowerHtml.includes("api-services-support@amazon.com") ||
    lowerHtml.includes("ingresa el código que ves en la imagen")
  );
}

function detectZeroInterestInstallmentsInHtml(html: string): string | null {
  if (!html) return null;
  const match =
    /\b(\d{1,2}\s*cuotas?\s*sin\s*inter[eé]s|\d{1,2}\s*cuotas?\s*fijas?\s*sin\s*inter[eé]s)/i.exec(
      html
    );
  return match ? match[1]!.replace(/\s+/g, " ").trim() : null;
}

function isLikelySearchListingUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    const search = parsed.search.toLowerCase();

    if (host.startsWith("listado.mercadolibre.")) return true;
    if (
      path === "/s" ||
      path.startsWith("/l/") ||
      path.includes("/buscar") ||
      path.includes("/search") ||
      path.includes("/catalogsearch/") ||
      search.includes("keyword=") ||
      search.includes("?_q=") ||
      search.includes("&_q=")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

interface MeliItemApiResponse {
  id?: string;
  title?: string;
  price?: number;
  currency_id?: string;
  permalink?: string;
  thumbnail?: string;
  pictures?: Array<{ secure_url?: string; url?: string }>;
  tags?: string[];
}

interface MeliCatalogProductApiResponse {
  id?: string;
  name?: string;
  pictures?: Array<{ url?: string }>;
  buy_box_winner?: {
    price?: number;
    currency_id?: string;
    permalink?: string;
  };
}

function extractMercadoLibreIds(rawUrl: string): {
  itemId: string | null;
  catalogProductId: string | null;
} {
  const catalogMatch = /\/p\/(ML[A-Z]\d{5,14})\b/i.exec(rawUrl);
  const catalogProductId = catalogMatch ? catalogMatch[1]!.toUpperCase() : null;

  const widMatch = /[?&#](?:wid|item_id)=(ML[A-Z]-?\d{6,14})\b/i.exec(rawUrl);
  if (widMatch) {
    return {
      itemId: widMatch[1]!.replace(/-/g, "").toUpperCase(),
      catalogProductId,
    };
  }

  const pathItemMatch = /\b(ML[A-Z])-?(\d{6,14})\b/i.exec(rawUrl);
  const candidateId = pathItemMatch
    ? `${pathItemMatch[1]!.toUpperCase()}${pathItemMatch[2]!}`
    : null;

  if (candidateId && candidateId !== catalogProductId) {
    return { itemId: candidateId, catalogProductId };
  }

  return { itemId: null, catalogProductId };
}

async function tryFetchMercadoLibrePublicApi(
  targetUrl: string,
  storeDomain: string
): Promise<ScrapedProduct | null> {
  if (
    !storeDomain.startsWith("mercadolibre.") &&
    !storeDomain.startsWith("mercadolivre.") &&
    storeDomain !== "meli.la"
  ) {
    return null;
  }

  const { itemId, catalogProductId } = extractMercadoLibreIds(targetUrl);
  if (!itemId && !catalogProductId) {
    return null;
  }

  const apiHeaders = {
    Accept: "application/json",
    "User-Agent": BROWSER_HEADERS["User-Agent"]!,
  };

  if (itemId) {
    try {
      const res = await fetch(
        `https://api.mercadolibre.com/items/${encodeURIComponent(itemId)}`,
        {
          headers: apiHeaders,
          signal: AbortSignal.timeout(4500),
        }
      );

      if (res.ok) {
        const data = (await res.json()) as MeliItemApiResponse;
        if (data.title && typeof data.price === "number" && data.price > 0) {
          const pic =
            data.pictures?.[0]?.secure_url ||
            data.pictures?.[0]?.url ||
            data.thumbnail?.replace(/^http:/, "https:") ||
            null;
          const hasSamePriceInstallments = data.tags?.some((t) =>
            /ahora|same_price_installments/i.test(t)
          );

          return {
            title: data.title.trim(),
            price: data.price,
            currency:
              normalizeCurrency(data.currency_id, storeDomain) ??
              inferDefaultCurrency(storeDomain),
            image_url: pic,
            store_domain:
              storeDomain === "meli.la" ? "mercadolibre.com.ar" : storeDomain,
            url: data.permalink || targetUrl,
            installments_text: hasSamePriceInstallments
              ? "Cuotas mismo precio contado"
              : null,
          };
        }
      }
    } catch {
      // Continuar al endpoint de catálogo o scraping tradicional
    }
  }

  if (catalogProductId) {
    try {
      const res = await fetch(
        `https://api.mercadolibre.com/products/${encodeURIComponent(catalogProductId)}`,
        {
          headers: apiHeaders,
          signal: AbortSignal.timeout(4500),
        }
      );

      if (res.ok) {
        const data = (await res.json()) as MeliCatalogProductApiResponse;
        const winnerPrice = data.buy_box_winner?.price;
        if (
          data.name &&
          typeof winnerPrice === "number" &&
          winnerPrice > 0
        ) {
          return {
            title: data.name.trim(),
            price: winnerPrice,
            currency:
              normalizeCurrency(
                data.buy_box_winner?.currency_id,
                storeDomain
              ) ?? inferDefaultCurrency(storeDomain),
            image_url: data.pictures?.[0]?.url ?? null,
            store_domain:
              storeDomain === "meli.la" ? "mercadolibre.com.ar" : storeDomain,
            url: data.buy_box_winner?.permalink || targetUrl,
            installments_text: null,
          };
        }
      }
    } catch {
      // Continuar a fetch HTML
    }
  }

  return null;
}

interface VtexSearchProductResponse {
  productName?: string;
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

async function tryFetchVtexPublicCatalogApi(
  targetUrl: string,
  storeDomain: string
): Promise<ScrapedProduct | null> {
  const dirEntry = findStoreInDirectory(storeDomain);
  if (!dirEntry || dirEntry.platform !== "vtex" || !dirEntry.vtexBaseUrl) {
    return null;
  }

  if (isLikelySearchListingUrl(targetUrl)) {
    return null;
  }

  let slug = "";
  try {
    const pathname = new URL(targetUrl).pathname;
    const cleanSegments = pathname
      .replace(/\/p\/?$/i, "")
      .split("/")
      .filter(Boolean);
    slug = cleanSegments[cleanSegments.length - 1] ?? "";
  } catch {
    slug = "";
  }

  if (!slug || slug.length < 3) {
    return null;
  }

  const base = dirEntry.vtexBaseUrl.replace(/\/$/, "");
  const endpoints = [
    `${base}/api/catalog_system/pub/products/search/${encodeURIComponent(slug)}/p`,
    `${base}/api/catalog_system/pub/products/search/?ft=${encodeURIComponent(slug.replace(/-/g, " ").slice(0, 55))}&_from=0&_to=2`,
  ];

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        headers: {
          Accept: "application/json",
          "User-Agent": BROWSER_HEADERS["User-Agent"]!,
        },
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok && res.status !== 206) continue;
      const raw = (await res.json()) as unknown;
      if (!Array.isArray(raw) || raw.length === 0) continue;

      const candidate = raw[0] as VtexSearchProductResponse;
      const title = candidate.productName?.trim();
      if (!title) continue;

      let price: number | null = null;
      let imageUrl: string | null = null;
      let maxZeroInterest = 0;

      for (const sku of candidate.items ?? []) {
        if (!imageUrl && sku.images?.[0]?.imageUrl) {
          imageUrl = sku.images[0].imageUrl;
        }
        for (const seller of sku.sellers ?? []) {
          const offer = seller.commertialOffer;
          if (
            offer &&
            typeof offer.Price === "number" &&
            offer.Price > 0 &&
            (offer.AvailableQuantity ?? 1) > 0
          ) {
            price = offer.Price;
            for (const inst of offer.Installments ?? []) {
              if (
                (inst.InterestRate ?? 1) === 0 &&
                (inst.NumberOfInstallments ?? 0) > maxZeroInterest
              ) {
                maxZeroInterest = inst.NumberOfInstallments ?? 0;
              }
            }
            break;
          }
        }
        if (price !== null) break;
      }

      if (price !== null) {
        return {
          title,
          price,
          currency: inferDefaultCurrency(dirEntry.domain),
          image_url: imageUrl,
          store_domain: dirEntry.domain,
          url: candidate.linkText ? `${base}/${candidate.linkText}/p` : targetUrl,
          installments_text:
            maxZeroInterest > 1
              ? `${maxZeroInterest} cuotas sin interés`
              : null,
        };
      }
    } catch {
      // Continuar al siguiente intento
    }
  }

  return null;
}

export async function scrapeProductFromUrl(
  rawUrl: string
): Promise<ScrapedProduct> {
  const targetUrl = validateAndNormalizeTargetUrl(rawUrl);

  let finalUrl = targetUrl.toString();
  let storeDomain = extractStoreDomain(targetUrl.hostname);

  // Paso 0 (API-first ultra rápido, ideal para Vercel Serverless): Mercado Libre API o Catálogo VTEX
  const meliDirect = await tryFetchMercadoLibrePublicApi(finalUrl, storeDomain);
  if (meliDirect) {
    return meliDirect;
  }

  const vtexDirect = await tryFetchVtexPublicCatalogApi(finalUrl, storeDomain);
  if (vtexDirect) {
    return vtexDirect;
  }

  let initialHtml = "";
  let initialBlockedStatus: number | null = null;

  // Paso 1: Fetch rápido + Cheerio (JSON-LD / OpenGraph / Microdata / DOM) con timeout acotado (8s)
  try {
    const response = await fetch(targetUrl.toString(), {
      method: "GET",
      headers: BROWSER_HEADERS,
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });

    finalUrl = response.url || targetUrl.toString();
    storeDomain = extractStoreDomain(new URL(finalUrl).hostname);

    // Si era un link corto (ej. meli.la o /sec/) que redirigió a un ítem de ML o VTEX, probar API con la URL final
    if (finalUrl !== targetUrl.toString()) {
      const redirectedMeli = await tryFetchMercadoLibrePublicApi(
        finalUrl,
        storeDomain
      );
      if (redirectedMeli) return redirectedMeli;

      const redirectedVtex = await tryFetchVtexPublicCatalogApi(
        finalUrl,
        storeDomain
      );
      if (redirectedVtex) return redirectedVtex;
    }

    if (response.status === 404) {
      throw new ScrapeError(
        `El producto no fue encontrado en ${storeDomain} (error 404).`,
        404
      );
    }

    if (
      response.status === 403 ||
      response.status === 429 ||
      response.status === 503
    ) {
      initialBlockedStatus = response.status;
    } else if (response.ok) {
      initialHtml = await response.text();
      const fastResult = extractProductFromHtml(
        initialHtml,
        finalUrl,
        storeDomain
      );

      if (fastResult.title && fastResult.price !== null) {
        return {
          title: fastResult.title,
          price: fastResult.price,
          currency: fastResult.currency ?? inferDefaultCurrency(storeDomain),
          image_url: fastResult.imageUrl,
          store_domain: storeDomain,
          url: finalUrl,
          installments_text: detectZeroInterestInstallmentsInHtml(initialHtml),
        };
      }
    }
  } catch (error) {
    if (error instanceof ScrapeError) {
      throw error;
    }
  }

  // Si el enlace pegado es una página de listado de búsqueda y no una ficha de producto individual
  if (isLikelySearchListingUrl(finalUrl)) {
    throw new ScrapeError(
      `Ese enlace corresponde a un listado de búsqueda en ${storeDomain} y no a un producto individual. Abrí el producto específico o escribí su nombre en la barra.`,
      422
    );
  }

  // Paso 2: Fallback a Playwright solo en entorno local/contenedor con navegador disponible
  let renderedHtml = "";
  if (!isServerlessEnvironment()) {
    try {
      const rendered = await fetchRenderedHtmlWithPlaywright(finalUrl);
      renderedHtml = rendered.html;
      finalUrl = rendered.finalUrl || finalUrl;
      storeDomain = extractStoreDomain(new URL(finalUrl).hostname);

      const renderedResult = extractProductFromHtml(
        renderedHtml,
        finalUrl,
        storeDomain
      );

      if (renderedResult.title && renderedResult.price !== null) {
        return {
          title: renderedResult.title,
          price: renderedResult.price,
          currency:
            renderedResult.currency ?? inferDefaultCurrency(storeDomain),
          image_url: renderedResult.imageUrl,
          store_domain: storeDomain,
          url: finalUrl,
          installments_text: detectZeroInterestInstallmentsInHtml(renderedHtml),
        };
      }
    } catch {
      // Continuar al diagnóstico final
    }
  }

  if (
    initialBlockedStatus !== null ||
    (renderedHtml && looksBlockedByAntiBot(renderedHtml)) ||
    (initialHtml && looksBlockedByAntiBot(initialHtml))
  ) {
    throw new ScrapeError(
      `La tienda (${storeDomain}) bloqueó la consulta directa con protección anti-bots. Probá buscando el producto por su nombre en la barra para compararlo en múltiples tiendas.`,
      502
    );
  }

  throw new ScrapeError(
    `No pudimos detectar el título y precio del producto en ${storeDomain}. Asegurate de pegar el enlace directo a la ficha de un producto.`,
    422
  );
}
