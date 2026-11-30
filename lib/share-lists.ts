import {
  detectInstallmentsBadge,
  type CoverThemeId,
  type WishlistEventType,
} from "@/lib/event-lists";
import type { WishlistProduct } from "@/lib/wishlist";

export interface SharedWishlistItem {
  i: string; // id
  n: string; // name
  s: string; // store
  p: number; // currentPrice
  o: number; // previousPrice
  c: string; // currency
  m: string; // imageUrl
  u: string; // productUrl
  q?: string; // installments badge (cuotas)
}

export interface SharedWishlistPayload {
  t: string; // title
  et?: WishlistEventType; // eventType
  ed?: string; // eventDate (YYYY-MM-DD)
  ct?: CoverThemeId; // coverTheme
  cb?: string; // customBannerUrl
  wm?: string; // welcomeMessage
  ha?: boolean; // hasShippingAddress
  sa?: string; // fallback shippingAddress (only used if cloud DB unavailable)
  sm?: boolean; // surpriseMode
  items: SharedWishlistItem[];
}

export function generateShareSlug(title: string): string {
  const normalized = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);

  const randomSuffix = Math.random().toString(36).slice(2, 6);
  return `${normalized || "lista-regalos"}-${randomSuffix}`;
}

export function toSharedItems(
  products: WishlistProduct[]
): SharedWishlistItem[] {
  return products.slice(0, 30).map((prod) => {
    const inst = detectInstallmentsBadge(prod);
    return {
      i: prod.id,
      n: prod.name.slice(0, 110),
      s: prod.store,
      p: prod.currentPrice,
      o: prod.previousPrice,
      c: prod.currency,
      m: prod.imageUrl,
      u: prod.productUrl,
      ...(inst ? { q: inst } : {}),
    };
  });
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlToBytes(base64Url: string): Uint8Array {
  const padded = base64Url
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(base64Url.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeSharedListSnapshot(
  payload: SharedWishlistPayload
): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodeSharedListSnapshot(
  encoded: string | undefined | null
): SharedWishlistPayload | null {
  if (!encoded || !encoded.trim()) return null;

  try {
    const bytes = base64UrlToBytes(encoded.trim());
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as unknown;
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "t" in parsed &&
      "items" in parsed &&
      Array.isArray((parsed as SharedWishlistPayload).items)
    ) {
      return parsed as SharedWishlistPayload;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Construye el código JavaScript del Bookmarklet de 1 clic para guardar
 * cualquier página de tienda en PrecioRadar desde la barra de marcadores.
 */
export function buildBookmarkletCode(origin: string): string {
  const cleanOrigin = origin.replace(/\/$/, "");
  return `javascript:(function(){window.open('${cleanOrigin}/?track='+encodeURIComponent(window.location.href),'_blank','noopener');})();`;
}
