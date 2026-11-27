"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  RefreshCw,
  Scale,
  Sparkles,
  Store,
  TrendingDown,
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
import type { StoreOffer } from "@/lib/store-search";
import { buildGoUrl } from "@/lib/affiliates";
import { cn } from "@/lib/utils";

interface PriceHistoryDialogProps {
  product: WishlistProduct | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isComparingStores?: boolean;
  onSearchOtherStores?: (product: WishlistProduct) => void;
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

  if (!product) return null;

  const stats = getPriceStats(product.priceHistory);
  const discount = calculateDiscountPercentage(
    product.currentPrice,
    product.previousPrice
  );
  const verdict = getPriceVerdict(product);
  const faviconUrl = getStoreFaviconUrl(product.productUrl);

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
    </div>
  );

  const bodyContent = (
    <div className="space-y-4">
      {/* KPI Stats */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border bg-muted/35 p-3">
          <p className="text-[11px] font-medium text-muted-foreground">
            Mínimo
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

      {/* Featured Section: Comparativa automática en otras tiendas */}
      <div className="space-y-3 rounded-xl border bg-card/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="size-4 text-primary" />
            <h3 className="text-sm font-semibold">
              Comparativa automática en otras tiendas
            </h3>
            {product.comparisonSource && (
              <Badge variant="secondary" className="text-[10px]">
                {product.comparisonSource === "serper"
                  ? "Google Shopping"
                  : "Catálogo en vivo"}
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
              {isComparingStores ? "Buscando..." : "Actualizar"}
            </Button>
          )}
        </div>

        {isComparingStores && !product.comparedOffers ? (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-lg" />
            ))}
          </div>
        ) : product.comparedOffers && product.comparedOffers.length > 0 ? (
          <div className="space-y-2">
            {product.comparedOffers.map((offer, index) => (
              <ComparedOfferRow
                key={offer.id}
                offer={offer}
                isFirst={index === 0}
                parentProduct={product}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-6 text-center px-4">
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
                  : "Buscar en otras tiendas"}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const actionButtons = (
    <>
      <Button
        variant="outline"
        onClick={() => onOpenChange(false)}
        className="sm:w-auto"
      >
        Cerrar
      </Button>
      <a
        href={buildGoUrl(product.id, product.productUrl)}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(buttonVariants({ variant: "default" }), "gap-1.5")}
      >
        Ir a {product.store} ({formatPrice(product.currentPrice, product.currency)})
        <ExternalLink className="size-3.5" />
      </a>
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          {headerBadges}
          <DialogTitle className="pr-6 leading-snug">
            {product.name}
          </DialogTitle>
          <DialogDescription>
            Evolución verificada de precios y comparativa multi-tienda ·
            Actualizado {product.lastCheckedLabel.toLowerCase()}
          </DialogDescription>
        </DialogHeader>

        {bodyContent}

        <DialogFooter>{actionButtons}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ComparedOfferRow({
  offer,
  isFirst,
  parentProduct,
}: {
  offer: StoreOffer;
  isFirst: boolean;
  parentProduct: WishlistProduct;
}) {
  const [iconError, setIconError] = useState(false);
  const sameCurrency = offer.currency === parentProduct.currency;
  const priceDiff = parentProduct.currentPrice - offer.price;
  const isCheaper = sameCurrency && priceDiff > 0;
  const isMoreExpensive = sameCurrency && priceDiff < 0;
  const diffPercent =
    sameCurrency && parentProduct.currentPrice > 0
      ? Math.round((Math.abs(priceDiff) / parentProduct.currentPrice) * 100)
      : 0;

  const favicon = getStoreFaviconByDomain(offer.storeDomain);
  const goOfferHref = buildGoUrl(parentProduct.id, offer.url, {
    isExternalOffer: true,
  });

  return (
    <div
      className={cn(
        "flex flex-col gap-2.5 rounded-lg border p-3 transition-colors sm:flex-row sm:items-center sm:justify-between",
        isCheaper && isFirst
          ? "border-emerald-500/35 bg-emerald-500/8"
          : "bg-background/60 hover:bg-muted/40"
      )}
    >
      {/* Store Logo + Name + Savings */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-background">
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
            <Store className="size-4 text-muted-foreground" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-semibold">
              {offer.storeName}
            </span>
            {offer.matchKind === "exact_model" ? (
              <Badge
                variant="secondary"
                className="h-4 border border-emerald-500/25 bg-emerald-500/10 px-1.5 text-[10px] text-emerald-700 dark:text-emerald-300"
              >
                Mismo modelo
              </Badge>
            ) : (
              <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                Similar
              </Badge>
            )}
            {isCheaper && isFirst && (
              <Badge className="h-4 bg-emerald-600 px-1.5 text-[10px] text-white">
                Mejor precio
              </Badge>
            )}
          </div>
          <p
            className="mt-0.5 line-clamp-1 text-xs text-muted-foreground"
            title={offer.title}
          >
            {offer.title}
          </p>
        </div>
      </div>

      {/* Price + Delta + Outbound Affiliate CTA */}
      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <div className="text-left sm:text-right">
          <p className="text-sm font-bold tabular-nums sm:text-base">
            {formatPrice(offer.price, offer.currency)}
          </p>
          {isCheaper ? (
            <p className="text-[11px] font-medium text-emerald-600 tabular-nums dark:text-emerald-400">
              Ahorrás {formatPrice(priceDiff, offer.currency)} (-{diffPercent}%)
            </p>
          ) : isMoreExpensive ? (
            <p className="text-[11px] text-muted-foreground tabular-nums">
              +{formatPrice(Math.abs(priceDiff), offer.currency)} más caro (+
              {diffPercent}%)
            </p>
          ) : sameCurrency ? (
            <p className="text-[11px] text-muted-foreground">Mismo precio</p>
          ) : (
            <p className="text-[11px] text-muted-foreground">{offer.currency}</p>
          )}
        </div>

        <a
          href={goOfferHref}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({
              variant: isCheaper && isFirst ? "default" : "outline",
              size: "sm",
            }),
            "shrink-0 gap-1"
          )}
        >
          Ir a esta oferta
          <ExternalLink className="size-3" />
        </a>
      </div>
    </div>
  );
}
