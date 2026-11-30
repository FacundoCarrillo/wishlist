"use client";

import { useState } from "react";
import {
  Award,
  Check,
  CreditCard,
  ExternalLink,
  Plus,
  Search,
  Sparkles,
  Store,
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice, getStoreFaviconByDomain } from "@/lib/wishlist";
import type { StoreComparisonResult, StoreOffer } from "@/lib/store-search";
import { cn } from "@/lib/utils";

interface DirectSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  query: string;
  isLoading: boolean;
  result: StoreComparisonResult | null;
  targetCollection: string;
  onAddOfferToWishlist: (
    selectedOffer: StoreOffer,
    allOffers: StoreOffer[],
    source: StoreComparisonResult["source"],
    vertical: string
  ) => void;
}

export function DirectSearchDialog({
  open,
  onOpenChange,
  query,
  isLoading,
  result,
  targetCollection,
  onAddOfferToWishlist,
}: DirectSearchDialogProps) {
  const [addedIds, setAddedIds] = useState<string[]>([]);

  const offers = result?.offers ?? [];
  const cheapestPrice = offers[0]?.price ?? 0;

  function handleSelectOffer(offer: StoreOffer) {
    if (!result) return;
    onAddOfferToWishlist(offer, result.offers, result.source, result.vertical);
    setAddedIds((prev) => (prev.includes(offer.id) ? prev : [...prev, offer.id]));
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setAddedIds([]);
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5">
              <Search className="size-3 text-primary" />
              Buscador directo multi-tienda
            </Badge>
            {result?.vertical && (
              <Badge variant="outline" className="text-[11px]">
                Rubro: {result.vertical}
              </Badge>
            )}
          </div>
          <DialogTitle className="leading-snug">
            Resultados para «{query}»
          </DialogTitle>
          <DialogDescription>
            Elegí cualquier tienda para sumarlo directo a{" "}
            <strong>
              «{targetCollection === "Todas" ? "Setup" : targetCollection}»
            </strong>{" "}
            sin tener que salir de la app.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-2.5 py-2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-18 w-full rounded-xl" />
            ))}
          </div>
        ) : offers.length > 0 ? (
          <div className="space-y-2.5">
            {offers.map((offer, index) => (
              <DirectSearchOfferRow
                key={offer.id}
                offer={offer}
                rank={index + 1}
                cheapestPrice={cheapestPrice}
                isAdded={addedIds.includes(offer.id)}
                onAdd={() => handleSelectOffer(offer)}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed p-8 text-center text-xs text-muted-foreground">
            No encontramos resultados activos para «{query}». Probá con el
            modelo o marca principal.
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          {!isLoading && offers[0] && result && (
            <Button
              onClick={() => {
                handleSelectOffer(offers[0]!);
                onOpenChange(false);
              }}
              className="gap-1.5"
            >
              <Sparkles className="size-4" />
              Guardar mejor precio ({offers[0].storeName})
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DirectSearchOfferRow({
  offer,
  rank,
  cheapestPrice,
  isAdded,
  onAdd,
}: {
  offer: StoreOffer;
  rank: number;
  cheapestPrice: number;
  isAdded: boolean;
  onAdd: () => void;
}) {
  const [iconError, setIconError] = useState(false);
  const favicon = getStoreFaviconByDomain(offer.storeDomain);
  const isCheapest = rank === 1 || offer.price <= cheapestPrice;
  const diffAmount = Math.max(0, offer.price - cheapestPrice);
  const diffPct =
    cheapestPrice > 0 ? Math.round((diffAmount / cheapestPrice) * 100) : 0;

  const hasZeroInterest = /sin\s*inter[eé]s|s\/inter[eé]s/i.test(
    offer.installmentsInfo
  );

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-xl border p-3 transition-colors sm:flex-row sm:items-center sm:justify-between",
        isCheapest
          ? "border-emerald-500/40 bg-emerald-500/[0.07]"
          : "bg-card/60 hover:bg-muted/40"
      )}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <span
          className={cn(
            "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold tabular-nums",
            isCheapest
              ? "bg-emerald-600 text-white"
              : "bg-muted text-muted-foreground"
          )}
        >
          {rank}
        </span>

        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border bg-background">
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

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold sm:text-sm">
              {offer.storeName}
            </span>
            {isCheapest && (
              <Badge className="h-4 gap-0.5 bg-emerald-600 px-1.5 text-[10px] text-white">
                <Award className="size-2.5" />
                Más barato
              </Badge>
            )}
            {offer.isLiveVerified ? (
              <Badge
                variant="secondary"
                className="h-4 border border-emerald-500/25 bg-emerald-500/10 px-1.5 text-[9px] text-emerald-700 dark:text-emerald-300"
              >
                En vivo
              </Badge>
            ) : (
              <Badge variant="outline" className="h-4 px-1.5 text-[9px]">
                Ref. rubro
              </Badge>
            )}
          </div>

          <p
            className="line-clamp-1 text-xs text-foreground/85"
            title={offer.title}
          >
            {offer.title}
          </p>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Truck className="size-3 text-emerald-600 dark:text-emerald-400" />
              {offer.shippingInfo}
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1",
                hasZeroInterest && "font-medium text-foreground"
              )}
            >
              <CreditCard className="size-3" />
              {offer.installmentsInfo}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <div className="text-left tabular-nums sm:text-right">
          <p className="text-sm font-extrabold sm:text-base">
            {formatPrice(offer.price, offer.currency)}
          </p>
          {!isCheapest && (
            <p className="text-[10px] text-muted-foreground">
              +{formatPrice(diffAmount, offer.currency)} (+{diffPct}%)
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <a
            href={offer.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Abrir en ${offer.storeName}`}
            className="inline-flex size-8 items-center justify-center rounded-lg border bg-background text-muted-foreground transition-colors hover:text-foreground"
          >
            <ExternalLink className="size-3.5" />
          </a>

          <Button
            type="button"
            size="sm"
            variant={isAdded ? "secondary" : isCheapest ? "default" : "outline"}
            onClick={onAdd}
            className="shrink-0 gap-1"
          >
            {isAdded ? (
              <>
                <Check className="size-3.5 text-emerald-600" />
                Agregado
              </>
            ) : (
              <>
                <Plus className="size-3.5" />
                Agregar
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
