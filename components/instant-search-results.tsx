"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  Check,
  CreditCard,
  ExternalLink,
  Folder,
  Package,
  Search,
  Store,
  Truck,
  X,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AnimatedPrice } from "@/components/animated-price";
import { buildGoUrl } from "@/lib/affiliates";
import type {
  SearchProductItem,
  SearchProductsResponse,
} from "@/lib/product-search";
import {
  formatPrice,
  getStoreFaviconByDomain,
  type WishlistProduct,
} from "@/lib/wishlist";
import { cn } from "@/lib/utils";

interface InstantSearchResultsProps {
  open: boolean;
  query: string;
  isLoading: boolean;
  data: SearchProductsResponse | null;
  targetCollection: string;
  existingProducts: WishlistProduct[];
  onClose: () => void;
  onSaveItem: (
    item: SearchProductItem,
    allItems: SearchProductItem[]
  ) => void;
}

export function InstantSearchResults({
  open,
  query,
  isLoading,
  data,
  targetCollection,
  existingProducts,
  onClose,
  onSaveItem,
}: InstantSearchResultsProps) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const activeFolderLabel =
    targetCollection === "Todas" ? "Setup" : targetCollection;
  const results = data?.results ?? [];
  const cheapestItem = results[0] ?? null;

  return (
    <AnimatePresence initial={false}>
      {open ? (
        <motion.div
          key="instant-search-panel"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="relative mt-7 w-full border-t border-border pt-6 text-left"
        >
          {/* Header Editorial de Resultados */}
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {data?.source === "simulated" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#FF4F00]/40 bg-[#FF4F00]/10 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#FF4F00] uppercase">
                    <Search className="size-3" />
                    MODO REFERENCIA · PRECIOS ESTIMADOS
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#16A34A]/40 bg-[#16A34A]/10 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#16A34A] uppercase">
                    <Search className="size-3" />
                    RESULTADOS VERIFICADOS EN VIVO
                  </span>
                )}

                {!isLoading && data ? (
                  <span className="inline-flex items-center rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-muted-foreground uppercase tabular-nums">
                    {data.source === "serper"
                      ? `GOOGLE SHOPPING · ${results.length} TIENDAS`
                      : data.source === "live_catalog"
                        ? `CATÁLOGOS EN VIVO · ${results.length} TIENDAS`
                        : `ACCESOS DIRECTOS · ${results.length} TIENDAS`}
                  </span>
                ) : null}

                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                  <Folder className="size-3" />
                  DESTINO:{" "}
                  <strong className="text-foreground uppercase">
                    {activeFolderLabel}
                  </strong>
                </span>
              </div>

              <h2 className="text-base font-bold tracking-tight sm:text-lg">
                Precios para «{data?.query || query}» ordenados de menor a mayor
              </h2>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onClose}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "self-end gap-1.5 font-mono text-[11px] uppercase sm:self-auto"
              )}
            >
              <X className="size-3.5" />
              Cerrar
            </motion.button>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <InstantResultSkeleton key={idx} />
              ))}
            </div>
          ) : results.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((item, idx) => {
                const matchedSaved = existingProducts.find(
                  (p) =>
                    p.productUrl === item.url ||
                    (p.name === item.title && p.store === item.store_domain)
                );

                return (
                  <InstantResultCard
                    key={item.id}
                    item={item}
                    rank={idx + 1}
                    cheapestItem={cheapestItem}
                    savedProduct={matchedSaved ?? null}
                    onSave={() => onSaveItem(item, results)}
                  />
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border bg-background p-8 text-center text-sm text-muted-foreground">
              No encontramos resultados para «{query}». Probá con otra marca o
              modelo.
            </div>
          )}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function InstantResultCard({
  item,
  rank,
  cheapestItem,
  savedProduct,
  onSave,
}: {
  item: SearchProductItem;
  rank: number;
  cheapestItem: SearchProductItem | null;
  savedProduct: WishlistProduct | null;
  onSave: () => void;
}) {
  const [imgError, setImgError] = useState(false);
  const [faviconError, setFaviconError] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const isSaved = Boolean(savedProduct) || justSaved;
  const isCheapest =
    item.is_cheapest || item.badge === "Más barato encontrado";
  const faviconUrl = getStoreFaviconByDomain(item.store_domain);
  const isEditorialPhoto = Boolean(
    item.image_url?.includes("images.unsplash.com")
  );

  const sameCurrencyAsCheapest =
    cheapestItem && cheapestItem.currency === item.currency;
  const priceDiff =
    !isCheapest && sameCurrencyAsCheapest
      ? Math.max(0, item.price - cheapestItem.price)
      : 0;
  const diffPct =
    !isCheapest && sameCurrencyAsCheapest && cheapestItem.price > 0
      ? Math.round((priceDiff / cheapestItem.price) * 100)
      : 0;

  const goHref = savedProduct
    ? buildGoUrl(savedProduct.id, item.url)
    : buildGoUrl(item.id, item.url, { isExternalOffer: true });

  const hasZeroInterest = /sin\s*inter[eé]s|s\/inter[eé]s/i.test(
    item.installments_info
  );

  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ type: "spring", stiffness: 400, damping: 28 }}
      className={cn(
        "group relative flex h-full flex-col justify-between rounded-xl border bg-background p-3.5 transition-colors duration-150",
        isCheapest
          ? "border-[#16A34A] hover:border-[#16A34A]"
          : "border-border hover:border-[#FF4F00]/75"
      )}
    >
      <div className="flex flex-col gap-3">
        {/* Foto + Badge de Tienda Monospace + Badge Más barato */}
        <div
          className={cn(
            "relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-border",
            isEditorialPhoto ? "bg-secondary" : "bg-white dark:bg-zinc-900"
          )}
        >
          {!item.image_url || imgError ? (
            <div className="flex size-full items-center justify-center bg-secondary text-muted-foreground">
              <Package className="size-9 opacity-35" />
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.image_url}
              alt={item.title}
              loading="lazy"
              onError={() => setImgError(true)}
              className={cn(
                "size-full transition-transform duration-300 group-hover:scale-[1.03]",
                isEditorialPhoto ? "object-cover" : "object-contain p-3"
              )}
            />
          )}

          {/* Top Bar: Tienda (Monospace) + Ranking */}
          <div className="absolute top-2 right-2 left-2 flex items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] font-medium text-foreground">
              {!faviconError ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={faviconUrl}
                  alt=""
                  className="size-3.5 rounded-xs"
                  loading="lazy"
                  onError={() => setFaviconError(true)}
                />
              ) : (
                <Store className="size-3 text-muted-foreground" />
              )}
              <span className="max-w-[135px] truncate">{item.store_name}</span>
            </span>

            <span
              className={cn(
                "inline-flex h-5 items-center justify-center rounded-md px-1.5 font-mono text-[11px] font-bold tabular-nums",
                isCheapest
                  ? "bg-[#16A34A] text-white"
                  : "border border-border bg-card text-muted-foreground"
              )}
            >
              #{String(rank).padStart(2, "0")}
            </span>
          </div>

          {/* Badge Más barato encontrado */}
          {item.badge ? (
            <div className="pointer-events-none absolute bottom-2 left-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#16A34A] px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-white uppercase">
                <Award className="size-3" />
                {item.badge}
              </span>
            </div>
          ) : null}
        </div>

        {/* Dominio, Título, Odómetro y Condiciones */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
            <span className="truncate">{item.store_domain}</span>
            {isCheapest ? (
              <span className="shrink-0 font-semibold text-[#16A34A] uppercase">
                MEJOR PRECIO
              </span>
            ) : diffPct > 0 ? (
              <span className="shrink-0 tabular-nums">+{diffPct}% VS #01</span>
            ) : null}
          </div>

          <h3
            className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-foreground"
            title={item.title}
          >
            {item.title}
          </h3>

          <div className="pt-0.5">
            <div className="flex flex-wrap items-baseline gap-2">
              <AnimatedPrice
                value={item.price}
                currency={item.currency}
                className={cn(
                  "text-xl font-bold tracking-tight sm:text-2xl",
                  isCheapest ? "text-[#16A34A]" : "text-foreground"
                )}
              />
              {!item.is_live_price ? (
                <span className="rounded-sm border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
                  ESTIMADO
                </span>
              ) : null}
              {priceDiff > 0 ? (
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  +{formatPrice(priceDiff, item.currency)}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Truck className="size-3 shrink-0 text-[#16A34A]" />
              <span className="truncate">{item.delivery_info}</span>
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1",
                hasZeroInterest && "font-medium text-foreground"
              )}
            >
              <CreditCard className="size-3 shrink-0" />
              <span className="truncate">{item.installments_info}</span>
            </span>
          </div>
        </div>
      </div>

      {/* CTAs con micro-interacción táctil whileTap={{ scale: 0.97 }} */}
      <div className="mt-4 flex flex-col gap-2 pt-1 sm:flex-row">
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => {
            onSave();
            setJustSaved(true);
          }}
          className={cn(
            buttonVariants({
              variant: isSaved ? "secondary" : isCheapest ? "default" : "outline",
              size: "sm",
            }),
            "flex-1 gap-1.5 text-xs font-semibold"
          )}
        >
          {isSaved ? (
            <>
              <Check className="size-3.5 text-[#16A34A]" />
              Guardado
            </>
          ) : (
            "+ Guardar en Wishlist"
          )}
        </motion.button>

        <motion.a
          href={goHref}
          target="_blank"
          rel="noopener noreferrer"
          whileTap={{ scale: 0.97 }}
          className={cn(
            buttonVariants({
              variant: isCheapest ? "outline" : "default",
              size: "sm",
            }),
            "flex-1 gap-1.5 text-xs font-semibold"
          )}
        >
          Ver en tienda
          <ExternalLink className="size-3.5" />
        </motion.a>
      </div>
    </motion.div>
  );
}

function InstantResultSkeleton() {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-border bg-background p-3.5">
      <div className="space-y-3">
        <Skeleton className="aspect-[16/10] w-full rounded-lg" />
        <Skeleton className="h-3.5 w-24" />
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-3.5 w-44" />
      </div>
      <div className="mt-4 flex gap-2">
        <Skeleton className="h-8 flex-1 rounded-lg" />
        <Skeleton className="h-8 flex-1 rounded-lg" />
      </div>
    </div>
  );
}
