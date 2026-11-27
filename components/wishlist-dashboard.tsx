"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import type { User } from "@supabase/supabase-js";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowUpDown,
  BellRing,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  Cloud,
  ExternalLink,
  Folder,
  FolderInput,
  FolderPlus,
  History,
  Info,
  Link2,
  Loader2,
  LogIn,
  LogOut,
  MoreHorizontal,
  Package,
  PiggyBank,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  SearchX,
  Share2,
  Sparkles,
  Store,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ThemeToggle } from "@/components/theme-toggle";
import { AuthDialog } from "@/components/auth-dialog";
import { NewCollectionDialog } from "@/components/new-collection-dialog";
import { TargetPriceDialog } from "@/components/target-price-dialog";
import { ShareListDialog } from "@/components/share-list-dialog";
import { BookmarkletDialog } from "@/components/bookmarklet-dialog";
import { PriceHistoryDialog } from "@/components/price-history-dialog";
import { PriceSparkline } from "@/components/price-area-chart";
import {
  calculateCollectionFinancialSummary,
  calculateDiscountPercentage,
  createWishlistProductFromScrape,
  DEFAULT_COLLECTIONS,
  filterAndSortProducts,
  findMultiStoreComparison,
  formatPrice,
  getPriceVerdict,
  getStoreFaviconUrl,
  getTargetPriceProgress,
  isOpportunityProduct,
  parseProductUrl,
  QUICK_SAMPLE_URLS,
  type BuyingSignalKind,
  type CurrencyFinancialSummary,
  type MultiStoreComparison,
  type SortOption,
  type WishlistProduct,
} from "@/lib/wishlist";
import {
  fetchCloudWishlist,
  isUuid,
  loadLocalWishlistState,
  removeCloudWishlistItem,
  saveLocalWishlistState,
  syncProductToCloud,
  updateCloudItemCollection,
  updateCloudTargetPrice,
} from "@/lib/wishlist-storage";
import { createClient } from "@/lib/supabase/client";
import { buildGoUrl } from "@/lib/affiliates";
import type { ScrapedProduct } from "@/lib/scraper";
import type { StoreComparisonResult } from "@/lib/store-search";
import { cn } from "@/lib/utils";

const SORT_LABELS: Record<SortOption, string> = {
  best_signal: "Mejor momento para comprar",
  biggest_discount: "Mayor descuento %",
  price_asc: "Menor precio",
  price_desc: "Mayor precio",
  recent: "Orden original / recientes",
};

interface WishlistDashboardProps {
  initialProducts: WishlistProduct[];
}

export function WishlistDashboard({ initialProducts }: WishlistDashboardProps) {
  const [products, setProducts] = useState<WishlistProduct[]>(initialProducts);
  const [collections, setCollections] = useState<string[]>([
    ...DEFAULT_COLLECTIONS,
  ]);
  const [hasHydratedStorage, setHasHydratedStorage] = useState(false);

  // Estado de sesión y modales
  const [user, setUser] = useState<User | null>(null);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [cloudSchemaReady, setCloudSchemaReady] = useState(true);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [newCollectionOpen, setNewCollectionOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [bookmarkletOpen, setBookmarkletOpen] = useState(false);
  const [targetDialogProductId, setTargetDialogProductId] = useState<
    string | null
  >(null);

  // Scraping state
  const urlInputRef = useRef<HTMLInputElement | null>(null);
  const processedTrackQueryRef = useRef(false);
  const [urlInput, setUrlInput] = useState("");
  const [isTracking, setIsTracking] = useState(false);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [comparingIds, setComparingIds] = useState<string[]>([]);

  // Controles de navegación por carpetas, búsqueda y filtros
  const [selectedCollection, setSelectedCollection] = useState<string>("Todas");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStore, setSelectedStore] = useState<string>("Todas");
  const [onlyDeals, setOnlyDeals] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("best_signal");

  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    null
  );

  // 1. Persistir en localStorage ante cambios una vez hidratado el cliente
  useEffect(() => {
    if (!hasHydratedStorage) return;
    saveLocalWishlistState(products, collections);
  }, [products, collections, hasHydratedStorage]);

  // 2. Sincronizar productos en la nube al autenticarse en Supabase
  const synchronizeWithSupabase = useCallback(
    async (activeUser: User, currentLocalProducts: WishlistProduct[]) => {
      setIsSyncingCloud(true);
      try {
        const supabase = createClient();

        const guestScraped = currentLocalProducts.filter(
          (p) => !isUuid(p.id) && p.id.startsWith("scraped-")
        );
        for (const item of guestScraped) {
          await syncProductToCloud(
            supabase,
            activeUser.id,
            item,
            activeUser.email
          );
        }

        const { products: cloudItems, schemaReady } = await fetchCloudWishlist(
          supabase,
          activeUser.id
        );
        setCloudSchemaReady(schemaReady);

        if (!schemaReady) {
          toast.info("Falta ejecutar supabase/schema.sql", {
            description:
              "Tu sesión está activa, pero las tablas aún no existen en Supabase. Mientras tanto guardamos todo en tu navegador.",
          });
          return;
        }

        if (cloudItems.length > 0) {
          setProducts(cloudItems);
          setCollections((prev) => {
            const next = new Set([
              ...prev,
              ...cloudItems.map((item) => item.collection),
            ]);
            return Array.from(next);
          });
        }
      } catch {
        // Mantener estado local ante fallas de red
      } finally {
        setIsSyncingCloud(false);
      }
    },
    []
  );

  const searchOtherStoresForProduct = useCallback(
    async (
      product: WishlistProduct,
      options?: { openModal?: boolean; silent?: boolean }
    ) => {
      setComparingIds((prev) =>
        prev.includes(product.id) ? prev : [...prev, product.id]
      );

      if (options?.openModal) {
        setSelectedProductId(product.id);
      }

      try {
        const response = await fetch("/api/compare-stores", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: product.name,
            currentUrl: product.productUrl,
            currency: product.currency,
            currentPrice: product.currentPrice,
          }),
        });

        if (!response.ok) {
          if (!options?.silent) {
            toast.error(
              "No pudimos consultar otras tiendas en este momento."
            );
          }
          return;
        }

        const result = (await response.json()) as StoreComparisonResult;

        setProducts((prev) =>
          prev.map((item) =>
            item.id === product.id || item.productUrl === product.productUrl
              ? {
                ...item,
                comparedOffers: result.offers,
                comparisonSource: result.source,
              }
              : item
          )
        );

        const bestOffer =
          result.offers.find((o) => o.matchKind === "exact_model") ??
          result.offers[0];
        if (
          bestOffer &&
          bestOffer.matchKind === "exact_model" &&
          bestOffer.currency === product.currency &&
          bestOffer.price < product.currentPrice
        ) {
          const saved = product.currentPrice - bestOffer.price;
          toast.success(
            `¡Encontramos mejor precio en ${bestOffer.storeName}!`,
            {
              description: `Ahorrás ${formatPrice(saved, product.currency)} respecto a ${product.store}.`,
            }
          );
        } else if (!options?.silent) {
          toast.info("Comparativa multi-tienda lista", {
            description: `Analizamos ${result.offers.length} tiendas alternativas.`,
          });
        }
      } catch {
        if (!options?.silent) {
          toast.error("Error de red al comparar tiendas.");
        }
      } finally {
        setComparingIds((prev) => prev.filter((id) => id !== product.id));
      }
    },
    []
  );

  const scrapeAndUpsertUrl = useCallback(
    async (rawUrl: string) => {
      const parsed = parseProductUrl(rawUrl);

      if (!parsed.valid) {
        toast.error("URL inválida", {
          description:
            "Pegá el enlace completo de un producto (ej. https://amazon.com/... o https://fravega.com/...).",
        });
        return;
      }

      setIsTracking(true);

      try {
        const response = await fetch("/api/scrape", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ url: parsed.normalizedUrl }),
        });

        const payload: unknown = await response.json();

        if (!response.ok) {
          const errorMessage =
            typeof payload === "object" &&
              payload !== null &&
              "error" in payload &&
              typeof (payload as { error: unknown }).error === "string"
              ? (payload as { error: string }).error
              : "No se pudo extraer la información del producto.";

          toast.error("No pudimos seguir este producto", {
            description: errorMessage,
          });
          return;
        }

        const scraped = payload as ScrapedProduct;
        const targetFolder =
          selectedCollection === "Todas" ? "Setup" : selectedCollection;

        let createdOrUpdated: WishlistProduct | null = null;
        let isBrandNewProduct = false;

        setProducts((prev) => {
          const existing = prev.find((item) => item.productUrl === scraped.url);
          isBrandNewProduct = !existing;
          const nextItem = createWishlistProductFromScrape(
            scraped,
            existing,
            targetFolder
          );
          createdOrUpdated = nextItem;
          return [
            nextItem,
            ...prev.filter((item) => item.productUrl !== scraped.url),
          ];
        });

        setSelectedStore("Todas");
        setOnlyDeals(false);
        setSortBy("recent");
        setUrlInput("");

        toast.success(`Guardado en «${targetFolder}»`, {
          description: `${scraped.title} · ${formatPrice(scraped.price, scraped.currency)} (${scraped.store_domain})`,
        });

        // Disparar automáticamente el Buscador Multi-Tienda la primera vez que se guarda un producto nuevo
        if (isBrandNewProduct && createdOrUpdated) {
          void searchOtherStoresForProduct(createdOrUpdated, { silent: true });
        }

        if (user && cloudSchemaReady && createdOrUpdated) {
          const itemToSync = createdOrUpdated;
          try {
            const supabase = createClient();
            const { productId, wishlistItemId } = await syncProductToCloud(
              supabase,
              user.id,
              itemToSync,
              user.email
            );
            if (productId) {
              setProducts((prev) =>
                prev.map((item) =>
                  item.productUrl === scraped.url
                    ? {
                      ...item,
                      id: productId,
                      wishlistItemId: wishlistItemId ?? item.wishlistItemId,
                    }
                    : item
                )
              );
            }
          } catch {
            // Respaldado en localStorage
          }
        }
      } catch {
        toast.error("Error de conexión", {
          description:
            "No se pudo comunicar con el servidor para analizar la URL.",
        });
      } finally {
        setIsTracking(false);
      }
    },
    [selectedCollection, user, cloudSchemaReady, searchOtherStoresForProduct]
  );

  // 3. Hidratar estado local, suscribirse a Auth y procesar ?track= del Bookmarklet de 1 clic
  useEffect(() => {
    let isMounted = true;

    async function bootstrapStorageAndAuth() {
      await Promise.resolve();
      const local = loadLocalWishlistState(initialProducts);
      if (!isMounted) return;

      setProducts(local.products);
      setCollections(local.collections);
      setHasHydratedStorage(true);

      // Detectar si el usuario abrió la app desde el Bookmarklet (/?track=...)
      if (!processedTrackQueryRef.current && typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const trackParam = params.get("track")?.trim();
        if (trackParam) {
          processedTrackQueryRef.current = true;
          params.delete("track");
          const cleanSearch = params.toString();
          const cleanUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ""}`;
          window.history.replaceState({}, "", cleanUrl);
          void scrapeAndUpsertUrl(trackParam);
        }
      }

      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getUser();
        if (!isMounted) return;

        const currentUser = data.user ?? null;
        setUser(currentUser);
        if (currentUser) {
          await synchronizeWithSupabase(currentUser, local.products);
        }
      } catch {
        // Modo local activo
      }
    }

    void bootstrapStorageAndAuth();

    let unsubscribe: (() => void) | undefined;
    try {
      const supabase = createClient();
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event, session) => {
        if (!isMounted) return;
        const nextUser = session?.user ?? null;
        setUser(nextUser);

        if (event === "SIGNED_IN" && nextUser) {
          const local = loadLocalWishlistState(initialProducts);
          void synchronizeWithSupabase(nextUser, local.products);
        }
      });
      unsubscribe = () => subscription.unsubscribe();
    } catch {
      // Ignorar
    }

    return () => {
      isMounted = false;
      unsubscribe?.();
    };
  }, [initialProducts, synchronizeWithSupabase, scrapeAndUpsertUrl]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  const targetDialogProduct = useMemo(
    () => products.find((p) => p.id === targetDialogProductId) ?? null,
    [products, targetDialogProductId]
  );

  const collectionCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.collection, (map.get(p.collection) ?? 0) + 1);
    }
    return map;
  }, [products]);

  const collectionScopedProducts = useMemo(() => {
    if (selectedCollection === "Todas") return products;
    return products.filter((p) => p.collection === selectedCollection);
  }, [products, selectedCollection]);

  const financialSummaries = useMemo(
    () => calculateCollectionFinancialSummary(collectionScopedProducts),
    [collectionScopedProducts]
  );

  const storeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of collectionScopedProducts) {
      counts.set(p.store, (counts.get(p.store) ?? 0) + 1);
    }
    return counts;
  }, [collectionScopedProducts]);

  const stores = useMemo(
    () => ["Todas", ...Array.from(storeCounts.keys())],
    [storeCounts]
  );

  const visibleProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        selectedCollection,
        searchQuery,
        selectedStore,
        onlyDeals,
        sortBy,
      }),
    [products, selectedCollection, searchQuery, selectedStore, onlyDeals, sortBy]
  );

  const opportunitiesCount = useMemo(
    () => collectionScopedProducts.filter(isOpportunityProduct).length,
    [collectionScopedProducts]
  );

  const totalOpportunitiesAll = useMemo(
    () => products.filter(isOpportunityProduct).length,
    [products]
  );

  const targetsReachedCount = useMemo(
    () => products.filter((p) => getTargetPriceProgress(p).reached).length,
    [products]
  );

  const inflatedCount = useMemo(
    () => products.filter((p) => getPriceVerdict(p).kind === "inflated").length,
    [products]
  );

  async function handleTrackProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await scrapeAndUpsertUrl(urlInput);
  }

  async function handlePasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        toast.info("Portapapeles vacío", {
          description:
            "Copiá primero el enlace de un producto desde tu tienda.",
        });
        return;
      }
      setUrlInput(text.trim());
      toast.success("Enlace pegado", {
        description: "Presioná «Seguir precio» para analizar el producto.",
      });
    } catch {
      toast.error("Sin permiso al portapapeles", {
        description:
          "Pegá el enlace manualmente con Ctrl+V o manteniendo presionado.",
      });
    }
  }

  async function handleRefreshSingleProduct(product: WishlistProduct) {
    setRefreshingId(product.id);
    try {
      const response = await fetch("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: product.productUrl }),
      });

      const payload: unknown = await response.json();
      if (!response.ok) {
        const errorMessage =
          typeof payload === "object" &&
            payload !== null &&
            "error" in payload &&
            typeof (payload as { error: unknown }).error === "string"
            ? (payload as { error: string }).error
            : "No pudimos refrescar el precio en este momento.";

        toast.error("No se pudo actualizar", { description: errorMessage });
        return;
      }

      const scraped = payload as ScrapedProduct;
      const updatedItem = createWishlistProductFromScrape(scraped, product);

      setProducts((prev) =>
        prev.map((item) => (item.id === product.id ? updatedItem : item))
      );

      if (user && cloudSchemaReady) {
        const supabase = createClient();
        await syncProductToCloud(supabase, user.id, updatedItem, user.email);
      }

      toast.success("Precio verificado en vivo", {
        description: `${scraped.title} · ${formatPrice(scraped.price, scraped.currency)}`,
      });
    } catch {
      toast.error("Error de red al actualizar el producto.");
    } finally {
      setRefreshingId(null);
    }
  }

  async function handleSaveTargetPrice(
    product: WishlistProduct,
    targetPrice: number | null
  ) {
    setProducts((prev) =>
      prev.map((item) =>
        item.id === product.id ? { ...item, targetPrice } : item
      )
    );

    if (targetPrice === null) {
      toast.info("Precio objetivo eliminado", { description: product.name });
    } else {
      toast.success(
        `Alerta fijada en ${formatPrice(targetPrice, product.currency)}`,
        {
          description: user
            ? `Te avisaremos a ${user.email} apenas lo alcance.`
            : "Iniciá sesión cuando quieras recibir la alerta también por email.",
        }
      );
    }

    if (user && cloudSchemaReady) {
      const supabase = createClient();
      await updateCloudTargetPrice(
        supabase,
        user.id,
        product.id,
        targetPrice,
        user.email
      );
    }
  }

  async function handleMoveProductCollection(
    product: WishlistProduct,
    targetCollection: string
  ) {
    if (product.collection === targetCollection) return;

    setProducts((prev) =>
      prev.map((item) =>
        item.id === product.id
          ? { ...item, collection: targetCollection }
          : item
      )
    );

    toast.success(`Movido a «${targetCollection}»`, {
      description: product.name,
    });

    if (user && cloudSchemaReady) {
      const supabase = createClient();
      await updateCloudItemCollection(
        supabase,
        user.id,
        product.id,
        targetCollection
      );
    }
  }

  async function handleRemoveProduct(product: WishlistProduct) {
    setProducts((prev) => prev.filter((item) => item.id !== product.id));

    if (user && cloudSchemaReady) {
      const supabase = createClient();
      await removeCloudWishlistItem(supabase, user.id, product.id);
    }

    toast("Producto quitado de la wishlist", {
      description: product.name,
      action: {
        label: "Deshacer",
        onClick: () => {
          setProducts((prev) => [product, ...prev]);
          if (user && cloudSchemaReady) {
            const supabase = createClient();
            void syncProductToCloud(supabase, user.id, product, user.email);
          }
        },
      },
    });
  }

  function handleCompareAnotherStore(product: WishlistProduct) {
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => {
      urlInputRef.current?.focus();
    }, 300);
    toast.info("Radar Multi-Tienda", {
      description: `Pegá el enlace de «${product.name.slice(0, 42)}...» en otra tienda y los compararemos automáticamente.`,
    });
  }

  function handleCreateCollection(name: string) {
    setCollections((prev) => [...prev, name]);
    setSelectedCollection(name);
    setSelectedStore("Todas");
    toast.success(`Lista «${name}» creada`, {
      description:
        "Los productos que pegues mientras estés en esta pestaña se guardarán aquí.",
    });
  }

  function handleDeleteCustomCollection(collectionName: string) {
    const isDefault = (DEFAULT_COLLECTIONS as readonly string[]).includes(
      collectionName
    );
    if (isDefault) return;

    setProducts((prev) =>
      prev.map((item) =>
        item.collection === collectionName
          ? { ...item, collection: "Setup" }
          : item
      )
    );
    setCollections((prev) => prev.filter((c) => c !== collectionName));
    setSelectedCollection("Todas");
    toast.info(`Lista «${collectionName}» eliminada`, {
      description: "Sus productos fueron movidos a «Setup».",
    });
  }

  async function handleSignOut() {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setUser(null);
      toast.success("Sesión cerrada");
    } catch {
      toast.error("No se pudo cerrar la sesión.");
    }
  }

  function handleResetFilters() {
    setSearchQuery("");
    setSelectedStore("Todas");
    setOnlyDeals(false);
    setSortBy("best_signal");
  }

  const hasActiveFilters =
    searchQuery.trim() !== "" || selectedStore !== "Todas" || onlyDeals;

  const isCustomActiveCollection =
    selectedCollection !== "Todas" &&
    !(DEFAULT_COLLECTIONS as readonly string[]).includes(selectedCollection);

  return (
    <div className="flex flex-1 flex-col bg-background text-foreground selection:bg-primary/15">
      {/* Sticky Commercial Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs ring-1 ring-foreground/10">
              <Sparkles className="size-4" />
            </div>
            <div className="flex items-center gap-2">
              <div className="flex flex-col">
                <span className="text-sm font-semibold tracking-tight leading-none sm:text-base">
                  PrecioRadar
                </span>
                <span className="mt-0.5 text-[11px] text-muted-foreground">
                  Wishlist & Detector de Ofertas
                </span>
              </div>
              <Badge
                variant="secondary"
                className="hidden text-[10px] font-medium sm:inline-flex"
              >
                {user ? "Cloud Sync" : "Local"}
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setBookmarkletOpen(true)}
              className="hidden gap-1.5 text-xs sm:inline-flex"
            >
              <Zap className="size-3.5 text-amber-500" />
              Botón 1-Clic
            </Button>

            <ThemeToggle />

            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="outline"
                      size="default"
                      className="max-w-[190px] gap-2"
                    />
                  }
                >
                  {isSyncingCloud ? (
                    <Loader2 className="size-3.5 animate-spin text-emerald-500" />
                  ) : (
                    <UserCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span className="truncate text-xs sm:text-sm">
                    {user.email}
                  </span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-52">
                  <DropdownMenuLabel className="truncate">
                    {user.email}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => synchronizeWithSupabase(user, products)}
                    disabled={isSyncingCloud}
                  >
                    <Cloud className="size-4" />
                    Sincronizar con Supabase
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setBookmarkletOpen(true)}>
                    <Zap className="size-4 text-amber-500" />
                    Instalar botón 1-Clic
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={handleSignOut}
                  >
                    <LogOut className="size-4" />
                    Cerrar sesión
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                variant="outline"
                size="default"
                onClick={() => setAuthDialogOpen(true)}
              >
                <LogIn className="size-4" />
                <span className="hidden sm:inline">Iniciar sesión</span>
                <span className="sm:hidden">Entrar</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-6 sm:gap-9 sm:px-6 sm:py-10">
        {/* Hero Command Bar Section */}
        <section className="relative overflow-hidden rounded-2xl border bg-card p-5 shadow-2xs sm:p-9">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-56 w-[34rem] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-3xl dark:bg-emerald-500/15"
          />

          <div className="relative mx-auto flex max-w-2xl flex-col items-center text-center">
            <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
              <Badge
                variant="secondary"
                className="gap-1.5 border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-emerald-700 dark:text-emerald-300"
              >
                <TrendingDown className="size-3.5" />
                {totalOpportunitiesAll}{" "}
                {totalOpportunitiesAll === 1
                  ? "oportunidad real"
                  : "oportunidades reales"}{" "}
                hoy
              </Badge>

              {targetsReachedCount > 0 && (
                <Badge
                  variant="secondary"
                  className="gap-1.5 border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-emerald-800 dark:text-emerald-200"
                >
                  <Target className="size-3.5" />
                  {targetsReachedCount}{" "}
                  {targetsReachedCount === 1
                    ? "meta alcanzada"
                    : "metas alcanzadas"}
                </Badge>
              )}

              {inflatedCount > 0 && (
                <Badge
                  variant="secondary"
                  className="gap-1.5 border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-amber-800 dark:text-amber-300"
                >
                  <AlertTriangle className="size-3.5" />
                  {inflatedCount}{" "}
                  {inflatedCount === 1 ? "precio inflado" : "precios inflados"}
                </Badge>
              )}
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-4xl">
              Comprá cuando el descuento es real, no cuando lo parece
            </h1>
            <p className="mt-2.5 max-w-xl text-sm text-muted-foreground text-pretty sm:text-base">
              Pegá el enlace de cualquier tienda para extraer su precio, fijar
              tu precio objetivo y compartir tus listas en Modo Regalo.
            </p>

            {/* Command URL Input Bar */}
            <form
              onSubmit={handleTrackProduct}
              className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row"
            >
              <div className="relative flex flex-1 items-center">
                <Link2 className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground" />
                <Input
                  ref={urlInputRef}
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={
                    selectedCollection === "Todas"
                      ? "Pegá un link de Amazon, Frávega, Mercado Libre..."
                      : `Pegá un link para guardar en «${selectedCollection}»...`
                  }
                  className="h-11 bg-background pr-20 pl-10 text-sm shadow-2xs sm:h-12"
                  aria-label="URL del producto"
                  disabled={isTracking}
                />
                <div className="absolute right-2 flex items-center gap-1">
                  {urlInput ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => setUrlInput("")}
                      aria-label="Limpiar enlace"
                      disabled={isTracking}
                    >
                      <X className="size-3.5" />
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="secondary"
                      size="xs"
                      onClick={handlePasteFromClipboard}
                      disabled={isTracking}
                      className="gap-1 font-medium"
                    >
                      <ClipboardPaste className="size-3" />
                      Pegar
                    </Button>
                  )}
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                className="h-11 px-6 font-medium shadow-xs sm:h-12"
                disabled={isTracking}
              >
                {isTracking ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Analizando tienda...
                  </>
                ) : (
                  <>
                    <BellRing className="size-4" />
                    Seguir precio
                  </>
                )}
              </Button>
            </form>

            {isTracking && (
              <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                <span className="size-2 animate-ping rounded-full bg-emerald-500" />
                Extrayendo metadatos y verificando precio en tiempo real...
              </p>
            )}
          </div>
        </section>

        {/* Collections Tabs + Share + Financial Summary + Grid */}
        <section className="flex flex-col gap-5">
          {/* Folders / Collections Tabs Bar */}
          <div className="flex flex-col gap-3.5 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <Tabs
                value={selectedCollection}
                onValueChange={(val) => {
                  if (typeof val === "string") {
                    setSelectedCollection(val);
                    setSelectedStore("Todas");
                  }
                }}
              >
                <TabsList variant="line" className="h-9 gap-1">
                  <TabsTrigger value="Todas" className="px-3">
                    Todas
                    <Badge
                      variant="secondary"
                      className="ml-1 h-4 px-1.5 text-[10px] tabular-nums"
                    >
                      {products.length}
                    </Badge>
                  </TabsTrigger>

                  {collections.map((col) => (
                    <TabsTrigger key={col} value={col} className="px-3">
                      <Folder className="size-3.5 opacity-70" />
                      {col}
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {collectionCounts.get(col) ?? 0}
                      </span>
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {isCustomActiveCollection && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    handleDeleteCustomCollection(selectedCollection)
                  }
                  className="text-xs text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                  Eliminar
                </Button>
              )}

              {collectionScopedProducts.length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShareDialogOpen(true)}
                  className="gap-1.5"
                >
                  <Share2 className="size-3.5" />
                  Compartir lista
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => setNewCollectionOpen(true)}
                className="gap-1.5"
              >
                <FolderPlus className="size-3.5" />
                Nueva lista
              </Button>
            </div>
          </div>

          {/* Financial Savings Summary Strip */}
          {collectionScopedProducts.length > 0 && (
            <CollectionFinancialSummaryStrip
              collectionName={selectedCollection}
              summaries={financialSummaries}
            />
          )}

          {/* Search, Sort & Store Filters */}
          {collectionScopedProducts.length > 0 && (
            <div className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar por nombre o tienda..."
                    className="h-9 pl-9 text-sm"
                    aria-label="Buscar en tu wishlist"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-xs font-medium select-none hover:bg-muted/50">
                    <Switch
                      size="sm"
                      checked={onlyDeals}
                      onCheckedChange={(checked) => setOnlyDeals(checked)}
                    />
                    <span>Solo oportunidades</span>
                    <Badge
                      variant="secondary"
                      className="ml-0.5 h-4 px-1.5 text-[10px] tabular-nums"
                    >
                      {opportunitiesCount}
                    </Badge>
                  </label>

                  <Select
                    value={sortBy}
                    items={SORT_LABELS}
                    onValueChange={(val) => {
                      if (val) setSortBy(val as SortOption);
                    }}
                  >
                    <SelectTrigger className="h-9 min-w-[215px] bg-card text-xs font-medium sm:text-sm">
                      <ArrowUpDown className="size-3.5 text-muted-foreground" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent align="end">
                      {(Object.keys(SORT_LABELS) as SortOption[]).map((key) => (
                        <SelectItem key={key} value={key}>
                          {SORT_LABELS[key]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {stores.length > 2 && (
                <div className="flex items-center justify-between gap-3">
                  <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:px-0">
                    {stores.map((store) => {
                      const count =
                        store === "Todas"
                          ? collectionScopedProducts.length
                          : (storeCounts.get(store) ?? 0);
                      const isActive = selectedStore === store;

                      return (
                        <Button
                          key={store}
                          variant={isActive ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSelectedStore(store)}
                          className="shrink-0 rounded-full text-xs"
                        >
                          {store === "Todas" && <Store className="size-3.5" />}
                          {store}
                          <span
                            className={cn(
                              "ml-0.5 text-[11px] tabular-nums",
                              isActive
                                ? "text-primary-foreground/80"
                                : "text-muted-foreground"
                            )}
                          >
                            {count}
                          </span>
                        </Button>
                      );
                    })}
                  </div>

                  {hasActiveFilters && (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={handleResetFilters}
                      className="hidden shrink-0 text-muted-foreground sm:inline-flex"
                    >
                      Limpiar filtros
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Product Grid & Empty States */}
          {products.length === 0 && !isTracking ? (
            <EmptyWishlistState
              onTrySample={(url) => scrapeAndUpsertUrl(url)}
              onRestoreMocks={() => setProducts(initialProducts)}
            />
          ) : collectionScopedProducts.length === 0 && !isTracking ? (
            <EmptyCollectionState
              collectionName={selectedCollection}
              onTrySample={(url) => scrapeAndUpsertUrl(url)}
              onViewAll={() => setSelectedCollection("Todas")}
            />
          ) : visibleProducts.length === 0 && !isTracking ? (
            <EmptyFilterState onReset={handleResetFilters} />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {isTracking && <ProductCardSkeleton />}

              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  comparison={findMultiStoreComparison(product, products)}
                  collections={collections}
                  isRefreshing={refreshingId === product.id}
                  isComparingStores={comparingIds.includes(product.id)}
                  onOpenHistory={() => setSelectedProductId(product.id)}
                  onOpenTargetPrice={() => setTargetDialogProductId(product.id)}
                  onSearchOtherStores={() =>
                    void searchOtherStoresForProduct(product, {
                      openModal: true,
                    })
                  }
                  onCompareAnotherStore={() =>
                    handleCompareAnotherStore(product)
                  }
                  onRefresh={() => handleRefreshSingleProduct(product)}
                  onMoveCollection={(target) =>
                    handleMoveProductCollection(product, target)
                  }
                  onRemove={() => handleRemoveProduct(product)}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Modals */}
      <AuthDialog open={authDialogOpen} onOpenChange={setAuthDialogOpen} />

      <NewCollectionDialog
        open={newCollectionOpen}
        onOpenChange={setNewCollectionOpen}
        existingCollections={collections}
        onCreate={handleCreateCollection}
      />

      <TargetPriceDialog
        product={targetDialogProduct}
        open={targetDialogProduct !== null}
        onOpenChange={(open) => {
          if (!open) setTargetDialogProductId(null);
        }}
        onSaveTarget={handleSaveTargetPrice}
      />

      <ShareListDialog
        open={shareDialogOpen}
        onOpenChange={setShareDialogOpen}
        collectionName={selectedCollection}
        products={collectionScopedProducts}
        userId={user?.id}
      />

      <BookmarkletDialog
        open={bookmarkletOpen}
        onOpenChange={setBookmarkletOpen}
      />

      <PriceHistoryDialog
        product={selectedProduct}
        open={selectedProduct !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedProductId(null);
        }}
        isComparingStores={
          selectedProduct ? comparingIds.includes(selectedProduct.id) : false
        }
        onSearchOtherStores={(prod) =>
          void searchOtherStoresForProduct(prod)
        }
      />
    </div>
  );
}

function CollectionFinancialSummaryStrip({
  collectionName,
  summaries,
}: {
  collectionName: string;
  summaries: CurrencyFinancialSummary[];
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {summaries.map((summary) => (
        <div
          key={summary.currency}
          className="flex items-center justify-between gap-3 rounded-xl border bg-card/70 px-4 py-3 shadow-2xs"
        >
          <div className="space-y-0.5">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Wallet className="size-3.5" />
              Total{" "}
              {collectionName === "Todas" ? "general" : `«${collectionName}»`} (
              {summary.currency})
            </p>
            <p className="text-lg font-bold tracking-tight tabular-nums">
              {formatPrice(summary.totalCurrent, summary.currency)}
            </p>
          </div>

          {summary.totalSavings > 0 ? (
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-right">
              <p className="flex items-center justify-end gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <PiggyBank className="size-3" />
                Ahorro hoy
              </p>
              <p className="text-sm font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
                {formatPrice(summary.totalSavings, summary.currency)}
              </p>
            </div>
          ) : (
            <Badge variant="secondary" className="text-[11px]">
              {summary.itemCount}{" "}
              {summary.itemCount === 1 ? "producto" : "productos"}
            </Badge>
          )}
        </div>
      ))}
    </div>
  );
}

interface ProductCardProps {
  product: WishlistProduct;
  comparison: MultiStoreComparison | null;
  collections: string[];
  isRefreshing: boolean;
  isComparingStores: boolean;
  onOpenHistory: () => void;
  onOpenTargetPrice: () => void;
  onSearchOtherStores: () => void;
  onCompareAnotherStore: () => void;
  onRefresh: () => void;
  onMoveCollection: (collectionName: string) => void;
  onRemove: () => void;
}

function BuyingSignalBadge({
  kind,
  label,
  explanation,
}: {
  kind: BuyingSignalKind;
  label: string;
  explanation: string;
}) {
  const styles =
    kind === "historic_low"
      ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
      : kind === "good_moment"
        ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
        : kind === "inflated"
          ? "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300"
          : "border-border bg-muted/60 text-muted-foreground";

  const Icon =
    kind === "historic_low"
      ? Sparkles
      : kind === "good_moment"
        ? CheckCircle2
        : kind === "inflated"
          ? AlertTriangle
          : Info;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            className={cn(
              "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
              styles
            )}
          />
        }
      >
        <Icon className="size-3 shrink-0" />
        <span>{label}</span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-[250px] leading-relaxed">
        {explanation}
      </TooltipContent>
    </Tooltip>
  );
}

function ProductCard({
  product,
  comparison,
  collections,
  isRefreshing,
  isComparingStores,
  onOpenHistory,
  onOpenTargetPrice,
  onSearchOtherStores,
  onCompareAnotherStore,
  onRefresh,
  onMoveCollection,
  onRemove,
}: ProductCardProps) {
  const [imageError, setImageError] = useState(false);
  const discount = calculateDiscountPercentage(
    product.currentPrice,
    product.previousPrice
  );
  const verdict = getPriceVerdict(product);
  const targetProgress = getTargetPriceProgress(product);
  const faviconUrl = getStoreFaviconUrl(product.productUrl);
  const isEditorialMockPhoto = product.imageUrl.includes("images.unsplash.com");
  const bestExternalOffer =
    product.comparedOffers?.find((o) => o.matchKind === "exact_model") ??
    product.comparedOffers?.[0] ??
    null;
  const externalSavings =
    bestExternalOffer &&
      bestExternalOffer.matchKind === "exact_model" &&
      bestExternalOffer.currency === product.currency &&
      bestExternalOffer.price < product.currentPrice
      ? product.currentPrice - bestExternalOffer.price
      : 0;

  return (
    <Card
      className={cn(
        "group relative flex flex-col justify-between pt-0 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:ring-foreground/20",
        (verdict.kind === "historic_low" || targetProgress.reached) &&
        "ring-emerald-500/40 dark:ring-emerald-500/35"
      )}
    >
      <div className="flex flex-col gap-3.5">
        {/* Studio Image Frame */}
        <div
          className={cn(
            "relative mx-2.5 mt-2.5 aspect-[16/10] overflow-hidden rounded-lg border border-border/60",
            isEditorialMockPhoto ? "bg-muted" : "bg-white dark:bg-zinc-900/90"
          )}
        >
          {!product.imageUrl || imageError ? (
            <div className="flex size-full items-center justify-center bg-muted/50 text-muted-foreground">
              <Package className="size-10 opacity-35" />
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              onError={() => setImageError(true)}
              className={cn(
                "size-full transition-transform duration-300 group-hover:scale-105",
                isEditorialMockPhoto ? "object-cover" : "object-contain p-3"
              )}
            />
          )}

          {/* Overlay Top Bar */}
          <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between gap-2">
            <Badge
              variant="secondary"
              className="gap-1.5 bg-background/92 text-foreground shadow-2xs ring-1 ring-foreground/10 backdrop-blur-md"
            >
              {faviconUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={faviconUrl}
                  alt=""
                  className="size-3.5 rounded-xs"
                  loading="lazy"
                />
              )}
              <span className="max-w-[130px] truncate">{product.store}</span>
            </Badge>

            <div className="flex items-center gap-1">
              {discount > 0 ? (
                <Badge className="bg-emerald-600 text-white shadow-2xs">
                  <TrendingDown className="size-3" />-{discount}%
                </Badge>
              ) : discount < 0 ? (
                <Badge className="bg-amber-500 text-amber-950 shadow-2xs">
                  <TrendingUp className="size-3" />+{Math.abs(discount)}%
                </Badge>
              ) : null}

              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="secondary"
                      size="icon-xs"
                      aria-label="Más acciones del producto"
                      className="bg-background/92 shadow-2xs ring-1 ring-foreground/10 backdrop-blur-md"
                    />
                  }
                >
                  <MoreHorizontal className="size-3.5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-52">
                  <DropdownMenuItem onClick={onOpenTargetPrice}>
                    <Target className="size-4 text-emerald-600 dark:text-emerald-400" />
                    {targetProgress.hasTarget
                      ? "Editar precio objetivo"
                      : "Fijar precio objetivo"}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={onRefresh}
                    disabled={isRefreshing}
                  >
                    <RefreshCw
                      className={cn("size-4", isRefreshing && "animate-spin")}
                    />
                    Actualizar precio ahora
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={onOpenHistory}>
                    <History className="size-4" />
                    Ver gráfico de precios
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={onSearchOtherStores}>
                    <Search className="size-4 text-primary" />
                    Buscar en otras tiendas
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={onCompareAnotherStore}>
                    <Scale className="size-4" />
                    Pegar link de otra tienda
                  </DropdownMenuItem>

                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <FolderInput className="size-4" />
                      Mover a lista
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="min-w-40">
                      {collections.map((folder) => (
                        <DropdownMenuItem
                          key={folder}
                          onClick={() => onMoveCollection(folder)}
                        >
                          <Folder className="size-3.5" />
                          <span className="flex-1">{folder}</span>
                          {product.collection === folder && (
                            <Check className="size-3.5 text-emerald-600" />
                          )}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>

                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={onRemove}>
                    <Trash2 className="size-4" />
                    Quitar de la wishlist
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>

        {/* Buying Signal + Title */}
        <CardHeader className="gap-2 py-0">
          <div className="flex items-center justify-between gap-2">
            <BuyingSignalBadge
              kind={verdict.kind}
              label={verdict.label}
              explanation={verdict.explanation}
            />
            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
              <Clock className="size-3" />
              {isRefreshing ? "Verificando..." : product.lastCheckedLabel}
            </span>
          </div>

          <CardTitle className="line-clamp-2 min-h-[2.6rem] text-sm font-semibold leading-snug sm:text-[15px]">
            {product.name}
          </CardTitle>
        </CardHeader>

        {/* Price + Sparkline + Target Progress + Multi-Store Radar */}
        <CardContent className="space-y-2.5 pt-0">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight tabular-nums">
                  {formatPrice(product.currentPrice, product.currency)}
                </span>
                {product.previousPrice !== product.currentPrice && (
                  <span className="text-xs text-muted-foreground line-through tabular-nums">
                    {formatPrice(product.previousPrice, product.currency)}
                  </span>
                )}
              </div>
              {discount > 0 ? (
                <p className="mt-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Ahorrás{" "}
                  {formatPrice(
                    product.previousPrice - product.currentPrice,
                    product.currency
                  )}{" "}
                  hoy
                </p>
              ) : verdict.kind === "inflated" ? (
                <p className="mt-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                  Subió respecto a su referencia reciente
                </p>
              ) : (
                <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Folder className="size-3" />
                  {product.collection}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenHistory}
              aria-label="Abrir historial de precios"
              className="rounded-md p-1 transition-colors hover:bg-muted/70"
            >
              <PriceSparkline
                history={product.priceHistory}
                kind={verdict.kind}
              />
            </button>
          </div>

          {/* Target Price Progress / Set Alert Button */}
          {targetProgress.hasTarget ? (
            <button
              type="button"
              onClick={onOpenTargetPrice}
              className={cn(
                "w-full rounded-lg border px-2.5 py-2 text-left transition-colors",
                targetProgress.reached
                  ? "border-emerald-500/35 bg-emerald-500/12 hover:bg-emerald-500/18"
                  : "border-border bg-muted/35 hover:bg-muted/60"
              )}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 font-medium",
                    targetProgress.reached
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-foreground"
                  )}
                >
                  <Target className="size-3" />
                  {targetProgress.reached
                    ? "¡Alcanzó tu precio objetivo!"
                    : `Meta: ${formatPrice(targetProgress.targetPrice, product.currency)}`}
                </span>
                {!targetProgress.reached && (
                  <span className="text-muted-foreground tabular-nums">
                    Faltan{" "}
                    {formatPrice(
                      targetProgress.remainingAmount,
                      product.currency
                    )}
                  </span>
                )}
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-border/80">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    targetProgress.reached
                      ? "bg-emerald-500"
                      : "bg-primary/70"
                  )}
                  style={{ width: `${targetProgress.progressPercent}%` }}
                />
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenTargetPrice}
              className="flex w-full items-center justify-between rounded-lg border border-dashed px-2.5 py-1.5 text-[11px] text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
            >
              <span className="inline-flex items-center gap-1.5">
                <Target className="size-3" />
                Avisame si baja de...
              </span>
              <span className="font-medium">Fijar meta</span>
            </button>
          )}

          {/* Automatic Multi-Store Search Button / Summary */}
          {isComparingStores ? (
            <div className="flex w-full items-center justify-center gap-2 rounded-lg border bg-muted/40 px-2.5 py-1.5 text-[11px] text-muted-foreground">
              <Loader2 className="size-3 animate-spin text-primary" />
              Buscando este producto en otras tiendas...
            </div>
          ) : product.comparedOffers && product.comparedOffers.length > 0 ? (
            <button
              type="button"
              onClick={onOpenHistory}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-colors",
                externalSavings > 0
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 hover:bg-emerald-500/15 dark:text-emerald-300"
                  : "border-border bg-muted/35 text-foreground hover:bg-muted/60"
              )}
            >
              <span className="inline-flex min-w-0 items-center gap-1.5 font-medium">
                <Scale className="size-3 shrink-0" />
                <span className="truncate">
                  {externalSavings > 0 && bestExternalOffer
                    ? `Ahorrás ${formatPrice(externalSavings, product.currency)} en ${bestExternalOffer.storeName}`
                    : `Mejor precio frente a ${product.comparedOffers.length} tiendas`}
                </span>
              </span>
              <span className="shrink-0 font-semibold underline-offset-2 hover:underline">
                Ver {product.comparedOffers.length}
              </span>
            </button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="xs"
              onClick={onSearchOtherStores}
              className="w-full justify-center gap-1.5 text-[11px]"
            >
              <Search className="size-3" />
              Buscar en otras tiendas
            </Button>
          )}

          {/* Multi-Store Comparison Badge (manual duplicates) */}
          {comparison && (
            <div className="rounded-lg border bg-muted/30 px-2.5 py-1.5 text-[11px]">
              {comparison.isCheapest ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300">
                  <Scale className="size-3" />
                  Mejor precio hoy entre {comparison.totalStores} tiendas
                </span>
              ) : (
                <a
                  href={buildGoUrl(
                    comparison.cheapestProduct.id,
                    comparison.cheapestProduct.productUrl
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                >
                  <Scale className="size-3" />
                  {formatPrice(comparison.priceDiff, product.currency)} más
                  barato en {comparison.cheapestProduct.store} →
                </a>
              )}
            </div>
          )}
        </CardContent>
      </div>

      {/* Footer CTAs */}
      <CardFooter className="mt-1 gap-2">
        <Button
          variant="outline"
          size="default"
          className="flex-1"
          onClick={onOpenHistory}
        >
          <History className="size-4" />
          Historial
        </Button>
        <a
          href={buildGoUrl(product.id, product.productUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({ variant: "default", size: "default" }),
            "flex-1"
          )}
        >
          Ir a comprar
          <ExternalLink className="size-3.5" />
        </a>
      </CardFooter>
    </Card>
  );
}

function EmptyCollectionState({
  collectionName,
  onTrySample,
  onViewAll,
}: {
  collectionName: string;
  onTrySample: (url: string) => void;
  onViewAll: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card/50 px-6 py-14 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <Folder className="size-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold">
        La lista «{collectionName}» todavía no tiene productos
      </h3>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        Pegá cualquier link arriba para guardarlo directamente en «
        {collectionName}» o mové ítems existentes desde el menú (⋯) de cada
        tarjeta.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onTrySample(QUICK_SAMPLE_URLS[0]!.url)}
        >
          <BellRing className="size-3.5" />
          Agregar ejemplo aquí
        </Button>
        <Button variant="outline" size="sm" onClick={onViewAll}>
          Ver todas las listas
        </Button>
      </div>
    </div>
  );
}

function EmptyFilterState({ onReset }: { onReset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card/50 px-6 py-14 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <SearchX className="size-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold">
        No encontramos productos con esos filtros
      </h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Probá cambiando la tienda seleccionada, desactivando «Solo
        oportunidades» o buscando con otro término.
      </p>
      <Button
        variant="outline"
        size="default"
        onClick={onReset}
        className="mt-5"
      >
        <RotateCcw className="size-4" />
        Restablecer filtros
      </Button>
    </div>
  );
}

function EmptyWishlistState({
  onTrySample,
  onRestoreMocks,
}: {
  onTrySample: (url: string) => void;
  onRestoreMocks: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card/50 px-6 py-16 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Sparkles className="size-6" />
      </div>
      <h3 className="mt-4 text-lg font-semibold">
        Tu radar de precios está vacío
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
        Pegá el enlace de cualquier producto arriba o probá en un clic con
        alguno de estos enlaces reales verificados:
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        {QUICK_SAMPLE_URLS.map((sample) => (
          <Button
            key={sample.url}
            variant="secondary"
            size="sm"
            onClick={() => onTrySample(sample.url)}
            className="rounded-full"
          >
            <BellRing className="size-3.5" />
            Probar: {sample.label}
          </Button>
        ))}
        <Button
          variant="outline"
          size="sm"
          onClick={onRestoreMocks}
          className="rounded-full"
        >
          <RotateCcw className="size-3.5" />
          Restaurar ejemplos
        </Button>
      </div>
    </div>
  );
}

function ProductCardSkeleton() {
  return (
    <Card className="flex flex-col justify-between pt-0">
      <div className="flex flex-col gap-3.5">
        <Skeleton className="mx-2.5 mt-2.5 aspect-[16/10] rounded-lg" />
        <CardHeader className="gap-2 py-0">
          <Skeleton className="h-5 w-36 rounded-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          <div className="flex items-end justify-between">
            <div className="space-y-1.5">
              <Skeleton className="h-7 w-28" />
              <Skeleton className="h-3.5 w-36" />
            </div>
            <Skeleton className="h-6 w-[76px]" />
          </div>
          <Skeleton className="h-9 w-full rounded-lg" />
        </CardContent>
      </div>
      <CardFooter className="mt-1 gap-2">
        <Skeleton className="h-8 flex-1" />
        <Skeleton className="h-8 flex-1" />
      </CardFooter>
    </Card>
  );
}
