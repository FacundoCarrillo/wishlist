"use client";

import type { FormEvent, RefObject } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  ClipboardPaste,
  Link2,
  Loader2,
  Search,
  Target,
  TrendingDown,
  X,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InstantSearchResults } from "@/components/instant-search-results";
import { LiveStoreScanner } from "@/components/live-store-scanner";
import {
  HERO_QUICK_SUGGESTIONS,
  SUPPORTED_STORES_CATALOG,
} from "@/lib/catalog-showcase";
import type {
  SearchProductItem,
  SearchProductsResponse,
} from "@/lib/product-search";
import { isLikelyUrlInput, type WishlistProduct } from "@/lib/wishlist";
import { cn } from "@/lib/utils";

interface PremiumHeroProps {
  urlInput: string;
  onUrlInputChange: (val: string) => void;
  urlInputRef: RefObject<HTMLInputElement | null>;
  isTracking: boolean;
  isSearchingProducts: boolean;
  instantSearchOpen: boolean;
  instantSearchQuery: string;
  instantSearchData: SearchProductsResponse | null;
  selectedCollection: string;
  existingProducts: WishlistProduct[];
  opportunitiesCount: number;
  targetsReachedCount: number;
  inflatedCount: number;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onPasteClipboard: () => void;
  onTryQuickSearch: (queryOrUrl: string) => void;
  onCloseInstantSearch: () => void;
  onSaveSearchItem: (
    item: SearchProductItem,
    allItems: SearchProductItem[]
  ) => void;
}

export function PremiumHero({
  urlInput,
  onUrlInputChange,
  urlInputRef,
  isTracking,
  isSearchingProducts,
  instantSearchOpen,
  instantSearchQuery,
  instantSearchData,
  selectedCollection,
  existingProducts,
  opportunitiesCount,
  targetsReachedCount,
  inflatedCount,
  onSubmit,
  onPasteClipboard,
  onTryQuickSearch,
  onCloseInstantSearch,
  onSaveSearchItem,
}: PremiumHeroProps) {
  const trimmedInput = urlInput.trim();
  const isUrlMode = trimmedInput.length > 0 && isLikelyUrlInput(trimmedInput);
  const isNameSearchMode = trimmedInput.length > 0 && !isUrlMode;
  const isBusy = isTracking || isSearchingProducts;

  return (
    <section className="relative rounded-2xl border border-border bg-card px-5 py-8 sm:px-10 sm:py-11">
      {/* Esquinas de registro técnico estilo Teenage Engineering */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 left-3 font-mono text-[10px] tracking-widest text-muted-foreground/50 select-none"
      >
        PR-01 // RADAR
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 right-3 hidden font-mono text-[10px] tracking-widest text-muted-foreground/50 select-none sm:inline"
      >
        AR · LATAM · GLOBAL
      </span>

      <div className="mx-auto flex max-w-3xl flex-col items-center pt-2 text-center">
        {/* Tira superior de telemetría en fuente monoespaciada */}
        <div className="mb-5 flex flex-wrap items-center justify-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1 font-mono text-[11px] font-medium tracking-wider uppercase tabular-nums">
            <span className="size-2 rounded-full bg-[#16A34A]" />
            <span>{SUPPORTED_STORES_CATALOG.length}+ TIENDAS EN PARALELO</span>
          </div>

          {opportunitiesCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#16A34A]/35 bg-[#16A34A]/10 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#16A34A] uppercase tabular-nums">
              <TrendingDown className="size-3.5" />
              {opportunitiesCount}{" "}
              {opportunitiesCount === 1 ? "BAJA REAL" : "BAJAS REALES"}
            </span>
          ) : null}

          {targetsReachedCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#16A34A] bg-[#16A34A] px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-white uppercase tabular-nums">
              <Target className="size-3.5" />
              {targetsReachedCount}{" "}
              {targetsReachedCount === 1 ? "META ALCANZADA" : "METAS ALCANZADAS"}
            </span>
          ) : null}

          {inflatedCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary px-2.5 py-1 font-mono text-[11px] font-medium tracking-wider text-foreground uppercase tabular-nums">
              <AlertTriangle className="size-3.5 text-[#FF4F00]" />
              {inflatedCount}{" "}
              {inflatedCount === 1 ? "PRECIO INFLADO" : "PRECIOS INFLADOS"}
            </span>
          ) : null}
        </div>

        {/* Titular Editorial de Alto Contraste (Sin gradientes de texto) */}
        <h1 className="text-3xl font-bold tracking-tight text-foreground text-balance sm:text-5xl sm:leading-[1.06]">
          Inteligencia de precios para comprar en el{" "}
          <span className="underline decoration-[#FF4F00] decoration-[3px] underline-offset-[6px]">
            momento exacto
          </span>
        </h1>

        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground text-pretty sm:text-base">
          Pegá el link de cualquier tienda o escribí el producto que buscás.
          Cruzamos precios reales entre +{SUPPORTED_STORES_CATALOG.length}{" "}
          comercios para detectar mínimos históricos y falsos descuentos.
        </p>

        {/* Barra de Comando Dual Sólida */}
        <form onSubmit={onSubmit} className="mt-7 w-full max-w-2xl">
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-background p-1.5 transition-colors focus-within:border-[#FF4F00] sm:flex-row sm:items-center">
            <div className="relative flex flex-1 items-center">
              {isUrlMode ? (
                <Link2 className="pointer-events-none absolute left-3.5 size-4 text-[#FF4F00]" />
              ) : (
                <Search
                  className={cn(
                    "pointer-events-none absolute left-3.5 size-4 transition-colors",
                    isNameSearchMode
                      ? "text-[#FF4F00]"
                      : "text-muted-foreground"
                  )}
                />
              )}

              <Input
                ref={urlInputRef}
                type="text"
                value={urlInput}
                onChange={(e) => onUrlInputChange(e.target.value)}
                placeholder="Pegá el link de un producto o escribí lo que buscás (ej. iPhone 15, Air Fryer Philips, Nike Air Max)..."
                className="h-11 border-0 bg-transparent pr-20 pl-10 text-sm shadow-none focus-visible:ring-0 sm:h-11"
                aria-label="Link del producto o término de búsqueda"
                disabled={isBusy}
              />

              <div className="absolute right-1.5 flex items-center gap-1">
                {urlInput ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => onUrlInputChange("")}
                    aria-label="Limpiar entrada"
                    disabled={isBusy}
                  >
                    <X className="size-3.5" />
                  </Button>
                ) : (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={onPasteClipboard}
                    disabled={isBusy}
                    className={cn(
                      buttonVariants({ variant: "secondary", size: "xs" }),
                      "gap-1 rounded-md font-mono text-[11px] uppercase"
                    )}
                  >
                    <ClipboardPaste className="size-3" />
                    Pegar
                  </motion.button>
                )}
              </div>
            </div>

            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={isBusy}
              className={cn(
                buttonVariants({ variant: "default", size: "lg" }),
                "h-11 shrink-0 rounded-lg px-5 font-semibold"
              )}
            >
              {isSearchingProducts ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Escaneando...
                </>
              ) : isTracking ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Extrayendo...
                </>
              ) : isUrlMode ? (
                <>
                  <BellRing className="size-4" />
                  Seguir precio
                  <ArrowRight className="size-3.5" />
                </>
              ) : (
                <>
                  <Search className="size-4" />
                  {isNameSearchMode ? "Comparar tiendas" : "Buscar o seguir"}
                  <ArrowRight className="size-3.5" />
                </>
              )}
            </motion.button>
          </div>
        </form>

        {/* Chips de Búsqueda Rápida en 1 Clic */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-xs">
          <span className="mr-1 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
            1-CLIC:
          </span>
          {HERO_QUICK_SUGGESTIONS.map((item) => {
            const isActiveChip =
              instantSearchOpen &&
              instantSearchQuery.toLowerCase() === item.query.toLowerCase();

            return (
              <motion.button
                key={item.query}
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={isBusy}
                onClick={() => onTryQuickSearch(item.query)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
                  isActiveChip
                    ? "border-[#FF4F00] bg-[#FF4F00] text-white"
                    : "border-border bg-background text-foreground hover:border-foreground/40 hover:bg-secondary"
                )}
              >
                <Search className="size-3 opacity-75" />
                <span>{item.label}</span>
              </motion.button>
            );
          })}
        </div>

        {/* Escáner de Rastreo en Vivo Secuencial */}
        <LiveStoreScanner
          active={isBusy}
          mode={isTracking ? "scrape" : "search"}
          query={instantSearchQuery || trimmedInput}
        />
      </div>

      {/* Grilla Desplegable de Resultados Instantáneos */}
      <InstantSearchResults
        open={instantSearchOpen && !isSearchingProducts}
        query={instantSearchQuery}
        isLoading={isSearchingProducts}
        data={instantSearchData}
        targetCollection={selectedCollection}
        existingProducts={existingProducts}
        onClose={onCloseInstantSearch}
        onSaveItem={onSaveSearchItem}
      />
    </section>
  );
}
