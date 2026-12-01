import { getCleanStoreDomain } from "@/lib/affiliates";
import { parsePriceValue } from "@/lib/scraper";
import { searchProductAcrossStores } from "@/lib/store-search";
import {
  findStoreInDirectory,
  inferProductVertical,
  type StoreDirectoryEntry,
  type StoreVertical,
} from "@/lib/stores-directory";

export const CHEAPEST_BADGE_LABEL = "Más barato encontrado" as const;

export interface SearchProductItem {
  id: string;
  title: string;
  price: number;
  currency: string;
  image_url: string | null;
  store_domain: string;
  store_name: string;
  url: string;
  badge: typeof CHEAPEST_BADGE_LABEL | null;
  is_cheapest: boolean;
  is_live_price: boolean;
  delivery_info: string;
  installments_info: string;
  vertical: StoreVertical;
}

export interface SearchProductsResponse {
  query: string;
  source: "serper" | "live_catalog" | "simulated";
  vertical: StoreVertical;
  results: SearchProductItem[];
}

interface SerperShoppingCandidate {
  title?: string;
  source?: string;
  link?: string;
  price?: string | number;
  imageUrl?: string;
  delivery?: string;
}

const USD_TO_ARS_REFERENCE = 1350;

function readCleanSerperKey(): string | null {
  const raw = process.env.SERPER_API_KEY?.trim();
  if (!raw || raw.startsWith("tu_api_key") || raw.startsWith("tu_")) {
    return null;
  }
  return raw;
}

function normalizeQueryText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function toTitleCaseQuery(rawQuery: string): string {
  return rawQuery
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((word) => {
      if (word.length <= 1) return word.toUpperCase();
      if (/\d/.test(word) || word === word.toUpperCase()) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function slugifyStoreSource(sourceName: string): string {
  const clean = sourceName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
  return clean ? `${clean}.com.ar` : "tiendaonline.com.ar";
}

function resolveShoppingStore(
  sourceName: string,
  linkUrl: string
): {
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

  const bySource = sourceName ? findStoreInDirectory(sourceName) : null;
  if (bySource) {
    return {
      storeName: bySource.name,
      storeDomain: bySource.domain,
      dirEntry: bySource,
    };
  }

  return {
    storeName: sourceName || cleanDomain || "Tienda Online",
    storeDomain: cleanDomain || slugifyStoreSource(sourceName),
    dirEntry: null,
  };
}

function toComparableArsPrice(price: number, currency: string): number {
  if (currency.toUpperCase() === "USD") {
    return price * USD_TO_ARS_REFERENCE;
  }
  return price;
}

function isUnwantedAccessoryForQuery(
  candidateTitle: string,
  normalizedQuery: string
): boolean {
  const candNorm = normalizeQueryText(candidateTitle);
  const accessoryRegex =
    /\b(funda|vidrio templado|hidrogel|cable|protector|estuche|forro|repuesto|filtro de repuesto|soporte pared|skin adhesivo)\b/;
  if (!accessoryRegex.test(candNorm)) {
    return false;
  }
  return !/\b(funda|vidrio|hidrogel|cable|protector|estuche|forro|repuesto|filtro|soporte|skin)\b/.test(
    normalizedQuery
  );
}

function finalizeSortedResults(
  items: Omit<SearchProductItem, "badge" | "is_cheapest">[]
): SearchProductItem[] {
  const sorted = [...items].sort(
    (a, b) =>
      toComparableArsPrice(a.price, a.currency) -
      toComparableArsPrice(b.price, b.currency)
  );

  return sorted.map((item, index) => ({
    ...item,
    is_cheapest: index === 0,
    badge: index === 0 ? CHEAPEST_BADGE_LABEL : null,
  }));
}

async function fetchSerperShoppingProducts(
  apiKey: string,
  query: string,
  vertical: StoreVertical
): Promise<SearchProductItem[] | null> {
  try {
    const response = await fetch("https://google.serper.dev/shopping", {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        q: query,
        gl: "ar",
        hl: "es",
        num: 24,
      }),
      signal: AbortSignal.timeout(8500),
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      shopping?: SerperShoppingCandidate[];
    };
    const rawItems = Array.isArray(payload.shopping) ? payload.shopping : [];
    if (rawItems.length === 0) {
      return null;
    }

    const normalizedQuery = normalizeQueryText(query);
    const parsedCandidates: Omit<SearchProductItem, "badge" | "is_cheapest">[] =
      [];

    rawItems.forEach((item, idx) => {
      const link = item.link?.trim();
      const title = item.title?.trim();
      if (!link || !title) return;

      if (isUnwantedAccessoryForQuery(title, normalizedQuery)) {
        return;
      }

      const parsedPrice = parsePriceValue(item.price);
      if (parsedPrice === null || parsedPrice <= 0) return;

      const rawPriceText =
        typeof item.price === "string" ? item.price.toUpperCase() : "";
      const currency = /US\$|U\$S|USD/.test(rawPriceText) ? "USD" : "ARS";

      const storeMeta = resolveShoppingStore(item.source?.trim() || "", link);
      const defaultShipping =
        storeMeta.dirEntry?.defaultPerks[0] ?? "Envío a domicilio";
      const defaultInstallments =
        storeMeta.dirEntry?.defaultPerks[1] ?? "Medios de pago locales";

      const rawDelivery = item.delivery?.trim() || "";
      const hasCuotas = /cuota/i.test(rawDelivery);

      parsedCandidates.push({
        id: `serper-${idx}-${storeMeta.storeDomain.replace(/[^a-z0-9]/g, "")}`,
        title,
        price: parsedPrice,
        currency,
        image_url: item.imageUrl ?? null,
        store_domain: storeMeta.storeDomain,
        store_name: storeMeta.storeName,
        url: link,
        is_live_price: true,
        delivery_info:
          rawDelivery && !hasCuotas ? rawDelivery : defaultShipping,
        installments_info:
          rawDelivery && hasCuotas ? rawDelivery : defaultInstallments,
        vertical: storeMeta.dirEntry?.vertical ?? vertical,
      });
    });

    if (parsedCandidates.length === 0) {
      return null;
    }

    // Filtrar outliers extremos (accesorios sueltos o lotes mayoristas) usando la mediana
    let cleaned = parsedCandidates;
    if (parsedCandidates.length >= 4) {
      const comparablePrices = parsedCandidates
        .map((c) => toComparableArsPrice(c.price, c.currency))
        .sort((a, b) => a - b);
      const median =
        comparablePrices[Math.floor(comparablePrices.length / 2)] ?? 0;
      if (median > 0) {
        const withinRange = parsedCandidates.filter((c) => {
          const comp = toComparableArsPrice(c.price, c.currency);
          return comp >= median * 0.28 && comp <= median * 2.8;
        });
        if (withinRange.length >= 3) {
          cleaned = withinRange;
        }
      }
    }

    // Priorizar variedad de tiendas primero (mejor precio por dominio) y completar hasta 9 resultados
    const sortedByPrice = [...cleaned].sort(
      (a, b) =>
        toComparableArsPrice(a.price, a.currency) -
        toComparableArsPrice(b.price, b.currency)
    );

    const uniqueByStore: Omit<SearchProductItem, "badge" | "is_cheapest">[] =
      [];
    const extras: Omit<SearchProductItem, "badge" | "is_cheapest">[] = [];
    const seenStores = new Set<string>();

    for (const candidate of sortedByPrice) {
      if (!seenStores.has(candidate.store_domain)) {
        seenStores.add(candidate.store_domain);
        uniqueByStore.push(candidate);
      } else {
        extras.push(candidate);
      }
    }

    const combined = [...uniqueByStore, ...extras].slice(0, 9);
    return finalizeSortedResults(combined);
  } catch {
    return null;
  }
}

/* ============================================================================
 * SIMULADOR INTELIGENTE DE 6 RESULTADOS REALISTAS (FALLBACK SIN SERPER_API_KEY)
 * ========================================================================== */

interface SimulatedCategoryPreset {
  anchorPriceArs: number;
  vertical: StoreVertical;
  storeDomains: string[];
  images: string[];
  formatTitle: (cleanQuery: string, storeName: string, idx: number) => string;
}

function deterministicHash(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function roundRetailArsPrice(rawAmount: number): number {
  if (rawAmount >= 500000) {
    return Math.round(rawAmount / 1000) * 1000 - 1;
  }
  return Math.max(4999, Math.round(rawAmount / 100) * 100 - 1);
}

function detectSimulatedPreset(rawQuery: string): SimulatedCategoryPreset {
  const norm = normalizeQueryText(rawQuery);

  // 1. Smartphones / iPhone / Galaxy
  if (/\b(iphone|samsung|galaxy|celular|motorola|xiaomi|redmi|pixel)\b/.test(norm)) {
    const isIphone16 = /iphone\s*16/.test(norm);
    const isIphone15 = /iphone\s*15/.test(norm);
    return {
      anchorPriceArs: isIphone16 ? 1549999 : isIphone15 ? 1329999 : 949999,
      vertical: "Tecnología",
      storeDomains: [
        "mercadolibre.com.ar",
        "fravega.com",
        "cetrogar.com.ar",
        "compragamer.com",
        "oncity.com",
        "amazon.com",
      ],
      images: [
        "https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80",
      ],
      formatTitle: (q, _store, idx) => {
        const specs = [
          "128GB 5G Liberado Caja Sellada",
          "128GB Oficial Garantía 12 Meses",
          "128GB Titanio / Negro Espacial",
          "256GB Desbloqueado Envío Rápido",
          "128GB Liberado + Cuotas Sin Interés",
          "128GB Unlocked International Version",
        ];
        const hasCapacity = /\d+\s*(gb|tb)/i.test(q);
        return hasCapacity
          ? `${q} — ${specs[idx % specs.length]!.replace(/^\d+GB\s*/, "")}`
          : `${q} ${specs[idx % specs.length]}`;
      },
    };
  }

  // 2. Consolas / PlayStation / Gaming
  if (/\b(playstation|ps5|xbox|nintendo|switch|consola|joystick|dualsense)\b/.test(norm)) {
    return {
      anchorPriceArs: /\b(joystick|dualsense)\b/.test(norm) ? 134999 : 989999,
      vertical: "Tecnología",
      storeDomains: [
        "compragamer.com",
        "mercadolibre.com.ar",
        "fravega.com",
        "cetrogar.com.ar",
        "store.sony.com.ar",
        "amazon.com",
      ],
      images: [
        "https://images.unsplash.com/photo-1606813907291-d86efa9b94db?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1607853202273-797f1c22a38e?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1592155931584-901ac15763e3?auto=format&fit=crop&w=800&q=80",
      ],
      formatTitle: (q, _store, idx) => {
        const editions = [
          "Edición Slim 1TB SSD + Control DualSense",
          "Slim Digital 1TB Garantía Oficial",
          "Standard 1TB Lectora Blu-Ray 4K",
          "Pack 1TB + Joystick Inalámbrico",
          "Oficial Sellada En Stock Inmediato",
          "Slim Console 1TB Envío Internacional",
        ];
        return `${q} — ${editions[idx % editions.length]}`;
      },
    };
  }

  // 3. Monitores / Hardware / PC / Notebooks
  if (
    /\b(monitor|144hz|240hz|placa de video|rtx|ryzen|notebook|macbook|teclado|mouse|ssd|gamer)\b/.test(
      norm
    )
  ) {
    const isNotebook = /\b(notebook|macbook|laptop)\b/.test(norm);
    return {
      anchorPriceArs: isNotebook ? 1199999 : 279999,
      vertical: "Tecnología",
      storeDomains: [
        "compragamer.com",
        "mercadolibre.com.ar",
        "fravega.com",
        "cetrogar.com.ar",
        "venex.com.ar",
        "amazon.com",
      ],
      images: isNotebook
        ? [
            "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=800&q=80",
          ]
        : [
            "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1585792180666-f7347c490ee2?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1547119957-637f8679db1e?auto=format&fit=crop&w=800&q=80",
          ],
      formatTitle: (q, _store, idx) => {
        if (isNotebook) {
          const laptopSpecs = [
            "16GB RAM 512GB SSD NVMe Pantalla Full HD",
            "Core i5 / Ryzen 5 16GB SSD Garantía Oficial",
            "Ultraliviana 512GB SSD Teclado Retroiluminado",
            "15.6\" IPS Full HD Windows 11 Original",
            "16GB RAM + Envío Asegurado a Domicilio",
            "Edición Internacional 512GB SSD",
          ];
          return `${q} ${laptopSpecs[idx % laptopSpecs.length]}`;
        }
        const monitorSpecs = [
          '24" Panel IPS Full HD 1ms FreeSync / G-Sync',
          '24" FHD Bordes Ultrafinos HDMI + DisplayPort',
          '27" IPS 1ms HDR10 Soporte Regulable',
          '24" Gamer Antirreflejo Baja Luz Azul',
          'Full HD Tiempo de Respuesta 1ms Oficial',
          '27" QHD Fast IPS Gaming Display',
        ];
        return `${q} ${monitorSpecs[idx % monitorSpecs.length]}`;
      },
    };
  }

  // 4. Calzado / Zapatillas / Nike / Running / Deportes
  if (
    /\b(zapatilla|zapatillas|running|nike|adidas|puma|air max|pegasus|botines|calzado|campera|remera)\b/.test(
      norm
    )
  ) {
    return {
      anchorPriceArs: 169999,
      vertical: "Moda/Deportes",
      storeDomains: [
        "nike.com.ar",
        "mercadolibre.com.ar",
        "dexter.com.ar",
        "moov.com.ar",
        "solodeportes.com.ar",
        "amazon.com",
      ],
      images: [
        "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80",
      ],
      formatTitle: (q, storeName, idx) => {
        const variants = [
          "Amortiguación React Espuma Ligera Unisex",
          "Originales Tienda Oficial Todos los Talles",
          "Entrenamiento & Asfalto Suela Antideslizante",
          "Edición Urbana Malla Respirable",
          "Colección Nueva Temporada Cambios Gratis",
          "Importadas Original Box Direct",
        ];
        const prefix =
          !/nike/i.test(q) && storeName === "Nike" ? `Nike ${q}` : q;
        return `${prefix} — ${variants[idx % variants.length]}`;
      },
    };
  }

  // 5. Cafeteras / Air Fryer / Pequeños y Grandes Electrodomésticos
  if (
    /\b(cafetera|express|espresso|nespresso|air fryer|freidora|heladera|lavarropas|microondas|aspiradora|aire acondicionado|philips|oster)\b/.test(
      norm
    )
  ) {
    const isCoffee = /\b(cafetera|express|espresso|nespresso)\b/.test(norm);
    const isLargeAppliance = /\b(heladera|lavarropas|aire acondicionado)\b/.test(
      norm
    );
    return {
      anchorPriceArs: isLargeAppliance ? 789999 : isCoffee ? 229999 : 194999,
      vertical: "Electro",
      storeDomains: [
        "mercadolibre.com.ar",
        "fravega.com",
        "cetrogar.com.ar",
        "oncity.com",
        "carrefour.com.ar",
        "amazon.com",
      ],
      images: isCoffee
        ? [
            "https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80",
          ]
        : [
            "https://images.unsplash.com/photo-1585515320310-259814833e62?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=800&q=80",
          ],
      formatTitle: (q, _store, idx) => {
        if (isCoffee) {
          const coffeeSpecs = [
            "Bomba Italiana 20 Bares + Espumador de Leche Inox",
            "Automática Café Molido y Cápsulas 1.5L",
            "Acero Inoxidable Doble Boquilla Barista",
            "Panel Táctil Digital Calienta Tazas",
            "1350W Alta Presión Garantía Oficial",
            "Barista Pro Espresso Machine 220V",
          ];
          return `${q} ${coffeeSpecs[idx % coffeeSpecs.length]}`;
        }
        const electroSpecs = [
          "Digital XL Control de Temperatura 220V",
          "Acero Inoxidable Eficiencia Energética A+",
          "Capacidad Familiar Timer Automático Oficial",
          "Tecnología Inverter Bajo Consumo Garantía",
          "Edición Hogar Envío Gratis a Todo el País",
          "Modelo Internacional Premium Kitchen",
        ];
        return `${q} — ${electroSpecs[idx % electroSpecs.length]}`;
      },
    };
  }

  // 6. Audio / Auriculares / Parlantes
  if (/\b(auriculares|airpods|sony|jbl|parlante|barra de sonido|bluetooth)\b/.test(norm)) {
    return {
      anchorPriceArs: 249999,
      vertical: "Tecnología",
      storeDomains: [
        "mercadolibre.com.ar",
        "fravega.com",
        "cetrogar.com.ar",
        "compragamer.com",
        "store.sony.com.ar",
        "amazon.com",
      ],
      images: [
        "https://images.unsplash.com/photo-1618366712010-f4ae9c647dcb?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80",
      ],
      formatTitle: (q, _store, idx) => {
        const audioSpecs = [
          "Inalámbricos Cancelación Activa de Ruido ANC",
          "Bluetooth 5.3 Batería 35hs Carga Rápida USB-C",
          "Hi-Res Audio Estuche de Carga Original",
          "Sonido Envolvente Micrófono Dual Integrado",
          "Garantía Oficial 12 Meses Caja Sellada",
          "Wireless Noise Cancelling Global Edition",
        ];
        return `${q} — ${audioSpecs[idx % audioSpecs.length]}`;
      },
    };
  }

  // 7. Default universal adaptado a cualquier búsqueda libre (incluyendo las 6 tiendas insignia)
  const inferredVertical = inferProductVertical(rawQuery, "");
  return {
    anchorPriceArs: 289999,
    vertical: inferredVertical,
    storeDomains: [
      "mercadolibre.com.ar",
      "fravega.com",
      "cetrogar.com.ar",
      "compragamer.com",
      "nike.com.ar",
      "amazon.com",
    ],
    images: [
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80",
    ],
    formatTitle: (q, storeName, idx) => {
      const suffixes = [
        "Nuevo Original — Envío Full Rápido",
        "Garantía Oficial 12 Meses En Stock",
        "Edición Completa Cuotas Sin Interés",
        "Precio Especial Contado / Transferencia",
        `Selección Oficial ${storeName}`,
        "Envío Internacional Directo a Domicilio",
      ];
      return `${q} — ${suffixes[idx % suffixes.length]}`;
    },
  };
}

export function buildSimulatedSearchResults(
  rawQuery: string
): SearchProductItem[] {
  const cleanQuery = toTitleCaseQuery(rawQuery);
  const preset = detectSimulatedPreset(rawQuery);
  const queryHash = deterministicHash(normalizeQueryText(rawQuery));

  // Rotar sutilmente qué tienda tiene el mejor precio según el producto buscado para máximo realismo
  const priceMultipliers = [0.91, 0.95, 0.99, 1.03, 1.08, 1.14];
  const domainCount = preset.storeDomains.length;
  const rotatedDomains = preset.storeDomains.map(
    (_, idx) => preset.storeDomains[(idx + (queryHash % domainCount)) % domainCount]!
  );

  const rawItems: Omit<SearchProductItem, "badge" | "is_cheapest">[] =
    rotatedDomains.map((domain, idx) => {
      const dirEntry = findStoreInDirectory(domain);
      const storeName = dirEntry?.name ?? domain;
      const storeUrl = dirEntry
        ? dirEntry.buildSearchUrl(rawQuery)
        : `https://${domain}`;

      const itemHash = deterministicHash(`${rawQuery}:${domain}`);
      const jitter = ((itemHash % 7) - 3) * 0.005;
      const factor = (priceMultipliers[idx] ?? 1) + jitter;
      const price = roundRetailArsPrice(preset.anchorPriceArs * factor);

      const imageUrl =
        preset.images[(idx + (queryHash % preset.images.length)) % preset.images.length] ??
        null;

      const deliveryInfo =
        dirEntry?.defaultPerks[0] ?? "Envío a todo el país";
      const installmentsInfo =
        dirEntry?.defaultPerks[1] ?? "Cuotas disponibles";

      return {
        id: `srch-${domain.replace(/[^a-z0-9]/g, "")}-${itemHash % 100000}`,
        title: preset.formatTitle(cleanQuery, storeName, idx),
        price,
        currency: "ARS",
        image_url: imageUrl,
        store_domain: domain,
        store_name: storeName,
        url: storeUrl,
        is_live_price: false,
        delivery_info: deliveryInfo,
        installments_info: installmentsInfo,
        vertical: dirEntry?.vertical ?? preset.vertical,
      };
    });

  return finalizeSortedResults(rawItems);
}

/**
 * Busca productos por texto libre en múltiples tiendas:
 * 1) Si `SERPER_API_KEY` está configurada, consulta Google Shopping (`gl: "ar"`, `hl: "es"`).
 * 2) Si no hay `SERPER_API_KEY` (o falla), consulta catálogos públicos en vivo (VTEX + Frávega).
 * 3) Si no se obtienen al menos 2 precios verificados en vivo, devuelve 6 resultados de referencia
 *    marcados honestamente con `is_live_price: false` y `source: "simulated"`.
 * Todos los resultados vienen ordenados de menor a mayor precio con el badge "Más barato encontrado".
 */
export async function searchProductsMultiStore(
  rawQuery: string
): Promise<SearchProductsResponse> {
  const query = rawQuery.trim();
  const vertical = inferProductVertical(query, "");
  const serperKey = readCleanSerperKey();

  if (serperKey) {
    const liveResults = await fetchSerperShoppingProducts(
      serperKey,
      query,
      vertical
    );
    if (liveResults && liveResults.length > 0) {
      return {
        query,
        source: "serper",
        vertical,
        results: liveResults,
      };
    }
  }

  try {
    const catalogComparison = await searchProductAcrossStores({
      title: query,
      currency: "ARS",
    });
    const liveOffers = catalogComparison.offers.filter(
      (offer) => offer.isLiveVerified && offer.price > 0
    );

    if (liveOffers.length >= 2) {
      const mappedLive: Omit<SearchProductItem, "badge" | "is_cheapest">[] =
        liveOffers.map((offer) => ({
          id: offer.id,
          title: offer.title,
          price: offer.price,
          currency: offer.currency,
          image_url: offer.imageUrl,
          store_domain: offer.storeDomain,
          store_name: offer.storeName,
          url: offer.url,
          is_live_price: true,
          delivery_info: offer.shippingInfo,
          installments_info: offer.installmentsInfo,
          vertical: offer.vertical,
        }));

      return {
        query,
        source: "live_catalog",
        vertical: catalogComparison.vertical || vertical,
        results: finalizeSortedResults(mappedLive),
      };
    }
  } catch {
    // Continúa hacia el modo referencia si los catálogos públicos exceden timeout
  }

  return {
    query,
    source: "simulated",
    vertical,
    results: buildSimulatedSearchResults(query),
  };
}
