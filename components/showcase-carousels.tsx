"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  CopyPlus,
  ExternalLink,
  Flame,
  FolderHeart,
  History,
  Package,
  Store,
} from "lucide-react";
import { HorizontalCarousel } from "@/components/ui/horizontal-carousel";
import { Button, buttonVariants } from "@/components/ui/button";
import { AnimatedPrice } from "@/components/animated-price";
import {
  INSPIRATION_TEMPLATES,
  SUPPORTED_STORES_CATALOG,
  type InspirationListTemplate,
} from "@/lib/catalog-showcase";
import {
  calculateDiscountPercentage,
  formatPrice,
  getStoreFaviconByDomain,
  type WishlistProduct,
} from "@/lib/wishlist";
import { buildGoUrl } from "@/lib/affiliates";
import { cn } from "@/lib/utils";

/* ============================================================================
 * 1. CARRUSEL DE TIENDAS SOPORTADAS (+45 TIENDAS CON INDICADOR SPRING layoutId)
 * ========================================================================== */

interface SupportedStoresCarouselProps {
  selectedStore: string;
  storeCounts: Map<string, number>;
  onSelectStore: (storeDomain: string) => void;
}

export function SupportedStoresCarousel({
  selectedStore,
  storeCounts,
  onSelectStore,
}: SupportedStoresCarouselProps) {
  return (
    <HorizontalCarousel
      scrollStep={420}
      title={
        <>
          <Store className="size-4 text-[#FF4F00]" />
          <span>Tiendas soportadas</span>
          <span className="rounded-md border border-border bg-secondary px-2 py-0.5 font-mono text-[11px] font-medium text-foreground uppercase tabular-nums">
            {SUPPORTED_STORES_CATALOG.length}+ COMERCIOS
          </span>
        </>
      }
      subtitle="Filtrá tu radar por comercio en 1 clic o pegá enlaces directos de cualquiera de ellos"
      action={
        selectedStore !== "Todas" ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => onSelectStore("Todas")}
            className="font-mono text-[11px] text-muted-foreground uppercase"
          >
            Ver todas
          </Button>
        ) : null
      }
    >
      {SUPPORTED_STORES_CATALOG.map((store) => {
        const isSelected = selectedStore === store.domain;
        const trackedCount = storeCounts.get(store.domain) ?? 0;

        return (
          <StoreChip
            key={store.id}
            name={store.name}
            domain={store.domain}
            category={store.category}
            count={trackedCount}
            isSelected={isSelected}
            onClick={() =>
              onSelectStore(isSelected ? "Todas" : store.domain)
            }
          />
        );
      })}
    </HorizontalCarousel>
  );
}

function StoreChip({
  name,
  domain,
  category,
  count,
  isSelected,
  onClick,
}: {
  name: string;
  domain: string;
  category: string;
  count: number;
  isSelected: boolean;
  onClick: () => void;
}) {
  const [iconErr, setIconErr] = useState(false);

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className={cn(
        "relative flex shrink-0 snap-start items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        isSelected
          ? "border-[#FF4F00] text-foreground"
          : "border-border bg-card hover:border-foreground/35"
      )}
    >
      {isSelected ? (
        <motion.span
          layoutId="supported-store-active-bg"
          transition={{ type: "spring", stiffness: 380, damping: 30 }}
          className="pointer-events-none absolute inset-0 rounded-xl bg-[#FF4F00]/[0.08]"
        />
      ) : null}

      <div className="relative flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
        {!iconErr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={getStoreFaviconByDomain(domain)}
            alt=""
            className="size-4 rounded-xs"
            loading="lazy"
            onError={() => setIconErr(true)}
          />
        ) : (
          <Store className="size-4 opacity-60" />
        )}
      </div>

      <div className="relative min-w-0 pr-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-xs font-semibold sm:text-[13px]">
            {name}
          </span>
          {count > 0 ? (
            <span
              className={cn(
                "inline-flex h-4 min-w-4 items-center justify-center rounded-sm px-1 font-mono text-[10px] font-bold tabular-nums",
                isSelected
                  ? "bg-[#FF4F00] text-white"
                  : "bg-[#16A34A]/15 text-[#16A34A]"
              )}
            >
              {count}
            </span>
          ) : null}
        </div>
        <p className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
          {category}
        </p>
      </div>
    </motion.button>
  );
}

/* ============================================================================
 * 2. CARRUSEL DE BAJADAS HISTÓRICAS & OFERTAS VERIFICADAS
 * ========================================================================== */

interface HotDealsCarouselProps {
  products: WishlistProduct[];
  onOpenHistory: (product: WishlistProduct) => void;
}

export function HotDealsCarousel({
  products,
  onOpenHistory,
}: HotDealsCarouselProps) {
  const hotDeals = products
    .map((product) => ({
      product,
      discount: calculateDiscountPercentage(
        product.currentPrice,
        product.previousPrice
      ),
    }))
    .filter((entry) => entry.discount >= 8)
    .sort((a, b) => b.discount - a.discount)
    .slice(0, 8);

  if (hotDeals.length === 0) return null;

  return (
    <HorizontalCarousel
      scrollStep={360}
      title={
        <>
          <Flame className="size-4 text-[#FF4F00]" />
          <span>Bajadas Históricas Verificadas</span>
        </>
      }
      subtitle="Descuentos reales contrastados contra registros previos de cada tienda"
    >
      {hotDeals.map(({ product, discount }) => (
        <HotDealCard
          key={`hot-${product.id}`}
          product={product}
          discount={discount}
          onOpenHistory={() => onOpenHistory(product)}
        />
      ))}
    </HorizontalCarousel>
  );
}

function HotDealCard({
  product,
  discount,
  onOpenHistory,
}: {
  product: WishlistProduct;
  discount: number;
  onOpenHistory: () => void;
}) {
  const [imgErr, setImgErr] = useState(false);
  const isEditorial = product.imageUrl.includes("images.unsplash.com");
  const savedAmount = Math.max(0, product.previousPrice - product.currentPrice);

  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ type: "spring", stiffness: 400, damping: 28 }}
      className="group relative flex w-[285px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-[#16A34A] sm:w-[305px]"
    >
      <div>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-muted-foreground">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getStoreFaviconByDomain(product.store)}
              alt=""
              className="size-3.5 rounded-xs"
              loading="lazy"
            />
            <span className="max-w-[130px] truncate">{product.store}</span>
          </span>

          <span className="inline-flex items-center rounded-md bg-[#16A34A] px-2 py-0.5 font-mono text-[11px] font-bold text-white uppercase tabular-nums">
            -{discount}% OFF
          </span>
        </div>

        <div
          className={cn(
            "relative aspect-[16/9] w-full overflow-hidden rounded-lg border border-border",
            isEditorial ? "bg-secondary" : "bg-white dark:bg-zinc-900"
          )}
        >
          {!product.imageUrl || imgErr ? (
            <div className="flex size-full items-center justify-center text-muted-foreground">
              <Package className="size-8 opacity-35" />
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              onError={() => setImgErr(true)}
              className={cn(
                "size-full transition-transform duration-300 group-hover:scale-[1.03]",
                isEditorial ? "object-cover" : "object-contain p-2.5"
              )}
            />
          )}
        </div>

        <h4 className="mt-3 line-clamp-2 min-h-[2.4rem] text-sm font-semibold leading-snug">
          {product.name}
        </h4>

        <div className="mt-2 flex items-baseline gap-2">
          <AnimatedPrice
            value={product.currentPrice}
            currency={product.currency}
            className="text-xl font-bold tracking-tight"
          />
          <span className="font-mono text-xs text-muted-foreground line-through tabular-nums">
            {formatPrice(product.previousPrice, product.currency)}
          </span>
        </div>

        <p className="mt-0.5 font-mono text-[11px] font-semibold text-[#16A34A] tabular-nums">
          AHORRÁS {formatPrice(savedAmount, product.currency)}
        </p>
      </div>

      <div className="mt-3.5 flex items-center gap-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={onOpenHistory}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "px-2.5"
          )}
          aria-label="Ver curva histórica"
        >
          <History className="size-3.5" />
        </motion.button>
        <motion.a
          href={buildGoUrl(product.id, product.productUrl)}
          target="_blank"
          rel="noopener noreferrer"
          whileTap={{ scale: 0.97 }}
          className={cn(
            buttonVariants({ variant: "default", size: "sm" }),
            "flex-1 gap-1.5 font-semibold"
          )}
        >
          Aprovechar oferta
          <ExternalLink className="size-3" />
        </motion.a>
      </div>
    </motion.div>
  );
}

/* ============================================================================
 * 3. CARRUSEL DE LISTAS DESTACADAS / INSPIRACIÓN (CLONAR EN 1 CLIC)
 * ========================================================================== */

interface InspirationListsCarouselProps {
  existingCollections: string[];
  onCloneTemplate: (template: InspirationListTemplate) => void;
  onSelectCollection: (collectionName: string) => void;
}

export function InspirationListsCarousel({
  existingCollections,
  onCloneTemplate,
  onSelectCollection,
}: InspirationListsCarouselProps) {
  return (
    <HorizontalCarousel
      scrollStep={380}
      title={
        <>
          <FolderHeart className="size-4 text-[#FF4F00]" />
          <span>Plantillas & Listas Curadas</span>
        </>
      }
      subtitle="Colecciones listas para clonar en tu radar con 1 clic"
    >
      {INSPIRATION_TEMPLATES.map((template) => {
        const alreadyCloned = existingCollections.some(
          (col) => col.toLowerCase() === template.collectionName.toLowerCase()
        );

        return (
          <motion.div
            key={template.id}
            whileHover={{ y: -3 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            className={cn(
              "group relative flex w-[290px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-xl border border-border bg-card p-4 transition-colors hover:border-[#FF4F00]/70 sm:w-[320px]",
              template.accentGradient
            )}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md border border-border bg-secondary px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-foreground uppercase">
                  {template.badge}
                </span>
                <span className="font-mono text-[11px] font-medium text-muted-foreground uppercase tabular-nums">
                  {template.items.length} ÍTEMS
                </span>
              </div>

              <div>
                <h4 className="text-base font-bold tracking-tight">
                  {template.title}
                </h4>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                  {template.subtitle}
                </p>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="flex -space-x-2">
                  {template.items.map((item) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={item.id}
                      src={item.imageUrl}
                      alt={item.name}
                      loading="lazy"
                      className="size-10 rounded-lg border-2 border-card bg-secondary object-cover"
                    />
                  ))}
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#16A34A] tabular-nums">
                  {template.estimatedSavingsLabel}
                </span>
              </div>
            </div>

            <div className="mt-4 border-t border-border pt-3">
              {alreadyCloned ? (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onSelectCollection(template.collectionName)}
                  className={cn(
                    buttonVariants({ variant: "secondary", size: "sm" }),
                    "w-full gap-1.5"
                  )}
                >
                  <Check className="size-3.5 text-[#16A34A]" />
                  Ya en tus listas · Abrir
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onCloneTemplate(template)}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "w-full gap-1.5 font-semibold hover:border-[#FF4F00] hover:bg-[#FF4F00] hover:text-white"
                  )}
                >
                  <CopyPlus className="size-3.5" />
                  Clonar lista en 1 clic
                </motion.button>
              )}
            </div>
          </motion.div>
        );
      })}
    </HorizontalCarousel>
  );
}
