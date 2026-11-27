"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  Download,
  ExternalLink,
  Gift,
  Package,
  Sparkles,
  TrendingDown,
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
import { Switch } from "@/components/ui/switch";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  calculateDiscountPercentage,
  formatPrice,
  getStoreFaviconUrl,
  MOCK_WISHLIST_PRODUCTS,
  type WishlistProduct,
} from "@/lib/wishlist";
import {
  loadLocalWishlistState,
  saveLocalWishlistState,
} from "@/lib/wishlist-storage";
import type { SharedWishlistPayload } from "@/lib/share-lists";
import { buildGoUrl } from "@/lib/affiliates";
import { cn } from "@/lib/utils";

interface SharedListViewProps {
  slug: string;
  payload: SharedWishlistPayload;
}

export function SharedListView({ slug, payload }: SharedListViewProps) {
  const [giftMode, setGiftMode] = useState(true);
  const [reservedIds, setReservedIds] = useState<string[]>([]);

  const storageKey = `precioradar_gift_reserved_${slug}`;

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as unknown;
          if (Array.isArray(parsed)) {
            setReservedIds(parsed.filter((x): x is string => typeof x === "string"));
          }
        }
      } catch {
        // Ignorar errores de almacenamiento local
      }
    });
    return () => {
      active = false;
    };
  }, [storageKey]);

  function toggleReserved(itemId: string, itemName: string) {
    setReservedIds((prev) => {
      const exists = prev.includes(itemId);
      const next = exists
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId];
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignorar
      }
      toast.success(
        exists
          ? "Reserva desmarcada"
          : "Marcado como reservado para regalar",
        { description: itemName }
      );
      return next;
    });
  }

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
    saveLocalWishlistState([...imported, ...local.products], nextCollections);

    toast.success(`Lista «${payload.t}» importada a tu PrecioRadar`, {
      description:
        imported.length > 0
          ? `Se sumaron ${imported.length} productos nuevos.`
          : "Ya tenías todos estos productos en tu radar.",
    });
  }

  const totalsByCurrency = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of payload.items) {
      map.set(item.c, (map.get(item.c) ?? 0) + item.p);
    }
    return Array.from(map.entries());
  }, [payload.items]);

  return (
    <div className="flex flex-1 flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Sparkles className="size-4" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold tracking-tight leading-none sm:text-base">
                PrecioRadar
              </span>
              <span className="mt-0.5 text-[11px] text-muted-foreground">
                Wishlist Compartida
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/"
              className={cn(buttonVariants({ variant: "outline", size: "default" }))}
            >
              <ArrowLeft className="size-4" />
              <span className="hidden sm:inline">Ir a mi Radar</span>
              <span className="sm:hidden">Inicio</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
        {/* Shared Header Banner */}
        <section className="relative overflow-hidden rounded-2xl border bg-card p-6 shadow-2xs sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="secondary"
                  className="gap-1.5 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                >
                  <Gift className="size-3.5" />
                  Lista pública verificada
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {payload.items.length}{" "}
                  {payload.items.length === 1 ? "producto" : "productos"}
                </span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {payload.t}
              </h1>

              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {totalsByCurrency.map(([curr, sum]) => (
                  <span key={curr} className="tabular-nums">
                    Total {curr}:{" "}
                    <strong className="text-foreground">
                      {formatPrice(sum, curr)}
                    </strong>
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border bg-background px-3.5 py-2 text-xs font-medium select-none">
                <Switch
                  size="sm"
                  checked={giftMode}
                  onCheckedChange={(checked) => setGiftMode(checked)}
                />
                <Gift className="size-3.5 text-primary" />
                <span>Modo Regalo</span>
              </label>

              <Button
                variant="secondary"
                size="default"
                onClick={handleImportToMyRadar}
              >
                <Download className="size-4" />
                Guardar en mi Radar
              </Button>
            </div>
          </div>
        </section>

        {/* Shared Items Grid */}
        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {payload.items.map((item) => {
            const discount = calculateDiscountPercentage(item.p, item.o);
            const faviconUrl = getStoreFaviconUrl(item.u);
            const isReserved = reservedIds.includes(item.i);
            const isEditorial = item.m.includes("images.unsplash.com");

            return (
              <Card
                key={item.i}
                className={cn(
                  "group flex flex-col justify-between pt-0 transition-all hover:shadow-md",
                  giftMode && isReserved && "opacity-75"
                )}
              >
                <div className="flex flex-col gap-3.5">
                  <div
                    className={cn(
                      "relative mx-2.5 mt-2.5 aspect-[16/10] overflow-hidden rounded-lg border border-border/60",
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
                          isEditorial ? "object-cover" : "object-contain p-3"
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

                      {discount > 0 && (
                        <Badge className="bg-emerald-600 text-white">
                          <TrendingDown className="size-3" />-{discount}%
                        </Badge>
                      )}
                    </div>
                  </div>

                  <CardHeader className="gap-1.5 py-0">
                    <CardTitle className="line-clamp-2 min-h-[2.6rem] text-sm font-semibold leading-snug sm:text-[15px]">
                      {item.n}
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="pt-0">
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-bold tracking-tight tabular-nums">
                        {formatPrice(item.p, item.c)}
                      </span>
                      {item.o > item.p && (
                        <span className="text-xs text-muted-foreground line-through tabular-nums">
                          {formatPrice(item.o, item.c)}
                        </span>
                      )}
                    </div>
                  </CardContent>
                </div>

                <CardFooter className="mt-2 gap-2">
                  {giftMode && (
                    <Button
                      variant={isReserved ? "secondary" : "outline"}
                      size="default"
                      onClick={() => toggleReserved(item.i, item.n)}
                      className="flex-1"
                    >
                      {isReserved ? (
                        <>
                          <Check className="size-4 text-emerald-600" />
                          Reservado
                        </>
                      ) : (
                        <>
                          <Gift className="size-4" />
                          Lo regalo yo
                        </>
                      )}
                    </Button>
                  )}

                  <a
                    href={buildGoUrl(item.i, item.u)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      buttonVariants({ variant: "default", size: "default" }),
                      "flex-1"
                    )}
                  >
                    {giftMode ? "Comprar regalo" : "Ir a comprar"}
                    <ExternalLink className="size-3.5" />
                  </a>
                </CardFooter>
              </Card>
            );
          })}
        </section>
      </main>
    </div>
  );
}
