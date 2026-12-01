import { findStoreInDirectory } from "@/lib/stores-directory";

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
 * Dominios de comercios adheridos a Awin en Argentina / LATAM.
 */
const AWIN_STORE_DOMAINS = new Set([
  "fravega.com",
  "nike.com",
  "nike.com.ar",
  "adidas.com",
  "adidas.com.ar",
  "puma.com",
  "ar.puma.com",
  "samsung.com",
  "lenovo.com",
  "dafiti.com.ar",
  "despegar.com.ar",
]);

/**
 * Lee una variable de entorno ignorando valores vacíos o placeholders de ejemplo.
 */
function readCleanEnv(rawValue: string | undefined): string | null {
  const trimmed = rawValue?.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("tu_") ||
    trimmed.startsWith("re_tu_") ||
    trimmed.startsWith("genera_")
  ) {
    return null;
  }
  return trimmed;
}

/**
 * Extrae el dominio raíz limpio de una tienda (ej. "www.amazon.com" -> "amazon.com",
 * "articulo.mercadolibre.com.ar" -> "mercadolibre.com.ar").
 */
export function getCleanStoreDomain(hostname: string): string {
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

/**
 * Construye la ruta interna hacia la pasarela `/go/[id]`.
 * Si `isExternalOffer` es true, indica a `/go/[id]` que redirija a la URL de la tienda
 * comparada manteniendo la atribución de clic sobre el `productId` original.
 */
export function buildGoUrl(
  productId: string,
  fallbackUrl?: string,
  options?: { isExternalOffer?: boolean }
): string {
  const basePath = `/go/${encodeURIComponent(productId)}`;
  if (!fallbackUrl) {
    return basePath;
  }
  const suffix = options?.isExternalOffer ? "&offer=1" : "";
  return `${basePath}?url=${encodeURIComponent(fallbackUrl)}${suffix}`;
}

/**
 * Parsea un mapa opcional de Merchant IDs de Awin desde AFFILIATE_AWIN_MERCHANTS
 * (ej. "fravega.com:12345,nike.com.ar:67890").
 */
function getAwinMerchantId(storeDomain: string): string | null {
  const rawMap = readCleanEnv(process.env.AFFILIATE_AWIN_MERCHANTS);
  if (!rawMap) return null;

  for (const entry of rawMap.split(",")) {
    const [domain, mid] = entry.split(":").map((s) => s.trim());
    if (domain?.toLowerCase() === storeDomain && mid && /^\d+$/.test(mid)) {
      return mid;
    }
  }

  return null;
}

function isAwinStore(storeDomain: string): boolean {
  if (AWIN_STORE_DOMAINS.has(storeDomain)) return true;
  if (findStoreInDirectory(storeDomain)?.affiliateNetwork === "awin") {
    return true;
  }
  return getAwinMerchantId(storeDomain) !== null;
}

function isPrivateOrLocalRedirectHost(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase();
  if (
    !lower ||
    !lower.includes(".") ||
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
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Verifica si una URL externa pasada por query param pertenece a un comercio
 * verificado en nuestra allowlist, previniendo ataques de Open Redirect / Phishing.
 */
export function isTrustedStoreRedirectUrl(rawTargetUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawTargetUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }

  if (parsed.username || parsed.password) {
    return false;
  }

  if (isPrivateOrLocalRedirectHost(parsed.hostname)) {
    return false;
  }

  const lowerHost = parsed.hostname.toLowerCase();
  const storeDomain = getCleanStoreDomain(lowerHost);

  if (findStoreInDirectory(storeDomain) !== null) {
    return true;
  }

  if (
    storeDomain.startsWith("mercadolibre.") ||
    storeDomain.startsWith("mercadolivre.") ||
    storeDomain === "meli.la" ||
    storeDomain.startsWith("amazon.") ||
    lowerHost.endsWith(".mitiendanube.com") ||
    lowerHost.endsWith(".myshopify.com") ||
    storeDomain === "tiendamia.com"
  ) {
    return true;
  }

  // Permitir únicamente enlaces de fichas de Google Shopping (nunca google.com/url)
  if (
    (storeDomain === "google.com" || storeDomain === "google.com.ar") &&
    parsed.pathname.startsWith("/shopping")
  ) {
    return true;
  }

  return false;
}

/**
 * Valida la URL destino, detecta el dominio de la tienda e inyecta los parámetros
 * o envoltorios de afiliado configurados en variables de entorno:
 * - AFFILIATE_ML_TAG (Mercado Libre: matt_word y matt_tool)
 * - AFFILIATE_AMAZON_TAG (Amazon Associates: tag)
 * - AFFILIATE_AWIN_ID (Awin LATAM: Frávega, Nike, Adidas, etc.)
 * - SKIMLINKS_PUBLISHER_ID (Respaldo universal para cualquier otra tienda)
 *
 * Si las variables correspondientes están vacías, redirige limpio a la URL original sin romper el enlace.
 */
export function applyAffiliateParams(rawTargetUrl: string): {
  finalUrl: string;
  storeDomain: string;
} {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawTargetUrl);
  } catch {
    throw new Error("URL de destino inválida.");
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error("Solo se permiten redirecciones HTTP o HTTPS.");
  }

  if (
    parsedUrl.username ||
    parsedUrl.password ||
    isPrivateOrLocalRedirectHost(parsedUrl.hostname)
  ) {
    throw new Error("Host de redirección no permitido.");
  }

  const storeDomain = getCleanStoreDomain(parsedUrl.hostname);

  // 1. Mercado Libre / Mercado Livre -> AFFILIATE_ML_TAG (soporta formato "matt_word:matt_tool" o tag directo)
  if (
    storeDomain.startsWith("mercadolibre.") ||
    storeDomain.startsWith("mercadolivre.")
  ) {
    const mlTag = readCleanEnv(process.env.AFFILIATE_ML_TAG);
    if (mlTag) {
      const [rawWord, rawTool] = mlTag.split(":").map((part) => part.trim());
      const mattWord = rawWord || mlTag;
      const mattTool =
        rawTool || readCleanEnv(process.env.AFFILIATE_ML_TOOL) || mattWord;

      parsedUrl.searchParams.set("matt_word", mattWord);
      parsedUrl.searchParams.set("matt_tool", mattTool);
      return {
        finalUrl: parsedUrl.toString(),
        storeDomain,
      };
    }
  }

  // 2. Amazon Associates -> AFFILIATE_AMAZON_TAG
  if (storeDomain === "amazon.com" || storeDomain.startsWith("amazon.")) {
    const amazonTag = readCleanEnv(process.env.AFFILIATE_AMAZON_TAG);
    if (amazonTag) {
      parsedUrl.searchParams.set("tag", amazonTag);
      return {
        finalUrl: parsedUrl.toString(),
        storeDomain,
      };
    }
  }

  // 3. Awin (Frávega, Nike, Adidas y comercios adheridos en LATAM) -> AFFILIATE_AWIN_ID
  if (isAwinStore(storeDomain)) {
    const awinPublisherId = readCleanEnv(process.env.AFFILIATE_AWIN_ID);
    if (awinPublisherId) {
      const awinMerchantId = getAwinMerchantId(storeDomain);

      // Si hay Merchant ID explícito configurado, usar el deep-link oficial cread.php de Awin
      if (awinMerchantId) {
        const awinUrl = new URL("https://www.awin1.com/cread.php");
        awinUrl.searchParams.set("awinmid", awinMerchantId);
        awinUrl.searchParams.set("awinaffid", awinPublisherId);
        awinUrl.searchParams.set("ued", parsedUrl.toString());
        return {
          finalUrl: awinUrl.toString(),
          storeDomain,
        };
      }

      // Si solo está AFFILIATE_AWIN_ID, inyectar parámetros compatibles con Awin MasterTag sin romper el destino
      parsedUrl.searchParams.set("utm_source", "awin");
      parsedUrl.searchParams.set("utm_medium", "affiliate");
      parsedUrl.searchParams.set("sv1", "affiliate");
      parsedUrl.searchParams.set("sv_campaign_id", awinPublisherId);
      return {
        finalUrl: parsedUrl.toString(),
        storeDomain,
      };
    }
  }

  // 4. Respaldo universal para cualquier otra tienda -> SKIMLINKS_PUBLISHER_ID
  const skimlinksPublisherId = readCleanEnv(process.env.SKIMLINKS_PUBLISHER_ID);
  if (skimlinksPublisherId) {
    const skimUrl = new URL("https://go.redirectingat.com/");
    skimUrl.searchParams.set("id", skimlinksPublisherId);
    skimUrl.searchParams.set("url", parsedUrl.toString());
    skimUrl.searchParams.set("xs", "1");
    return {
      finalUrl: skimUrl.toString(),
      storeDomain,
    };
  }

  // 5. Sin IDs configurados: redirección 100% limpia hacia la tienda original
  return {
    finalUrl: parsedUrl.toString(),
    storeDomain,
  };
}
