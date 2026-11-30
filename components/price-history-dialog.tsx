"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Info,
  RefreshCw,
  Scale,
  Sparkles,
  Store,
  TrendingDown,
  Truck,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { InteractivePriceChart } from "@/components/price-area-chart";
import {
  calculateDiscountPercentage,
  formatPrice,
  getPriceStats,
  getPriceVerdict,
  getStoreFaviconByDomain,
  getStoreFaviconUrl,
  type WishlistProduct,
} from "@/lib/wishlist";
import type { OfferMatchKind } from "@/lib/store-search";
import { findStoreInDirectory } from "@/lib/stores-directory";
import { buildGoUrl } from "@/lib/affiliates";
import { cn } from "@/lib/utils";

interface PriceHistoryDialogProps {
  product: WishlistProduct | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isComparingStores?: boolean;
  onSearchOtherStores?: (product: WishlistProduct) => void;
}

interface UnifiedComparisonRow {
  id: string;
  storeName: string;
  storeDomain: string;
  title: string;
  price: number;
  currency: string;
  url: string;
  shippingInfo: string;
  installmentsInfo: string;
  matchKind: OfferMatchKind;
  isLiveVerified: boolean;
  isSavedOrigin: boolean;
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return isMobile;
}

function buildUnifiedSortedRows(
  product: WishlistProduct
): UnifiedComparisonRow[] {
  const originDir = findStoreInDirectory(product.store);
  const originRow: UnifiedComparisonRow = {
    id: `origin-${product.id}`,
    storeName: originDir?.name ?? product.store,
    storeDomain: originDir?.domain ?? product.store,
    title: product.name,
    price: product.currentPrice,
    currency: product.currency,
    url: product.productUrl,
    shippingInfo: originDir?.defaultPerks[0] ?? "Envío según tienda",
    installmentsInfo: originDir?.defaultPerks[1] ?? "Medios de pago locales",
    matchKind: "exact_model",
    isLiveVerified: true,
    isSavedOrigin: true,
  };

  const compared = product.comparedOffers ?? [];
  if (compared.length === 0) {
    return [];
  }

  const byDomain = new Map<string, UnifiedComparisonRow>();
  byDomain.set(originRow.storeDomain.toLowerCase(), originRow);

  for (const offer of compared) {
    const domainKey = offer.storeDomain.toLowerCase();
    const existing = byDomain.get(domainKey);

    const shippingInfo =
      offer.shippingInfo ||
      offer.delivery?.split("·")[0]?.trim() ||
      "Envío disponible";
    const installmentsInfo =
      offer.installmentsInfo ||
      offer.delivery?.split("·")[1]?.trim() ||
      "Medios de pago locales";

    const candidate: UnifiedComparisonRow = {
      id: offer.id,
      storeName: offer.storeName,
      storeDomain: offer.storeDomain,
      title: offer.title,
      price: offer.price,
      currency: offer.currency,
      url: offer.url,
      shippingInfo,
      installmentsInfo,
      matchKind: offer.matchKind,
      isLiveVerified: offer.isLiveVerified ?? true,
      isSavedOrigin: false,
    };

    if (!existing) {
      byDomain.set(domainKey, candidate);
    } else if (!existing.isSavedOrigin && candidate.price < existing.price) {
      byDomain.set(domainKey, candidate);
    }
  }

  // Ordenar estrictamente de menor a mayor precio (agrupando primero la moneda del producto)
  return Array.from(byDomain.values()).sort((a, b) => {
    const aSame = a.currency === product.currency ? 0 : 1;
    const bSame = b.currency === product.currency ? 0 : 1;
    if (aSame !== bSame) return aSame - bSame;
    if (a.price !== b.price) return a.price - b.price;
    return a.isSavedOrigin ? -1 : b.isSavedOrigin ? 1 : 0;
  });
}

export function PriceHistoryDialog({
  product,
  open,
  onOpenChange,
  isComparingStores = false,
  onSearchOtherStores,
}: PriceHistoryDialogProps) {
  const isMobile = useIsMobileViewport();

  // Si se abre el modal y el producto aún no tiene ofertas comparadas, buscarlas automáticamente
  useEffect(() => {
    if (
      open &&
      product &&
      !product.comparedOffers &&
      !isComparingStores &&
      onSearchOtherStores
    ) {
      onSearchOtherStores(product);
    }
  }, [open, product, isComparingStores, onSearchOtherStores]);

  const sortedComparisonRows = useMemo(
    () => (product ? buildUnifiedSortedRows(product) : []),
    [product]
  );

  if (!product) return null;

  const stats = getPriceStats(product.priceHistory);
  const discount = calculateDiscountPercentage(
    product.currentPrice,
    product.previousPrice
  );
  const verdict = getPriceVerdict(product);
  const faviconUrl = getStoreFaviconUrl(product.productUrl);

  // Mapa del precio más barato por cada moneda presente en la tabla
  const cheapestByCurrency = new Map<string, number>();
  for (const row of sortedComparisonRows) {
    const prevMin = cheapestByCurrency.get(row.currency);
    if (prevMin === undefined || row.price < prevMin) {
      cheapestByCurrency.set(row.currency, row.price);
    }
  }

  const bestOverallRow = sortedComparisonRows[0] ?? null;

  const headerBadges = (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="secondary" className="gap-1.5">
        {faviconUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={faviconUrl}
            alt=""
            className="size-3.5 rounded-xs"
            loading="lazy"
          />
        )}
        {product.store}
      </Badge>
      {discount > 0 && (
        <Badge className="bg-emerald-600 text-white hover:bg-emerald-600/90">
          <TrendingDown className="size-3" />-{discount}%
        </Badge>
      )}
      {sortedComparisonRows.length > 1 && (
        <Badge variant="outline" className="gap-1 text-[11px]">
          <Scale className="size-3 text-primary" />
          {sortedComparisonRows.length} tiendas comparadas
        </Badge>
      )}
    </div>
  );

  const bodyContent = (
    <div className="space-y-4">
      {/* KPI Stats */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border bg-muted/35 p-3">
          <p className="text-[11px] font-medium text-muted-foreground">
            Mínimo histórico
          </p>
          <p className="mt-0.5 text-sm font-semibold text-emerald-600 tabular-nums sm:text-base dark:text-emerald-400">
            {formatPrice(stats.lowest, product.currency)}
          </p>
        </div>
        <div className="rounded-xl border bg-muted/35 p-3">
          <p className="text-[11px] font-medium text-muted-foreground">
            Promedio
          </p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums sm:text-base">
            {formatPrice(stats.average, product.currency)}
          </p>
        </div>
        <div className="rounded-xl border bg-muted/35 p-3">
          <p className="text-[11px] font-medium text-muted-foreground">
            Máximo
          </p>
          <p className="mt-0.5 text-sm font-semibold text-muted-foreground tabular-nums sm:text-base">
            {formatPrice(stats.highest, product.currency)}
          </p>
        </div>
      </div>

      {/* Interactive SVG Area Chart */}
      <InteractivePriceChart
        history={product.priceHistory}
        currency={product.currency}
        kind={verdict.kind}
      />

      {/* Smart Buying Verdict Banner */}
      <div
        className={cn(
          "flex items-start gap-3 rounded-xl border p-3.5 text-xs sm:text-sm",
          (verdict.kind === "historic_low" || verdict.kind === "good_moment") &&
            "border-emerald-500/30 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100",
          verdict.kind === "inflated" &&
            "border-amber-500/35 bg-amber-500/10 text-amber-950 dark:text-amber-100",
          (verdict.kind === "fair_price" || verdict.kind === "tracking") &&
            "border-border bg-muted/40 text-foreground"
        )}
      >
        {verdict.kind === "historic_low" ? (
          <Sparkles className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : verdict.kind === "good_moment" ? (
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : verdict.kind === "inflated" ? (
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
        ) : (
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        )}
        <div className="space-y-0.5">
          <p className="font-semibold">{verdict.label}</p>
          <p className="text-xs leading-relaxed opacity-85">
            {verdict.explanation}
          </p>
        </div>
      </div>

      {/* Tabla Comparativa Completa Multi-Tienda (Ordenada de menor a mayor precio) */}
      <div className="space-y-3 rounded-xl border bg-card/75 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Scale className="size-4 text-primary" />
            <h3 className="text-sm font-semibold">
              Tabla comparativa multi-tienda
            </h3>
            {sortedComparisonRows.length > 0 && (
              <Badge
                variant="secondary"
                className="text-[10px] font-medium tabular-nums"
              >
                Menor a mayor · {sortedComparisonRows.length} tiendas
              </Badge>
            )}
            {product.comparisonSource && (
              <Badge variant="outline" className="text-[10px]">
                {product.comparisonSource === "serper_hybrid" ||
                product.comparisonSource === "serper"
                  ? "Shopping + Dominios"
                  : "Catálogo + Rubro"}
              </Badge>
            )}
          </div>

          {onSearchOtherStores && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={isComparingStores}
              onClick={() => onSearchOtherStores(product)}
              className="gap-1 text-xs text-muted-foreground"
            >
              <RefreshCw
                className={cn("size-3", isComparingStores && "animate-spin")}
              />
              {isComparingStores ? "Rastreando tiendas..." : "Actualizar cruce"}
            </Button>
          )}
        </div>

        {isComparingStores && sortedComparisonRows.length === 0 ? (
          <div className="space-y-2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-lg" />
            ))}
          </div>
        ) : sortedComparisonRows.length > 0 ? (
          <>
            {/* Vista Tabla Completa en Desktop / Tablet */}
            <div className="hidden overflow-x-auto rounded-xl border bg-background/80 sm:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b bg-muted/45 text-[11px] font-semibold text-muted-foreground">
                    <th className="py-2.5 pr-2 pl-3">Tienda</th>
                    <th className="px-2.5 py-2.5 text-right">Precio final</th>
                    <th className="px-2.5 py-2.5 text-right">
                      Dif. vs más barato
                    </th>
                    <th className="px-2.5 py-2.5">Envío / Cuotas detectadas</th>
                    <th className="py-2.5 pr-3 pl-2 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {sortedComparisonRows.map((row, index) => {
                    const cheapest =
                      cheapestByCurrency.get(row.currency) ?? row.price;
                    return (
                      <DesktopComparisonTableRow
                        key={row.id}
                        row={row}
                        rank={index + 1}
                        cheapestPrice={cheapest}
                        parentProductId={product.id}
                      />
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Vista Tarjetas Compactas en Mobile (<640px) */}
            <div className="space-y-2 sm:hidden">
              {sortedComparisonRows.map((row, index) => {
                const cheapest =
                  cheapestByCurrency.get(row.currency) ?? row.price;
                return (
                  <MobileComparisonCardRow
                    key={row.id}
                    row={row}
                    rank={index + 1}
                    cheapestPrice={cheapest}
                    parentProductId={product.id}
                  />
                );
              })}
            </div>

            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Precios ordenados de menor a mayor. Las ofertas marcadas como{" "}
              <strong className="font-medium text-foreground">En vivo</strong>{" "}
              provienen de catálogos verificados en tiempo real;{" "}
              <strong className="font-medium text-foreground">
                Ref. rubro
              </strong>{" "}
              estima el valor de mercado y abre la búsqueda exacta en esa tienda.
            </p>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-6 text-center">
            <Store className="size-5 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">
              {product.comparedOffers
                ? "No encontramos stock activo de un producto equivalente en las demás tiendas consultadas."
                : "Todavía no consultamos otras tiendas para este producto."}
            </p>
            {onSearchOtherStores && (
              <Button
                type="button"
                variant="secondary"
                size="xs"
                onClick={() => onSearchOtherStores(product)}
              >
                {product.comparedOffers
                  ? "Reintentar búsqueda"
                  : "Buscar en +40 tiendas"}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const primaryFooterRow = bestOverallRow;
  const actionButtons = (
    <>
      <Button
        variant="outline"
        onClick={() => onOpenChange(false)}
        className="sm:w-auto"
      >
        Cerrar
      </Button>
      {primaryFooterRow && !primaryFooterRow.isSavedOrigin ? (
        <a
          href={buildGoUrl(product.id, primaryFooterRow.url, {
            isExternalOffer: true,
          })}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: "default" }), "gap-1.5")}
        >
          Mejor oferta: {primaryFooterRow.storeName} (
          {formatPrice(primaryFooterRow.price, primaryFooterRow.currency)})
          <ExternalLink className="size-3.5" />
        </a>
      ) : (
        <a
          href={buildGoUrl(product.id, product.productUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: "default" }), "gap-1.5")}
        >
          Comprar en {product.store} (
          {formatPrice(product.currentPrice, product.currency)})
          <ExternalLink className="size-3.5" />
        </a>
      )}
    </>
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          className="max-h-[92vh] overflow-y-auto rounded-t-2xl p-0"
        >
          <SheetHeader className="space-y-2 border-b px-4 pt-5 pb-3 text-left">
            {headerBadges}
            <SheetTitle className="pr-8 leading-snug">
              {product.name}
            </SheetTitle>
            <SheetDescription>
              Actualizado {product.lastCheckedLabel.toLowerCase()}
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 py-2">{bodyContent}</div>
          <SheetFooter className="border-t bg-muted/40 p-4">
            {actionButtons}
          </SheetFooter>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          {headerBadges}
          <DialogTitle className="pr-6 leading-snug">
            {product.name}
          </DialogTitle>
          <DialogDescription>
            Evolución verificada de precios y cruce masivo multi-tienda ·
            Actualizado {product.lastCheckedLabel.toLowerCase()}
          </DialogDescription>
        </DialogHeader>

        {bodyContent}

        <DialogFooter>{actionButtons}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StoreIdentityCell({
  row,
  rank,
  isCheapest,
}: {
  row: UnifiedComparisonRow;
  rank: number;
  isCheapest: boolean;
}) {
  const [iconError, setIconError] = useState(false);
  const favicon = getStoreFaviconByDomain(row.storeDomain);

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold tabular-nums",
          isCheapest
            ? "bg-emerald-600 text-white"
            : "bg-muted text-muted-foreground"
        )}
      >
        {rank}
      </span>

      <div className="flex size-7 shrink-0 items-center justify-center rounded-md border bg-background">
        {!iconError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={favicon}
            alt=""
            className="size-4 rounded-xs"
            loading="lazy"
            onError={() => setIconError(true)}
          />
        ) : (
          <Store className="size-3.5 text-muted-foreground" />
        )}
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="truncate text-xs font-semibold text-foreground sm:text-[13px]">
            {row.storeName}
          </span>
          {row.isSavedOrigin && (
            <Badge
              variant="secondary"
              className="h-4 border border-primary/25 bg-primary/10 px-1.5 text-[9px] font-semibold text-primary"
            >
              Tu link
            </Badge>
          )}
          {!row.isSavedOrigin &&
            (row.isLiveVerified ? (
              <Badge
                variant="secondary"
                className="h-4 border border-emerald-500/25 bg-emerald-500/10 px-1.5 text-[9px] text-emerald-700 dark:text-emerald-300"
              >
                En vivo
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="h-4 px-1.5 text-[9px] text-muted-foreground"
              >
                Ref. rubro
              </Badge>
            ))}
        </div>
        <p
          className="line-clamp-1 max-w-[200px] text-[11px] text-muted-foreground"
          title={row.title}
        >
          {row.storeDomain}
        </p>
      </div>
    </div>
  );
}

function DesktopComparisonTableRow({
  row,
  rank,
  cheapestPrice,
  parentProductId,
}: {
  row: UnifiedComparisonRow;
  rank: number;
  cheapestPrice: number;
  parentProductId: string;
}) {
  const diffAmount = Math.max(0, row.price - cheapestPrice);
  const diffPercent =
    cheapestPrice > 0 ? Math.round((diffAmount / cheapestPrice) * 100) : 0;
  const isCheapest = diffAmount === 0;

  const goHref = buildGoUrl(parentProductId, row.url, {
    isExternalOffer: !row.isSavedOrigin,
  });

  return (
    <tr
      className={cn(
        "transition-colors",
        isCheapest
          ? "bg-emerald-500/[0.07] hover:bg-emerald-500/[0.11]"
          : "hover:bg-muted/35"
      )}
    >
      <td className="py-2.5 pr-2 pl-3 align-middle">
        <StoreIdentityCell row={row} rank={rank} isCheapest={isCheapest} />
      </td>

      <td className="px-2.5 py-2.5 text-right align-middle whitespace-nowrap">
        <span
          className={cn(
            "text-sm font-bold tabular-nums",
            isCheapest && "text-emerald-700 dark:text-emerald-300"
          )}
        >
          {formatPrice(row.price, row.currency)}
        </span>
      </td>

      <td className="px-2.5 py-2.5 text-right align-middle whitespace-nowrap">
        {isCheapest ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
            <Award className="size-3" />
            Más barato ($0 · 0%)
          </span>
        ) : (
          <div className="flex flex-col items-end tabular-nums">
            <span className="text-xs font-medium text-muted-foreground">
              +{formatPrice(diffAmount, row.currency)}
            </span>
            <span className="text-[10px] text-amber-700 dark:text-amber-400">
              +{diffPercent}% vs #1
            </span>
          </div>
        )}
      </td>

      <td className="px-2.5 py-2.5 align-middle">
        <div className="flex flex-col gap-0.5 text-[11px]">
          <span className="inline-flex items-center gap-1 font-medium text-foreground/90">
            <Truck className="size-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="line-clamp-1">{row.shippingInfo}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <CreditCard className="size-3 shrink-0" />
            <span className="line-clamp-1">{row.installmentsInfo}</span>
          </span>
        </div>
      </td>

      <td className="py-2.5 pr-3 pl-2 text-right align-middle whitespace-nowrap">
        <a
          href={goHref}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({
              variant: isCheapest ? "default" : "outline",
              size: "xs",
            }),
            "gap-1 font-semibold"
          )}
        >
          Comprar acá
          <ExternalLink className="size-3" />
        </a>
      </td>
    </tr>
  );
}

function MobileComparisonCardRow({
  row,
  rank,
  cheapestPrice,
  parentProductId,
}: {
  row: UnifiedComparisonRow;
  rank: number;
  cheapestPrice: number;
  parentProductId: string;
}) {
  const diffAmount = Math.max(0, row.price - cheapestPrice);
  const diffPercent =
    cheapestPrice > 0 ? Math.round((diffAmount / cheapestPrice) * 100) : 0;
  const isCheapest = diffAmount === 0;

  const goHref = buildGoUrl(parentProductId, row.url, {
    isExternalOffer: !row.isSavedOrigin,
  });

  return (
    <div
      className={cn(
        "flex flex-col gap-2.5 rounded-xl border p-3",
        isCheapest
          ? "border-emerald-500/40 bg-emerald-500/[0.08]"
          : "bg-background/75"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <StoreIdentityCell row={row} rank={rank} isCheapest={isCheapest} />
        <div className="text-right tabular-nums">
          <p
            className={cn(
              "text-sm font-bold",
              isCheapest && "text-emerald-700 dark:text-emerald-300"
            )}
          >
            {formatPrice(row.price, row.currency)}
          </p>
          {isCheapest ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
              Más barato ($0 · 0%)
            </span>
          ) : (
            <p className="text-[10px] text-muted-foreground">
              +{formatPrice(diffAmount, row.currency)} (+{diffPercent}%)
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
        <div className="min-w-0 space-y-0.5 text-[11px]">
          <p className="flex items-center gap-1 truncate text-foreground/90">
            <Truck className="size-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="truncate">{row.shippingInfo}</span>
          </p>
          <p className="flex items-center gap-1 truncate text-muted-foreground">
            <CreditCard className="size-3 shrink-0" />
            <span className="truncate">{row.installmentsInfo}</span>
          </p>
        </div>

        <a
          href={goHref}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({
              variant: isCheapest ? "default" : "outline",
              size: "xs",
            }),
            "shrink-0 gap-1 font-semibold"
          )}
        >
          Comprar acá
          <ExternalLink className="size-3" />
        </a>
      </div>
    </div>
  );
}
