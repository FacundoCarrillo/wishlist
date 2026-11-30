"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Gift,
  HeartHandshake,
  Lock,
  LockOpen,
  MessageCircle,
  Package,
  Scale,
  Sparkles,
  TrendingDown,
  Users,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";
import { PriceHistoryDialog } from "@/components/price-history-dialog";
import {
  GiftClaimDialog,
  type ConfirmGiftClaimInput,
} from "@/components/gift-claim-dialog";
import {
  calculateDiscountPercentage,
  formatPrice,
  getStoreFaviconUrl,
  MOCK_WISHLIST_PRODUCTS,
  type WishlistProduct,
} from "@/lib/wishlist";
import {
  fetchSharedListClaimsFromCloud,
  fetchUnlockedShippingAddressFromCloud,
  insertSharedListClaimInCloud,
  loadLocalWishlistState,
  saveLocalWishlistState,
} from "@/lib/wishlist-storage";
import {
  buildWhatsAppShareUrl,
  computeItemGiftStatus,
  computeListGiftProgress,
  getCoverThemeMeta,
  getEventCountdownInfo,
  getEventTypeMeta,
  isGroupGiftRecommended,
  type EventCountdownInfo,
  type GiftClaimRecord,
} from "@/lib/event-lists";
import type { SharedWishlistItem, SharedWishlistPayload } from "@/lib/share-lists";
import type { StoreComparisonResult, StoreOffer } from "@/lib/store-search";
import { createClient } from "@/lib/supabase/client";
import { buildGoUrl } from "@/lib/affiliates";
import { celebrateGiftReserved } from "@/lib/confetti";
import { cn } from "@/lib/utils";

interface SharedListViewProps {
  slug: string;
  payload: SharedWishlistPayload;
  initialClaims?: GiftClaimRecord[];
  isCloudBacked?: boolean;
}

export function SharedListView({
  slug,
  payload,
  initialClaims = [],
  isCloudBacked = false,
}: SharedListViewProps) {
  const [claims, setClaims] = useState<GiftClaimRecord[]>(initialClaims);
  const [myClaimedItemIds, setMyClaimedItemIds] = useState<string[]>([]);
  const [unlockedAddress, setUnlockedAddress] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [countdown, setCountdown] = useState<EventCountdownInfo | null>(null);
  const [currentShareUrl, setCurrentShareUrl] = useState("");

  // Modal de reserva / vaquita
  const [claimDialogItem, setClaimDialogItem] =
    useState<SharedWishlistItem | null>(null);
  const [claimDialogMode, setClaimDialogMode] = useState<"full" | "group">(
    "full"
  );

  // Comparador multi-tienda en vivo para invitados (sin cuenta)
  const [compareProductId, setCompareProductId] = useState<string | null>(null);
  const [comparedOffersByItem, setComparedOffersByItem] = useState<
    Record<string, { offers: StoreOffer[]; source: "serper_hybrid" | "live_and_rubro" }>
  >({});
  const [comparingItemIds, setComparingItemIds] = useState<string[]>([]);

  const localClaimsKey = `precioradar_claims_v2_${slug}`;
  const mySessionClaimsKey = `precioradar_my_claims_v2_${slug}`;

  const eventMeta = getEventTypeMeta(payload.et);
  const themeMeta = getCoverThemeMeta(payload.ct);
  const hasProtectedAddress = Boolean(payload.ha || payload.sa);
  const hasGuestContributed = myClaimedItemIds.length > 0;

  // Hidratar URL actual, cuenta regresiva, reservas locales y refrescar desde Supabase
  useEffect(() => {
    let active = true;

    async function hydrateGuestState() {
      await Promise.resolve();
      if (!active) return;

      setCurrentShareUrl(window.location.href);
      setCountdown(getEventCountdownInfo(payload.ed, new Date()));

      let sessionMine: string[] = [];
      try {
        const rawMine = window.localStorage.getItem(mySessionClaimsKey);
        if (rawMine) {
          const parsed = JSON.parse(rawMine) as unknown;
          if (Array.isArray(parsed)) {
            sessionMine = parsed.filter(
              (x): x is string => typeof x === "string"
            );
            setMyClaimedItemIds(sessionMine);
          }
        }
      } catch {
        // Ignorar
      }

      try {
        const rawLocal = window.localStorage.getItem(localClaimsKey);
        if (rawLocal) {
          const parsed = JSON.parse(rawLocal) as unknown;
          if (Array.isArray(parsed)) {
            setClaims((prev) => {
              const existingIds = new Set(prev.map((c) => c.id));
              const extra = (parsed as GiftClaimRecord[]).filter(
                (c) => !existingIds.has(c.id)
              );
              return [...prev, ...extra];
            });
          }
        }
      } catch {
        // Ignorar
      }

      if (isCloudBacked) {
        try {
          const supabase = createClient();
          const freshClaims = await fetchSharedListClaimsFromCloud(
            supabase,
            slug
          );
          if (active && freshClaims) {
            setClaims(freshClaims);
          }
          if (sessionMine.length > 0 && payload.ha) {
            const addr = await fetchUnlockedShippingAddressFromCloud(
              supabase,
              slug
            );
            if (active && addr) {
              setUnlockedAddress(addr);
            }
          }
        } catch {
          // Modo local activo
        }
      } else if (sessionMine.length > 0 && payload.sa) {
        setUnlockedAddress(payload.sa);
      }
    }

    void hydrateGuestState();
    return () => {
      active = false;
    };
  }, [
    slug,
    payload.ed,
    payload.ha,
    payload.sa,
    isCloudBacked,
    localClaimsKey,
    mySessionClaimsKey,
  ]);

  const progress = useMemo(
    () =>
      computeListGiftProgress(
        payload.items.map((item) => ({ id: item.i, price: item.p })),
        claims
      ),
    [payload.items, claims]
  );

  const handleConfirmClaim = useCallback(
    async (input: ConfirmGiftClaimInput) => {
      if (!claimDialogItem) return;

      let savedRecord: GiftClaimRecord | null = null;

      if (isCloudBacked) {
        const supabase = createClient();
        savedRecord = await insertSharedListClaimInCloud(supabase, {
          slug,
          itemId: claimDialogItem.i,
          claimType: input.claimType,
          guestName: input.guestName,
          guestMessage: input.guestMessage || null,
          contributionAmount: input.contributionAmount,
          currency: claimDialogItem.c,
          isAnonymous: Boolean(payload.sm || input.isAnonymous),
        });
      }

      const finalRecord: GiftClaimRecord = savedRecord ?? {
        id: `local-claim-${Date.now()}`,
        itemId: claimDialogItem.i,
        claimType: input.claimType,
        guestName: input.guestName,
        guestMessage: input.guestMessage || null,
        contributionAmount: input.contributionAmount,
        currency: claimDialogItem.c,
        isAnonymous: Boolean(payload.sm || input.isAnonymous),
        createdAt: new Date().toISOString(),
      };

      setClaims((prev) => {
        const next = [...prev, finalRecord];
        try {
          window.localStorage.setItem(localClaimsKey, JSON.stringify(next));
        } catch {
          // Ignorar
        }
        return next;
      });

      setMyClaimedItemIds((prev) => {
        const next = Array.from(new Set([...prev, claimDialogItem.i]));
        try {
          window.localStorage.setItem(mySessionClaimsKey, JSON.stringify(next));
        } catch {
          // Ignorar
        }
        return next;
      });

      // Desbloquear dirección de envío si la lista tiene una configurada
      if (payload.ha && isCloudBacked) {
        try {
          const supabase = createClient();
          const addr = await fetchUnlockedShippingAddressFromCloud(
            supabase,
            slug
          );
          if (addr) setUnlockedAddress(addr);
        } catch {
          // Ignorar
        }
      } else if (payload.sa) {
        setUnlockedAddress(payload.sa);
      }

      celebrateGiftReserved();
      toast.success(
        input.claimType === "full"
          ? "🎉 ¡Gracias! Reservaste este regalo"
          : "🎉 ¡Sumaste tu aporte al regalo grupal!",
        { description: claimDialogItem.n }
      );
    },
    [
      claimDialogItem,
      isCloudBacked,
      slug,
      payload.sm,
      payload.ha,
      payload.sa,
      localClaimsKey,
      mySessionClaimsKey,
    ]
  );

  const searchOtherStoresForSharedItem = useCallback(
    async (prod: WishlistProduct) => {
      setComparingItemIds((prev) =>
        prev.includes(prod.id) ? prev : [...prev, prod.id]
      );
      try {
        const response = await fetch("/api/compare-stores", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: prod.name,
            currentUrl: prod.productUrl,
            currency: prod.currency,
            currentPrice: prod.currentPrice,
          }),
        });
        if (!response.ok) return;
        const result = (await response.json()) as StoreComparisonResult;
        setComparedOffersByItem((prev) => ({
          ...prev,
          [prod.id]: { offers: result.offers, source: result.source },
        }));
      } catch {
        // Ignorar errores de red
      } finally {
        setComparingItemIds((prev) => prev.filter((id) => id !== prod.id));
      }
    },
    []
  );

  const activeComparedProduct: WishlistProduct | null = useMemo(() => {
    if (!compareProductId) return null;
    const found = payload.items.find((i) => i.i === compareProductId);
    if (!found) return null;
    const cached = comparedOffersByItem[found.i];
    return {
      id: found.i,
      name: found.n,
      store: found.s,
      category: eventMeta.shortLabel,
      collection: payload.t,
      comparedOffers: cached?.offers,
      comparisonSource: cached?.source,
      imageUrl: found.m,
      productUrl: found.u,
      currency: found.c,
      currentPrice: found.p,
      previousPrice: found.o || found.p,
      lastCheckedLabel: "Verificado",
      priceHistory: [
        ...(found.o && found.o !== found.p
          ? [{ date: "Antes", price: found.o }]
          : []),
        { date: "Hoy", price: found.p },
      ],
    };
  }, [compareProductId, payload.items, payload.t, comparedOffersByItem, eventMeta.shortLabel]);

  function handleImportToMyRadar() {
    const local = loadLocalWishlistState(MOCK_WISHLIST_PRODUCTS);
    const existingUrls = new Set(local.products.map((p) => p.productUrl));

    const imported: WishlistProduct[] = payload.items
      .filter((item) => !existingUrls.has(item.u))
      .map((item, idx) => ({
        id: item.i || `imported-${Date.now()}-${idx}`,
        name: item.n,
        store: item.s,
        category: "Lista importada",
        collection: payload.t,
        imageUrl: item.m,
        productUrl: item.u,
        currency: item.c,
        currentPrice: item.p,
        previousPrice: item.o || item.p,
        lastCheckedLabel: "Compartido",
        priceHistory: [{ date: "Hoy", price: item.p }],
      }));

    const nextCollections = Array.from(
      new Set([...local.collections, payload.t])
    );
    saveLocalWishlistState(
      [...imported, ...local.products],
      nextCollections,
      local.collectionConfigs
    );

    toast.success(`Lista «${payload.t}» guardada en tu PrecioRadar`, {
      description:
        imported.length > 0
          ? `Se sumaron ${imported.length} productos nuevos.`
          : "Ya tenías todos estos productos en tu radar.",
    });
  }

  async function handleCopyShareLink() {
    const url = currentShareUrl || window.location.href;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedLink(true);
    toast.success("Enlace de la lista copiado");
    window.setTimeout(() => setCopiedLink(false), 2200);
  }

  async function handleCopyUnlockedAddress() {
    if (!unlockedAddress) return;
    await navigator.clipboard.writeText(unlockedAddress).catch(() => {});
    setCopiedAddress(true);
    toast.success("Dirección de envío copiada");
    window.setTimeout(() => setCopiedAddress(false), 2200);
  }

  const whatsAppShareHref = buildWhatsAppShareUrl({
    title: payload.t,
    shareUrl: currentShareUrl || `https://mi-wishlist-nine.vercel.app/lista/${slug}`,
    eventType: payload.et,
    welcomeMessage: payload.wm,
    itemCount: payload.items.length,
  });

  const activeClaimStatus = claimDialogItem
    ? computeItemGiftStatus(claimDialogItem.i, claimDialogItem.p, claims)
    : null;

  return (
    <div className="flex flex-1 flex-col bg-background text-foreground">
      {/* Guest Header — No Account Required */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Sparkles className="size-4" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-tight leading-none sm:text-base">
                PrecioRadar
              </span>
              <span className="mt-0.5 text-[11px] text-muted-foreground">
                Lista de Regalos · Sin registro
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleImportToMyRadar}
              className="hidden gap-1.5 text-xs sm:inline-flex"
            >
              <Download className="size-3.5" />
              Clonar a mi Radar
            </Button>
            <ThemeToggle />
            <Link
              href="/"
              className={cn(
                buttonVariants({ variant: "outline", size: "default" })
              )}
            >
              <ArrowLeft className="size-4" />
              <span className="hidden sm:inline">Crear mi lista</span>
              <span className="sm:hidden">Inicio</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-7 sm:px-6 sm:py-10">
        {/* 1. Thematic Event Hero Banner */}
        <section
          className={cn(
            "relative isolate overflow-hidden rounded-2xl border border-border p-6 sm:p-9",
            themeMeta.gradientClass
          )}
        >
          {payload.cb && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={payload.cb}
              alt=""
              className="pointer-events-none absolute inset-0 -z-10 size-full object-cover opacity-20"
            />
          )}

          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="secondary"
                  className={cn("border px-2.5 py-0.5 text-xs", themeMeta.badgeClass)}
                >
                  {eventMeta.emoji} {eventMeta.label}
                </Badge>

                {countdown && (
                  <Badge
                    variant="secondary"
                    className="gap-1.5 border bg-background/85 px-2.5 py-0.5 text-xs font-semibold backdrop-blur-md"
                  >
                    <Calendar className="size-3.5 text-primary" />
                    {countdown.badgeText} · {countdown.formattedDate}
                  </Badge>
                )}

                <Badge variant="secondary" className="bg-background/80 text-xs">
                  Acceso libre sin cuenta
                </Badge>
              </div>

              <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
                {payload.t}
              </h1>

              <p className="text-sm leading-relaxed text-foreground/85 sm:text-base">
                {payload.wm || eventMeta.defaultWelcome}
              </p>
            </div>

            {/* Share Buttons (WhatsApp + Copy Link) */}
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={whatsAppShareHref}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "default", size: "default" }),
                  "gap-1.5 bg-emerald-600 text-white hover:bg-emerald-600/90"
                )}
              >
                <MessageCircle className="size-4" />
                Compartir por WhatsApp
              </a>

              <Button
                variant="outline"
                size="default"
                onClick={handleCopyShareLink}
                className="gap-1.5 bg-background/85 backdrop-blur-md"
              >
                {copiedLink ? (
                  <Check className="size-4 text-emerald-600" />
                ) : (
                  <Copy className="size-4" />
                )}
                {copiedLink ? "Link copiado" : "Copiar link"}
              </Button>
            </div>
          </div>
        </section>

        {/* 2. Overall Gift Coverage Progress Bar + Protected Shipping Address */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div
            className={cn(
              "rounded-2xl border bg-card p-4 shadow-2xs sm:p-5",
              hasProtectedAddress ? "lg:col-span-7" : "lg:col-span-12"
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Gift className="size-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-sm font-bold">
                  {progress.coveredCount} de {progress.totalCount} regalos
                  cubiertos ({progress.percent}%)
                </span>
              </div>
              <span className="text-xs text-muted-foreground">
                {progress.totalCount - progress.coveredCount === 0
                  ? "🎉 ¡Lista 100% cubierta!"
                  : `${progress.totalCount - progress.coveredCount} disponibles para elegir`}
              </span>
            </div>

            <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progress.percent}%` }}
                transition={{ duration: 0.6, ease: "easeOut" }}
                className="h-full rounded-full bg-[#16A34A]"
              />
            </div>

            <p className="mt-2 text-xs text-muted-foreground">
              Elegí «🎁 Yo le compro esto» para reservar un regalo sin que nadie
              lo repita, o sumate en «🤝 Aportar para regalo grupal» en los
              regalos grandes.
            </p>
          </div>

          {hasProtectedAddress && (
            <div className="flex flex-col justify-center rounded-2xl border bg-card p-4 shadow-2xs sm:p-5 lg:col-span-5">
              {hasGuestContributed && unlockedAddress ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      <LockOpen className="size-3.5" />
                      Dirección de envío para tu regalo
                    </span>
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={handleCopyUnlockedAddress}
                      className="gap-1"
                    >
                      {copiedAddress ? (
                        <Check className="size-3 text-emerald-600" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      {copiedAddress ? "Copiada" : "Copiar"}
                    </Button>
                  </div>
                  <p className="text-xs font-medium text-foreground">
                    {unlockedAddress}
                  </p>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                    <Lock className="size-4" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold">
                      Dirección de envío protegida
                    </p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Se desbloquea automáticamente apenas reserves un regalo o
                      sumes un aporte grupal.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 3. Collaborative Gifts Grid */}
        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {payload.items.map((item) => {
            const discount = calculateDiscountPercentage(item.p, item.o);
            const faviconUrl = getStoreFaviconUrl(item.u);
            const status = computeItemGiftStatus(item.i, item.p, claims);
            const isEditorial = item.m.includes("images.unsplash.com");
            const showGroupCta =
              !status.isCovered &&
              (status.groupClaims.length > 0 ||
                isGroupGiftRecommended(item.p, item.c));

            const giverLabel = status.fullClaim
              ? payload.sm || status.fullClaim.isAnonymous
                ? "Reservado en sorpresa 🤫"
                : `Lo regala ${status.fullClaim.guestName}`
              : status.groupClaims.length > 0
                ? payload.sm
                  ? `${status.groupClaims.length} invitados sumados 🤫`
                  : `Aportaron: ${status.groupClaims
                      .map((c) => (c.isAnonymous ? "Sorpresa" : c.guestName))
                      .join(", ")}`
                : null;

            return (
              <Card
                key={item.i}
                className={cn(
                  "group relative flex flex-col justify-between pt-0 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md",
                  status.isCovered &&
                    "border-emerald-500/35 bg-emerald-500/[0.03]"
                )}
              >
                <div className="flex flex-col gap-3">
                  {/* Product Image */}
                  <div
                    className={cn(
                      "relative mx-2.5 mt-2.5 aspect-[16/10] overflow-hidden rounded-xl border border-border/60",
                      isEditorial ? "bg-muted" : "bg-white dark:bg-zinc-900/90"
                    )}
                  >
                    {item.m ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.m}
                        alt={item.n}
                        loading="lazy"
                        className={cn(
                          "size-full transition-transform duration-300 group-hover:scale-105",
                          isEditorial ? "object-cover" : "object-contain p-3",
                          status.isCovered && "opacity-75"
                        )}
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center text-muted-foreground">
                        <Package className="size-10 opacity-35" />
                      </div>
                    )}

                    <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between gap-2">
                      <Badge
                        variant="secondary"
                        className="gap-1.5 bg-background/92 text-foreground backdrop-blur-md"
                      >
                        {faviconUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={faviconUrl}
                            alt=""
                            className="size-3.5 rounded-xs"
                          />
                        )}
                        <span className="max-w-[130px] truncate">{item.s}</span>
                      </Badge>

                      {status.isCovered ? (
                        <Badge className="gap-1 bg-emerald-600 text-white">
                          <CheckCircle2 className="size-3" />
                          ¡Ya cubierto!
                        </Badge>
                      ) : discount > 0 ? (
                        <Badge className="bg-emerald-600 text-white">
                          <TrendingDown className="size-3" />-{discount}%
                        </Badge>
                      ) : null}
                    </div>
                  </div>

                  <CardHeader className="gap-1.5 py-0">
                    <CardTitle className="line-clamp-2 min-h-[2.6rem] text-sm font-semibold leading-snug sm:text-[15px]">
                      {item.n}
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="space-y-2.5 pt-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-extrabold tracking-tight tabular-nums">
                          {formatPrice(item.p, item.c)}
                        </span>
                        {item.o > item.p && (
                          <span className="text-xs text-muted-foreground line-through tabular-nums">
                            {formatPrice(item.o, item.c)}
                          </span>
                        )}
                      </div>

                      {item.q && (
                        <Badge
                          variant="secondary"
                          className="gap-1 border border-border bg-secondary font-mono text-[10px] text-foreground uppercase"
                        >
                          <CreditCard className="size-3" />
                          {item.q}
                        </Badge>
                      )}
                    </div>

                    {/* Compare Cheapest Store Button for Guests */}
                    <button
                      type="button"
                      onClick={() => setCompareProductId(item.i)}
                      className="flex w-full items-center justify-between rounded-xl border bg-muted/35 px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors hover:bg-muted/65"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Scale className="size-3 text-primary" />
                        Comparar en qué tienda está más barato
                      </span>
                      <span className="font-semibold text-primary">Ver →</span>
                    </button>

                    {/* Covered Banner OR Group Vaquita Progress */}
                    {status.isCovered ? (
                      <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3 py-2 text-xs">
                        <p className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-200">
                          <CheckCircle2 className="size-3.5 shrink-0" />
                          ¡Ya cubierto / Reservado!
                        </p>
                        {giverLabel && (
                          <p className="mt-0.5 text-[11px] text-emerald-900/85 dark:text-emerald-200/85">
                            {giverLabel}
                          </p>
                        )}
                        {status.fullClaim?.guestMessage && !payload.sm && (
                          <p className="mt-1 italic text-[11px] text-muted-foreground">
                            «{status.fullClaim.guestMessage}»
                          </p>
                        )}
                      </div>
                    ) : status.groupClaims.length > 0 ? (
                      <div className="space-y-1.5 rounded-xl border border-[#FF4F00]/35 bg-[#FF4F00]/[0.06] p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#FF4F00] uppercase tabular-nums">
                            <Users className="size-3.5" />
                            VAQUITA ({status.progressPercent}%)
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                            Faltan {formatPrice(status.remainingAmount, item.c)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                          <div
                            style={{ width: `${status.progressPercent}%` }}
                            className="h-full rounded-full bg-[#FF4F00] transition-all"
                          />
                        </div>
                        {giverLabel && (
                          <p className="line-clamp-1 text-[11px] text-muted-foreground">
                            {giverLabel}
                          </p>
                        )}
                      </div>
                    ) : null}
                  </CardContent>
                </div>

                <CardFooter className="mt-1 flex-col gap-2">
                  {!status.isCovered ? (
                    <>
                      <div className="flex w-full gap-2">
                        {status.groupClaims.length === 0 && (
                          <Button
                            variant="default"
                            size="default"
                            onClick={() => {
                              setClaimDialogItem(item);
                              setClaimDialogMode("full");
                            }}
                            className="flex-1 gap-1.5 font-semibold"
                          >
                            🎁 Yo le compro esto
                          </Button>
                        )}

                        {showGroupCta && (
                          <Button
                            variant={
                              status.groupClaims.length > 0
                                ? "default"
                                : "secondary"
                            }
                            size="default"
                            onClick={() => {
                              setClaimDialogItem(item);
                              setClaimDialogMode("group");
                            }}
                            className={cn(
                              "gap-1.5",
                              status.groupClaims.length > 0 ? "flex-1" : "px-3"
                            )}
                            title="Aportar para regalo grupal (vaquita)"
                          >
                            <HeartHandshake className="size-4" />
                            {status.groupClaims.length > 0
                              ? "Sumarme a la vaquita"
                              : "Regalo grupal"}
                          </Button>
                        )}
                      </div>

                      <a
                        href={buildGoUrl(item.i, item.u)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "w-full gap-1.5 text-xs"
                        )}
                      >
                        Ir a {item.s} ({formatPrice(item.p, item.c)})
                        <ExternalLink className="size-3" />
                      </a>
                    </>
                  ) : (
                    <a
                      href={buildGoUrl(item.i, item.u)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        buttonVariants({ variant: "outline", size: "default" }),
                        "w-full gap-1.5"
                      )}
                    >
                      Ver producto en {item.s}
                      <ExternalLink className="size-3.5" />
                    </a>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </section>
      </main>

      {/* Modal de Reserva ("🎁 Yo le compro esto") y Vaquita Grupal */}
      <GiftClaimDialog
        open={claimDialogItem !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setClaimDialogItem(null);
        }}
        item={claimDialogItem}
        status={activeClaimStatus}
        initialMode={claimDialogMode}
        defaultSurpriseMode={Boolean(payload.sm)}
        unlockedAddress={unlockedAddress}
        onConfirm={handleConfirmClaim}
      />

      {/* Comparador Multi-Tienda para Invitados */}
      <PriceHistoryDialog
        product={activeComparedProduct}
        open={compareProductId !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setCompareProductId(null);
        }}
        isComparingStores={
          compareProductId !== null &&
          comparingItemIds.includes(compareProductId)
        }
        onSearchOtherStores={searchOtherStoresForSharedItem}
      />
    </div>
  );
}
