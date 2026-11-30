import { findStoreInDirectory } from "@/lib/stores-directory";
import type { WishlistProduct } from "@/lib/wishlist";

export type WishlistEventType =
  | "personal"
  | "cumpleanos"
  | "casamiento"
  | "baby_shower"
  | "amigo_invisible"
  | "navidad_reyes"
  | "regalo_especial";

export type CoverThemeId =
  | "aurora"
  | "celebration"
  | "wedding"
  | "baby"
  | "secret_santa"
  | "holidays"
  | "special";

export interface CollectionEventConfig {
  eventType: WishlistEventType;
  coverTheme: CoverThemeId;
  customBannerUrl?: string;
  eventDate?: string; // YYYY-MM-DD
  welcomeMessage?: string;
  shippingAddress?: string;
  surpriseMode?: boolean;
}

export interface EventTypeMeta {
  id: WishlistEventType;
  label: string;
  shortLabel: string;
  emoji: string;
  defaultCover: CoverThemeId;
  defaultWelcome: string;
  description: string;
}

export const EVENT_TYPES_CATALOG: EventTypeMeta[] = [
  {
    id: "personal",
    label: "Personal",
    shortLabel: "Personal",
    emoji: "✨",
    defaultCover: "aurora",
    defaultWelcome:
      "Acá guardo las cosas que vengo siguiendo para comprar al mejor precio.",
    description: "Seguimiento personal de compras, tecnología, moda u hogar.",
  },
  {
    id: "cumpleanos",
    label: "Cumpleaños",
    shortLabel: "Cumpleaños",
    emoji: "🎂",
    defaultCover: "celebration",
    defaultWelcome:
      "¡Hola! Si querés regalarme algo para mi cumple, acá tenés ideas de todos los precios 🎈",
    description: "Compartí ideas de todos los presupuestos sin repetir regalos.",
  },
  {
    id: "casamiento",
    label: "Casamiento / Lista de Bodas",
    shortLabel: "Casamiento",
    emoji: "💍",
    defaultCover: "wedding",
    defaultWelcome:
      "¡Nos casamos! Gracias por acompañarnos en esta etapa. Acá dejamos nuestra lista para armar nuestro hogar ✨",
    description: "Ideal para regalos del hogar y aportes grupales (vaquita).",
  },
  {
    id: "baby_shower",
    label: "Baby Shower",
    shortLabel: "Baby Shower",
    emoji: "🍼",
    defaultCover: "baby",
    defaultWelcome:
      "¡Qué alegría esperar al bebé con ustedes! Acá anotamos lo que más vamos a necesitar 🧸",
    description: "Paseo, cuarto del bebé y esenciales coordinados en familia.",
  },
  {
    id: "amigo_invisible",
    label: "Amigo Invisible",
    shortLabel: "Amigo Invisible",
    emoji: "🎭",
    defaultCover: "secret_santa",
    defaultWelcome:
      "¡Acá dejo mis pistas e ideas dentro del presupuesto para mi Amigo Invisible! 🤫",
    description: "Modo sorpresa anónimo ideal para intercambios de grupo.",
  },
  {
    id: "navidad_reyes",
    label: "Navidad / Reyes",
    shortLabel: "Navidad / Reyes",
    emoji: "🎄",
    defaultCover: "holidays",
    defaultWelcome:
      "¡Mi cartita digital para estas fiestas! Podés reservar un regalo o sumarte entre varios 🎁",
    description: "Lista navideña familiar con comparación automática de precios.",
  },
  {
    id: "regalo_especial",
    label: "Regalo para alguien especial",
    shortLabel: "Regalo Especial",
    emoji: "💝",
    defaultCover: "special",
    defaultWelcome:
      "Armamos esta lista colaborativa para hacerle un regalo increíble entre todos ✨",
    description: "Organizá un regalo grupal sorpresa para un amigo o familiar.",
  },
];

export interface CoverThemeMeta {
  id: CoverThemeId;
  name: string;
  gradientClass: string;
  badgeClass: string;
  glowClass: string;
}

export const COVER_THEMES_CATALOG: CoverThemeMeta[] = [
  {
    id: "aurora",
    name: "Esmeralda Técnico",
    gradientClass: "bg-card border-l-4 border-l-[#16A34A]",
    badgeClass:
      "border-[#16A34A]/35 bg-[#16A34A]/10 text-[#16A34A] font-mono uppercase tracking-wider",
    glowClass: "bg-[#16A34A]",
  },
  {
    id: "celebration",
    name: "Naranja Internacional",
    gradientClass: "bg-card border-l-4 border-l-[#FF4F00]",
    badgeClass:
      "border-[#FF4F00]/35 bg-[#FF4F00]/10 text-[#FF4F00] font-mono uppercase tracking-wider",
    glowClass: "bg-[#FF4F00]",
  },
  {
    id: "wedding",
    name: "Marfil Editorial",
    gradientClass: "bg-card border-l-4 border-l-zinc-900 dark:border-l-zinc-100",
    badgeClass:
      "border-border bg-secondary text-foreground font-mono uppercase tracking-wider",
    glowClass: "bg-foreground",
  },
  {
    id: "baby",
    name: "Gris Suave",
    gradientClass: "bg-card border-l-4 border-l-zinc-500",
    badgeClass:
      "border-border bg-secondary text-foreground font-mono uppercase tracking-wider",
    glowClass: "bg-zinc-500",
  },
  {
    id: "secret_santa",
    name: "Monocromo Alto Contraste",
    gradientClass: "bg-secondary border-l-4 border-l-[#FF4F00]",
    badgeClass:
      "border-foreground/20 bg-background text-foreground font-mono uppercase tracking-wider",
    glowClass: "bg-foreground",
  },
  {
    id: "holidays",
    name: "Verde Señal",
    gradientClass: "bg-card border-l-4 border-l-[#16A34A]",
    badgeClass:
      "border-[#16A34A]/35 bg-[#16A34A]/10 text-[#16A34A] font-mono uppercase tracking-wider",
    glowClass: "bg-[#16A34A]",
  },
  {
    id: "special",
    name: "Acento Naranja",
    gradientClass: "bg-card border-l-4 border-l-[#FF4F00]",
    badgeClass:
      "border-[#FF4F00]/35 bg-[#FF4F00]/10 text-[#FF4F00] font-mono uppercase tracking-wider",
    glowClass: "bg-[#FF4F00]",
  },
];

export function getEventTypeMeta(type?: string | null): EventTypeMeta {
  return (
    EVENT_TYPES_CATALOG.find((e) => e.id === type) ?? EVENT_TYPES_CATALOG[0]!
  );
}

export function getCoverThemeMeta(theme?: string | null): CoverThemeMeta {
  return (
    COVER_THEMES_CATALOG.find((c) => c.id === theme) ?? COVER_THEMES_CATALOG[0]!
  );
}

export interface EventCountdownInfo {
  daysLeft: number;
  formattedDate: string;
  badgeText: string;
  isPast: boolean;
  isToday: boolean;
}

export function getEventCountdownInfo(
  eventDateStr?: string | null,
  referenceNow?: Date
): EventCountdownInfo | null {
  if (!eventDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(eventDateStr)) {
    return null;
  }

  const [y, m, d] = eventDateStr.split("-").map(Number);
  if (!y || !m || !d) return null;

  const targetLocal = new Date(y, m - 1, d, 0, 0, 0, 0);
  if (Number.isNaN(targetLocal.getTime())) return null;

  const now = referenceNow ?? new Date();
  const todayLocal = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0
  );

  const diffDays = Math.round(
    (targetLocal.getTime() - todayLocal.getTime()) / (1000 * 60 * 60 * 24)
  );

  const formattedDate = new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(targetLocal);

  if (diffDays === 0) {
    return {
      daysLeft: 0,
      formattedDate,
      badgeText: "🎉 ¡Es hoy!",
      isPast: false,
      isToday: true,
    };
  }

  if (diffDays === 1) {
    return {
      daysLeft: 1,
      formattedDate,
      badgeText: "⏳ ¡Falta 1 día!",
      isPast: false,
      isToday: false,
    };
  }

  if (diffDays > 1) {
    return {
      daysLeft: diffDays,
      formattedDate,
      badgeText: `⏳ Faltan ${diffDays} días`,
      isPast: false,
      isToday: false,
    };
  }

  return {
    daysLeft: diffDays,
    formattedDate,
    badgeText: `Evento hace ${Math.abs(diffDays)} días`,
    isPast: true,
    isToday: false,
  };
}

export interface GiftClaimRecord {
  id: string;
  itemId: string;
  claimType: "full" | "group";
  guestName: string;
  guestMessage: string | null;
  contributionAmount: number | null;
  currency: string;
  isAnonymous: boolean;
  createdAt: string;
}

export interface ItemGiftStatus {
  isCovered: boolean;
  fullClaim: GiftClaimRecord | null;
  groupClaims: GiftClaimRecord[];
  totalContributed: number;
  remainingAmount: number;
  progressPercent: number;
}

export function computeItemGiftStatus(
  itemId: string,
  itemPrice: number,
  allClaims: GiftClaimRecord[]
): ItemGiftStatus {
  const itemClaims = allClaims.filter((c) => c.itemId === itemId);
  const fullClaim = itemClaims.find((c) => c.claimType === "full") ?? null;
  const groupClaims = itemClaims.filter((c) => c.claimType === "group");

  const totalContributed = groupClaims.reduce(
    (acc, c) => acc + (Number(c.contributionAmount) || 0),
    0
  );

  if (fullClaim) {
    return {
      isCovered: true,
      fullClaim,
      groupClaims,
      totalContributed: itemPrice,
      remainingAmount: 0,
      progressPercent: 100,
    };
  }

  const safePrice = Math.max(1, itemPrice);
  const remainingAmount = Math.max(0, itemPrice - totalContributed);
  const isCovered = totalContributed >= safePrice;
  const progressPercent = Math.min(
    100,
    Math.round((totalContributed / safePrice) * 100)
  );

  return {
    isCovered,
    fullClaim: null,
    groupClaims,
    totalContributed,
    remainingAmount,
    progressPercent,
  };
}

export function computeListGiftProgress(
  items: Array<{ id: string; price: number }>,
  allClaims: GiftClaimRecord[]
): {
  coveredCount: number;
  totalCount: number;
  percent: number;
} {
  const totalCount = items.length;
  if (totalCount === 0) {
    return { coveredCount: 0, totalCount: 0, percent: 0 };
  }

  let coveredCount = 0;
  for (const item of items) {
    if (computeItemGiftStatus(item.id, item.price, allClaims).isCovered) {
      coveredCount += 1;
    }
  }

  return {
    coveredCount,
    totalCount,
    percent: Math.round((coveredCount / totalCount) * 100),
  };
}

export function isGroupGiftRecommended(
  price: number,
  currency: string
): boolean {
  if (currency.toUpperCase() === "USD") {
    return price >= 80;
  }
  return price >= 85000;
}

/**
 * Detecta si la tienda original o alguna de las ofertas comparadas ofrece cuotas sin interés.
 */
export function detectInstallmentsBadge(
  product: Pick<WishlistProduct, "store" | "comparedOffers">
): string | null {
  for (const offer of product.comparedOffers ?? []) {
    if (/sin\s*inter[eé]s|s\/inter[eé]s/i.test(offer.installmentsInfo)) {
      return offer.installmentsInfo;
    }
  }

  const dir = findStoreInDirectory(product.store);
  if (dir) {
    for (const perk of dir.defaultPerks) {
      if (/cuotas/i.test(perk)) {
        return perk;
      }
    }
  }

  return null;
}

export function buildWhatsAppShareUrl(params: {
  title: string;
  shareUrl: string;
  eventType?: WishlistEventType;
  welcomeMessage?: string;
  itemCount: number;
}): string {
  const meta = getEventTypeMeta(params.eventType);
  const intro = params.welcomeMessage?.trim()
    ? params.welcomeMessage.trim()
    : meta.defaultWelcome;

  const lines = [
    `${meta.emoji} *${params.title}*`,
    intro,
    "",
    `🎁 Mirá las ${params.itemCount} ideas de regalo, compará en qué tienda está más barato y reservá el tuyo sin necesitar cuenta:`,
    params.shareUrl,
  ];

  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildWhatsAppPriceAlertUrl(params: {
  phone?: string | null;
  productName: string;
  currentPriceFormatted: string;
  targetPriceFormatted?: string | null;
  installmentsBadge?: string | null;
  goUrl: string;
}): string {
  const cleanDigits = (params.phone ?? "").replace(/\D/g, "");
  const lines = [
    `🔔 *Alerta PrecioRadar activada*`,
    `Producto: *${params.productName}*`,
    `Precio hoy: ${params.currentPriceFormatted}`,
    ...(params.targetPriceFormatted
      ? [`Meta objetivo: ${params.targetPriceFormatted}`]
      : []),
    ...(params.installmentsBadge
      ? [`Financiación detectada: 💳 ${params.installmentsBadge}`]
      : []),
    `Ver oferta: ${params.goUrl}`,
  ];

  const encoded = encodeURIComponent(lines.join("\n"));
  return cleanDigits.length >= 8
    ? `https://wa.me/${cleanDigits}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}
