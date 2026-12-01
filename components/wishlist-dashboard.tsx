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
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowUpDown,
  Award,
  BellRing,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  CreditCard,
  ExternalLink,
  Folder,
  FolderInput,
  FolderPlus,
  History,
  Info,
  Lock,
  LogIn,
  LogOut,
  MessageCircle,
  MoreHorizontal,
  Package,
  PiggyBank,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  SearchX,
  Settings2,
  Share2,
  Sparkles,
  Store,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Wallet,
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
import { AnimatedPrice } from "@/components/animated-price";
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
import { PremiumHero } from "@/components/premium-hero";
import {
  HotDealsCarousel,
  InspirationListsCarousel,
  SupportedStoresCarousel,
} from "@/components/showcase-carousels";
import { AuthDialog } from "@/components/auth-dialog";
import { NewCollectionDialog } from "@/components/new-collection-dialog";
import {
  TargetPriceDialog,
  type AlertPreferencesPayload,
} from "@/components/target-price-dialog";
import { ShareListDialog } from "@/components/share-list-dialog";
import { BookmarkletDialog } from "@/components/bookmarklet-dialog";
import { PriceHistoryDialog } from "@/components/price-history-dialog";
import { PriceSparkline } from "@/components/price-area-chart";
import {
  detectInstallmentsBadge,
  getCoverThemeMeta,
  getEventCountdownInfo,
  getEventTypeMeta,
  type CollectionEventConfig,
} from "@/lib/event-lists";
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
  extractEmbeddedUrl,
  isLikelyUrlInput,
  isOpportunityProduct,
  parseProductUrl,
  QUICK_SAMPLE_URLS,
  type BuyingSignalKind,
  type CurrencyFinancialSummary,
  type MultiStoreComparison,
  type SortOption,
  type WishlistProduct,
} from "@/lib/wishlist";
import type { InspirationListTemplate } from "@/lib/catalog-showcase";
import { celebrateTargetReached } from "@/lib/confetti";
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
import type {
  SearchProductItem,
  SearchProductsResponse,
} from "@/lib/product-search";
import type { ScrapedProduct } from "@/lib/scraper";
import type { StoreComparisonResult, StoreOffer } from "@/lib/store-search";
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
  const [collectionConfigs, setCollectionConfigs] = useState<
    Record<string, CollectionEventConfig>
  >({});
  const [hasHydratedStorage, setHasHydratedStorage] = useState(false);

  // Estado de sesión y modales
  const [user, setUser] = useState<User | null>(null);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [cloudSchemaReady, setCloudSchemaReady] = useState(true);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [newCollectionOpen, setNewCollectionOpen] = useState(false);
  const [customizeCollectionOpen, setCustomizeCollectionOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [bookmarkletOpen, setBookmarkletOpen] = useState(false);
  const [targetDialogProductId, setTargetDialogProductId] = useState<
    string | null
  >(null);

  // Buscador Inteligente Dual (grilla instantánea por texto libre)
  const [instantSearchOpen, setInstantSearchOpen] = useState(false);
  const [instantSearchQuery, setInstantSearchQuery] = useState("");
  const [instantSearchLoading, setInstantSearchLoading] = useState(false);
  const [instantSearchData, setInstantSearchData] =
    useState<SearchProductsResponse | null>(null);

  // Scraping & comparación
  const urlInputRef = useRef<HTMLInputElement | null>(null);
  const listsSectionRef = useRef<HTMLElement | null>(null);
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
    saveLocalWishlistState(products, collections, collectionConfigs);
  }, [products, collections, collectionConfigs, hasHydratedStorage]);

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
            toast.error("No pudimos consultar otras tiendas en este momento.");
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
            description: `Analizamos ${result.offers.length} tiendas alternativas en vivo.`,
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

  const handleSaveFromInstantSearch = useCallback(
    async (
      selectedItem: SearchProductItem,
      allItems: SearchProductItem[]
    ) => {
      const remainingOffers: StoreOffer[] = allItems
        .filter((o) => o.id !== selectedItem.id)
        .map((o) => ({
          id: o.id,
          storeName: o.store_name,
          storeDomain: o.store_domain,
          vertical: o.vertical,
          title: o.title,
          price: o.price,
          currency: o.currency,
          url: o.url,
          imageUrl: o.image_url,
          shippingInfo: o.delivery_info,
          installmentsInfo: o.installments_info,
          delivery: `${o.delivery_info} · ${o.installments_info}`,
          matchKind: "similar_product",
          isLiveVerified: o.is_live_price,
        }));

      const bestImage =
        selectedItem.image_url ||
        allItems.find((o) => Boolean(o.image_url))?.image_url ||
        "";
      const targetFolder =
        selectedCollection === "Todas" ? "Setup" : selectedCollection;

      const createdItem: WishlistProduct = {
        id: `scraped-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: selectedItem.title,
        store: selectedItem.store_domain,
        category: selectedItem.vertical,
        collection: targetFolder,
        comparedOffers: remainingOffers,
        comparisonSource:
          instantSearchData?.source === "serper" ? "serper" : "live_and_rubro",
        imageUrl: bestImage,
        productUrl: selectedItem.url,
        currency: selectedItem.currency,
        currentPrice: selectedItem.price,
        previousPrice: selectedItem.price,
        lastCheckedLabel: "Recién guardado",
        priceHistory: [{ date: "Hoy", price: selectedItem.price }],
      };

      setProducts((prev) => {
        const existing = prev.find(
          (item) => item.productUrl === createdItem.productUrl
        );
        if (existing) {
          const updatedHistory = [
            ...existing.priceHistory.slice(-7),
            { date: "Hoy", price: selectedItem.price },
          ];
          return [
            {
              ...existing,
              collection: targetFolder,
              currentPrice: selectedItem.price,
              previousPrice:
                selectedItem.price !== existing.currentPrice
                  ? existing.currentPrice
                  : existing.previousPrice,
              comparedOffers: remainingOffers,
              lastCheckedLabel: "Recién actualizado",
              priceHistory: updatedHistory,
            },
            ...prev.filter((item) => item.id !== existing.id),
          ];
        }
        return [createdItem, ...prev];
      });

      setSelectedStore("Todas");
      setOnlyDeals(false);
      setSortBy("recent");

      toast.success(`Guardado en «${targetFolder}»`, {
        description: `${selectedItem.title} · ${formatPrice(selectedItem.price, selectedItem.currency)} (${selectedItem.store_name})`,
      });

      if (user && cloudSchemaReady) {
        try {
          const supabase = createClient();
          const { productId, wishlistItemId } = await syncProductToCloud(
            supabase,
            user.id,
            createdItem,
            user.email
          );
          if (productId) {
            setProducts((prev) =>
              prev.map((item) =>
                item.productUrl === createdItem.productUrl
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
    },
    [selectedCollection, user, cloudSchemaReady, instantSearchData?.source]
  );

  const searchProductsByText = useCallback(async (rawQuery: string) => {
    const query = rawQuery.trim();
    if (query.length < 2) {
      toast.error("Ingresá un link o el nombre de un producto", {
        description:
          "Pegá la URL de una tienda o escribí al menos 2 caracteres (ej. iPhone 15, PlayStation 5).",
      });
      return;
    }

    setInstantSearchQuery(query);
    setInstantSearchData(null);
    setInstantSearchOpen(true);
    setInstantSearchLoading(true);

    try {
      const [response] = await Promise.all([
        fetch("/api/search-products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query }),
        }),
        new Promise((resolve) => window.setTimeout(resolve, 900)),
      ]);

      const payload: unknown = await response.json();

      if (!response.ok) {
        const errorMessage =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof (payload as { error: unknown }).error === "string"
            ? (payload as { error: string }).error
            : "No pudimos buscar productos en las tiendas.";
        toast.error("Búsqueda no disponible", { description: errorMessage });
        return;
      }

      setInstantSearchData(payload as SearchProductsResponse);
    } catch {
      toast.error("Error de conexión al buscar tiendas.");
    } finally {
      setInstantSearchLoading(false);
    }
  }, []);

  const handleSmartInput = useCallback(
    async (rawInput: string) => {
      const trimmed = rawInput.trim();
      if (!trimmed) {
        toast.error("Campo vacío", {
          description:
            "Pegá el link de un producto o escribí lo que buscás para comparar precios.",
        });
        return;
      }

      if (isLikelyUrlInput(trimmed)) {
        setInstantSearchOpen(false);
        await scrapeAndUpsertUrl(trimmed);
      } else {
        await searchProductsByText(trimmed);
      }
    },
    [scrapeAndUpsertUrl, searchProductsByText]
  );

  // 3. Hidratar estado local, suscribirse a Auth y procesar ?track= del Bookmarklet
  useEffect(() => {
    let isMounted = true;

    async function bootstrapStorageAndAuth() {
      await Promise.resolve();
      const local = loadLocalWishlistState(initialProducts);
      if (!isMounted) return;

      setProducts(local.products);
      setCollections(local.collections);
      setCollectionConfigs(local.collectionConfigs);
      setHasHydratedStorage(true);

      if (!processedTrackQueryRef.current && typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const trackParam = params.get("track")?.trim();
        if (trackParam) {
          processedTrackQueryRef.current = true;
          params.delete("track");
          const cleanSearch = params.toString();
          const cleanUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ""}`;
          window.history.replaceState({}, "", cleanUrl);
          void handleSmartInput(trackParam);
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
  }, [initialProducts, synchronizeWithSupabase, handleSmartInput]);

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

  const allStoreCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.store, (map.get(p.store) ?? 0) + 1);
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
    await handleSmartInput(urlInput);
  }

  async function handlePasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        toast.info("Portapapeles vacío", {
          description:
            "Copiá primero el enlace o nombre de un producto para buscarlo.",
        });
        return;
      }
      const rawClean = text.trim();
      const extractedUrl = extractEmbeddedUrl(rawClean);
      const clean = extractedUrl ?? rawClean;
      setUrlInput(clean);
      const isUrl = isLikelyUrlInput(clean);
      toast.success(isUrl ? "Enlace detectado y pegado" : "Búsqueda pegada", {
        description: isUrl
          ? "Presioná «Seguir precio» para analizar el producto."
          : "Presioná «Comparar tiendas» para rastrear precios.",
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

      if (
        updatedItem.targetPrice &&
        updatedItem.currentPrice <= updatedItem.targetPrice
      ) {
        celebrateTargetReached();
      }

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

  async function handleSaveAlertPreferences(
    product: WishlistProduct,
    prefs: AlertPreferencesPayload
  ) {
    const { targetPrice, notifyInstallments, alertWhatsapp } = prefs;

    setProducts((prev) =>
      prev.map((item) =>
        item.id === product.id
          ? {
              ...item,
              targetPrice,
              notifyInstallments,
              alertWhatsapp,
            }
          : item
      )
    );

    if (targetPrice === null && !notifyInstallments) {
      toast.info("Alerta desactivada", { description: product.name });
    } else if (targetPrice !== null && product.currentPrice <= targetPrice) {
      celebrateTargetReached();
      toast.success("🎉 ¡Este producto ya alcanzó tu precio objetivo!", {
        description: `${formatPrice(product.currentPrice, product.currency)} está dentro de tu meta de ${formatPrice(targetPrice, product.currency)}.`,
      });
    } else {
      const channels = [
        user?.email ? `Email (${user.email})` : null,
        alertWhatsapp ? `WhatsApp (${alertWhatsapp})` : null,
      ]
        .filter(Boolean)
        .join(" y ");

      toast.success(
        targetPrice
          ? `Alerta configurada en ${formatPrice(targetPrice, product.currency)}`
          : "Alerta de cuotas sin interés activada",
        {
          description: channels
            ? `Canales activos: ${channels}${notifyInstallments ? " · Incluye cuotas s/interés" : ""}.`
            : notifyInstallments
              ? "Monitoreando bajadas de precio y cuotas sin interés."
              : "Iniciá sesión o agregá tu WhatsApp para recibir avisos externos.",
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
        user.email,
        {
          notifyInstallments,
          alertWhatsapp,
        }
      );
    }
  }

  function handleCloneTemplate(template: InspirationListTemplate) {
    setCollections((prev) =>
      prev.includes(template.collectionName)
        ? prev
        : [...prev, template.collectionName]
    );

    if (template.id === "tpl-casamiento") {
      setCollectionConfigs((prev) => ({
        ...prev,
        [template.collectionName]: {
          eventType: "casamiento",
          coverTheme: "wedding",
          welcomeMessage:
            "¡Nos casamos! Gracias por acompañarnos en esta etapa. Acá dejamos nuestra lista para nuestro hogar ✨",
        },
      }));
    } else if (template.id === "tpl-baby-shower") {
      setCollectionConfigs((prev) => ({
        ...prev,
        [template.collectionName]: {
          eventType: "baby_shower",
          coverTheme: "baby",
          welcomeMessage:
            "¡Qué alegría esperar al bebé con ustedes! Acá anotamos lo que más vamos a necesitar 🧸",
        },
      }));
    }

    setProducts((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      const newItems = template.items.filter((i) => !existingIds.has(i.id));
      return [...newItems, ...prev];
    });

    setSelectedCollection(template.collectionName);
    setSelectedStore("Todas");
    setOnlyDeals(false);
    celebrateTargetReached();

    toast.success(`Lista «${template.title}» clonada en tu radar`, {
      description: `Se agregaron ${template.items.length} productos listos para monitorear y compartir.`,
    });

    window.setTimeout(() => {
      listsSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 120);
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

  function handleCreateCollection(
    name: string,
    config: CollectionEventConfig
  ) {
    setCollections((prev) => [...prev, name]);
    setCollectionConfigs((prev) => ({ ...prev, [name]: config }));
    setSelectedCollection(name);
    setSelectedStore("Todas");
    const meta = getEventTypeMeta(config.eventType);
    toast.success(`${meta.emoji} Lista «${name}» creada`, {
      description:
        "Agregá regalos y compartila por WhatsApp para que reserven sin repetirse.",
    });
  }

  function handleUpdateCollectionConfig(
    name: string,
    config: CollectionEventConfig
  ) {
    setCollectionConfigs((prev) => ({ ...prev, [name]: config }));
    toast.success(`Evento «${name}» personalizado`, {
      description:
        "Tu portada, mensaje y privacidad ya están listos para compartir.",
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
    <div className="flex flex-1 flex-col bg-background text-foreground selection:bg-[#FF4F00]/20">
      {/* Sticky Editorial Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-[#FF4F00] text-white">
              <Sparkles className="size-4" />
            </div>
            <div className="flex items-center gap-2.5">
              <div className="flex flex-col">
                <span className="text-sm font-bold tracking-tight leading-none sm:text-base">
                  PrecioRadar
                </span>
                <span className="mt-0.5 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                  WISHLIST & COMPARADOR
                </span>
              </div>
              <span className="hidden rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-muted-foreground uppercase sm:inline-flex">
                {user ? "CLOUD SYNC" : "MODO LOCAL"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setBookmarkletOpen(true)}
              className="hidden gap-1.5 font-mono text-[11px] uppercase sm:inline-flex"
            >
              <Zap className="size-3.5 text-[#FF4F00]" />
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
                    <RefreshCw className="size-3.5 animate-spin text-[#FF4F00]" />
                  ) : (
                    <UserCheck className="size-3.5 text-[#16A34A]" />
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
                    <Zap className="size-4 text-[#FF4F00]" />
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

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 py-6 sm:gap-12 sm:px-6 sm:py-10">
        {/* 1. Dynamic Glassmorphic Hero Section */}
        <PremiumHero
          urlInput={urlInput}
          onUrlInputChange={setUrlInput}
          urlInputRef={urlInputRef}
          isTracking={isTracking}
          isSearchingProducts={instantSearchLoading}
          instantSearchOpen={instantSearchOpen}
          instantSearchQuery={instantSearchQuery}
          instantSearchData={instantSearchData}
          selectedCollection={selectedCollection}
          existingProducts={products}
          opportunitiesCount={totalOpportunitiesAll}
          targetsReachedCount={targetsReachedCount}
          inflatedCount={inflatedCount}
          onSubmit={handleTrackProduct}
          onPasteClipboard={handlePasteFromClipboard}
          onTryQuickSearch={(queryOrUrl) => {
            setUrlInput(queryOrUrl);
            void handleSmartInput(queryOrUrl);
          }}
          onCloseInstantSearch={() => setInstantSearchOpen(false)}
          onSaveSearchItem={(item, allItems) => {
            void handleSaveFromInstantSearch(item, allItems);
          }}
        />

        {/* 2. Supported Stores Carousel (+28 Stores with Instant Click Filter) */}
        <SupportedStoresCarousel
          selectedStore={selectedStore}
          storeCounts={allStoreCounts}
          onSelectStore={(domain) => {
            setSelectedStore(domain);
            if (domain !== "Todas") {
              setSelectedCollection("Todas");
              listsSectionRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              });
            }
          }}
        />

        {/* 3. Hot Deals / Historic Price Drops Carousel (3D Tilt Cards) */}
        <HotDealsCarousel
          products={products}
          onOpenHistory={(prod) => setSelectedProductId(prod.id)}
        />

        {/* 4. Main Collections & Enriched Wishlist Section */}
        <section
          ref={listsSectionRef}
          className="scroll-mt-20 flex flex-col gap-5"
        >
          {/* Folders / Collections Spring Tabs Bar (layoutId) */}
          <div className="flex flex-col gap-3.5 border-b border-border pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <nav
                aria-label="Carpetas de tu wishlist"
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-secondary p-1"
              >
                {["Todas", ...collections].map((col) => {
                  const isActive = selectedCollection === col;
                  const count =
                    col === "Todas"
                      ? products.length
                      : (collectionCounts.get(col) ?? 0);
                  const colCfg =
                    col !== "Todas" ? collectionConfigs[col] : undefined;
                  const emoji = colCfg
                    ? getEventTypeMeta(colCfg.eventType).emoji
                    : null;

                  return (
                    <motion.button
                      key={col}
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => {
                        setSelectedCollection(col);
                        setSelectedStore("Todas");
                      }}
                      className={cn(
                        "relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                        isActive
                          ? "font-semibold text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {isActive ? (
                        <motion.span
                          layoutId="active-collection-tab-indicator"
                          transition={{
                            type: "spring",
                            stiffness: 380,
                            damping: 30,
                          }}
                          className="pointer-events-none absolute inset-0 rounded-lg border border-border bg-card shadow-2xs"
                        />
                      ) : null}

                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        {col === "Todas" ? null : emoji ? (
                          <span className="text-xs leading-none">{emoji}</span>
                        ) : (
                          <Folder className="size-3.5 opacity-70" />
                        )}
                        <span>{col}</span>
                        <span
                          className={cn(
                            "rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                            isActive
                              ? "bg-[#FF4F00] text-white"
                              : "bg-background text-muted-foreground"
                          )}
                        >
                          {count}
                        </span>
                      </span>
                    </motion.button>
                  );
                })}
              </nav>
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

              {selectedCollection !== "Todas" && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCustomizeCollectionOpen(true)}
                  className="gap-1.5 text-xs"
                >
                  <Settings2 className="size-3.5" />
                  Personalizar evento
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

          {/* Active Collaborative Event Banner (when a specific folder is selected) */}
          {selectedCollection !== "Todas" &&
            collectionConfigs[selectedCollection] && (
              <ActiveEventCollectionBanner
                collectionName={selectedCollection}
                config={collectionConfigs[selectedCollection]}
                onEdit={() => setCustomizeCollectionOpen(true)}
                onShare={() => setShareDialogOpen(true)}
              />
            )}

          {/* Financial Savings Summary Strip */}
          {collectionScopedProducts.length > 0 && (
            <CollectionFinancialSummaryStrip
              collectionName={selectedCollection}
              summaries={financialSummaries}
            />
          )}

          {/* Search, Sort & Active Store Filter Pills */}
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

              {(stores.length > 2 || selectedStore !== "Todas") && (
                <div className="flex items-center justify-between gap-3">
                  <div className="no-scrollbar -mx-4 flex items-center gap-1 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:px-0">
                    {stores.map((store) => {
                      const count =
                        store === "Todas"
                          ? collectionScopedProducts.length
                          : (storeCounts.get(store) ?? 0);
                      const isActive = selectedStore === store;

                      return (
                        <motion.button
                          key={store}
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={() => setSelectedStore(store)}
                          className={cn(
                            "relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 font-mono text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                            isActive
                              ? "border-foreground font-semibold text-background"
                              : "border-border bg-card text-foreground hover:border-foreground/35"
                          )}
                        >
                          {isActive ? (
                            <motion.span
                              layoutId="active-store-filter-indicator"
                              transition={{
                                type: "spring",
                                stiffness: 380,
                                damping: 30,
                              }}
                              className="pointer-events-none absolute inset-0 rounded-lg bg-foreground"
                            />
                          ) : null}

                          <span className="relative z-10 inline-flex items-center gap-1.5">
                            {store === "Todas" ? (
                              <Store className="size-3.5" />
                            ) : null}
                            <span>{store}</span>
                            <span
                              className={cn(
                                "text-[11px] tabular-nums",
                                isActive
                                  ? "text-background/75"
                                  : "text-muted-foreground"
                              )}
                            >
                              {count}
                            </span>
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>

                  {hasActiveFilters && (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={handleResetFilters}
                      className="shrink-0 font-mono text-[11px] text-muted-foreground uppercase"
                    >
                      Limpiar filtros
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Animated Product Grid & Empty States */}
          {products.length === 0 && !isTracking ? (
            <EmptyWishlistState
              onTrySample={(url) => void scrapeAndUpsertUrl(url)}
              onRestoreMocks={() => setProducts(initialProducts)}
            />
          ) : collectionScopedProducts.length === 0 && !isTracking ? (
            <EmptyCollectionState
              collectionName={selectedCollection}
              onTrySample={(url) => void scrapeAndUpsertUrl(url)}
              onViewAll={() => setSelectedCollection("Todas")}
            />
          ) : visibleProducts.length === 0 && !isTracking ? (
            <EmptyFilterState
              selectedStore={selectedStore}
              onReset={handleResetFilters}
            />
          ) : (
            <motion.div
              layout
              className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
            >
              <AnimatePresence mode="popLayout">
                {isTracking && (
                  <motion.div
                    key="scraping-skeleton"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                  >
                    <ProductCardSkeleton />
                  </motion.div>
                )}

                {visibleProducts.map((product) => (
                  <motion.div
                    key={product.id}
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.24, ease: "easeOut" }}
                  >
                    <ProductCard
                      product={product}
                      comparison={findMultiStoreComparison(product, products)}
                      collections={collections}
                      isRefreshing={refreshingId === product.id}
                      isComparingStores={comparingIds.includes(product.id)}
                      onOpenHistory={() => setSelectedProductId(product.id)}
                      onOpenTargetPrice={() =>
                        setTargetDialogProductId(product.id)
                      }
                      onSearchOtherStores={() =>
                        void searchOtherStoresForProduct(product, {
                          openModal: true,
                        })
                      }
                      onCompareAnotherStore={() =>
                        handleCompareAnotherStore(product)
                      }
                      onRefresh={() => void handleRefreshSingleProduct(product)}
                      onMoveCollection={(target) =>
                        void handleMoveProductCollection(product, target)
                      }
                      onRemove={() => void handleRemoveProduct(product)}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </section>

        {/* 5. Featured / Inspiration Cloneable Lists Carousel */}
        <InspirationListsCarousel
          existingCollections={collections}
          onCloneTemplate={handleCloneTemplate}
          onSelectCollection={(colName) => {
            setSelectedCollection(colName);
            setSelectedStore("Todas");
            listsSectionRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "start",
            });
          }}
        />
      </main>

      {/* Modals */}
      <AuthDialog open={authDialogOpen} onOpenChange={setAuthDialogOpen} />

      <NewCollectionDialog
        open={newCollectionOpen}
        onOpenChange={setNewCollectionOpen}
        existingCollections={collections}
        mode="create"
        onCreate={handleCreateCollection}
      />

      <NewCollectionDialog
        open={customizeCollectionOpen}
        onOpenChange={setCustomizeCollectionOpen}
        existingCollections={collections}
        mode="edit"
        initialName={selectedCollection}
        initialConfig={collectionConfigs[selectedCollection]}
        onCreate={handleCreateCollection}
        onUpdateConfig={handleUpdateCollectionConfig}
      />

      <TargetPriceDialog
        product={targetDialogProduct}
        open={targetDialogProduct !== null}
        onOpenChange={(open) => {
          if (!open) setTargetDialogProductId(null);
        }}
        userEmail={user?.email}
        onSaveAlert={(prod, prefs) => {
          void handleSaveAlertPreferences(prod, prefs);
        }}
      />

      <ShareListDialog
        open={shareDialogOpen}
        onOpenChange={setShareDialogOpen}
        collectionName={selectedCollection}
        eventConfig={collectionConfigs[selectedCollection]}
        products={collectionScopedProducts}
        userId={user?.id}
        onOpenCustomizeEvent={() => setCustomizeCollectionOpen(true)}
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

function ActiveEventCollectionBanner({
  collectionName,
  config,
  onEdit,
  onShare,
}: {
  collectionName: string;
  config: CollectionEventConfig;
  onEdit: () => void;
  onShare: () => void;
}) {
  const eventMeta = getEventTypeMeta(config.eventType);
  const themeMeta = getCoverThemeMeta(config.coverTheme);
  const countdown = getEventCountdownInfo(config.eventDate);

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-border p-4 sm:p-5",
        themeMeta.gradientClass
      )}
    >
      {config.customBannerUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={config.customBannerUrl}
          alt=""
          className="pointer-events-none absolute inset-0 size-full object-cover opacity-15"
        />
      )}
      <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant="secondary"
              className={cn("rounded-md border text-[10px]", themeMeta.badgeClass)}
            >
              {eventMeta.emoji} {eventMeta.label}
            </Badge>
            {countdown && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[10px] font-medium text-foreground uppercase tabular-nums">
                <Calendar className="size-3 text-[#FF4F00]" />
                {countdown.badgeText}
              </span>
            )}
            {config.shippingAddress && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[10px] font-medium text-foreground uppercase">
                <Lock className="size-3 text-[#16A34A]" />
                DIRECCIÓN PROTEGIDA
              </span>
            )}
          </div>
          <p className="text-sm font-bold tracking-tight">{collectionName}</p>
          {config.welcomeMessage && (
            <p className="max-w-2xl text-xs text-muted-foreground">
              {config.welcomeMessage}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onEdit}
            className="text-xs"
          >
            <Settings2 className="size-3.5" />
            Editar
          </Button>
          <Button size="sm" onClick={onShare} className="gap-1.5 text-xs">
            <MessageCircle className="size-3.5" />
            Enviar a invitados
          </Button>
        </div>
      </div>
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
          className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3"
        >
          <div className="space-y-0.5">
            <p className="flex items-center gap-1.5 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
              <Wallet className="size-3.5" />
              Total{" "}
              {collectionName === "Todas" ? "general" : collectionName} (
              {summary.currency})
            </p>
            <AnimatedPrice
              value={summary.totalCurrent}
              currency={summary.currency}
              className="text-lg font-bold tracking-tight"
            />
          </div>

          {summary.totalSavings > 0 ? (
            <div className="rounded-lg border border-[#16A34A]/35 bg-[#16A34A]/10 px-2.5 py-1.5 text-right">
              <p className="flex items-center justify-end gap-1 font-mono text-[10px] font-semibold tracking-wider text-[#16A34A] uppercase">
                <PiggyBank className="size-3" />
                Ahorro hoy
              </p>
              <AnimatedPrice
                value={summary.totalSavings}
                currency={summary.currency}
                className="text-sm font-bold text-[#16A34A]"
              />
            </div>
          ) : (
            <span className="rounded-md border border-border bg-secondary px-2 py-0.5 font-mono text-[11px] text-foreground uppercase tabular-nums">
              {summary.itemCount}{" "}
              {summary.itemCount === 1 ? "ÍTEM" : "ÍTEMS"}
            </span>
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
      ? "border-[#16A34A]/45 bg-[#16A34A]/10 text-[#16A34A]"
      : kind === "good_moment"
        ? "border-[#16A34A]/35 bg-[#16A34A]/[0.08] text-[#16A34A]"
        : kind === "inflated"
          ? "border-[#FF4F00]/45 bg-[#FF4F00]/10 text-[#FF4F00]"
          : "border-border bg-secondary text-muted-foreground";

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
              "inline-flex w-fit items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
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
  const installmentsBadge = detectInstallmentsBadge(product);

  // Cálculo de "Disponible en X tiendas desde $Y" y "Mejor Precio Encontrado"
  const comparedOffers = product.comparedOffers ?? [];
  const sameCurrencyOffers = comparedOffers.filter(
    (o) => o.currency === product.currency
  );
  const totalComparedStores =
    comparedOffers.length > 0 ? 1 + comparedOffers.length : 0;
  const minPriceAcrossStores =
    sameCurrencyOffers.length > 0
      ? Math.min(product.currentPrice, ...sameCurrencyOffers.map((o) => o.price))
      : product.currentPrice;

  const isBestPriceFound =
    verdict.kind === "historic_low" ||
    Boolean(comparison?.isCheapest) ||
    (sameCurrencyOffers.length > 0 &&
      product.currentPrice <= minPriceAcrossStores);

  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ type: "spring", stiffness: 400, damping: 28 }}
      className="h-full"
    >
      <Card
        className={cn(
          "group relative flex h-full flex-col justify-between pt-0 transition-colors duration-150",
          isBestPriceFound || targetProgress.reached
            ? "border-[#16A34A]/65 hover:border-[#16A34A]"
            : "border-border hover:border-[#FF4F00]/80"
        )}
      >
        <div className="flex flex-col gap-3.5">
          {/* Studio Image Frame */}
          <div
            className={cn(
              "relative mx-2.5 mt-2.5 aspect-[16/10] overflow-hidden rounded-lg border border-border",
              isEditorialMockPhoto
                ? "bg-secondary"
                : "bg-white dark:bg-zinc-900"
            )}
          >
            {!product.imageUrl || imageError ? (
              <div className="flex size-full items-center justify-center bg-secondary text-muted-foreground">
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
                  "size-full transition-transform duration-300 group-hover:scale-[1.03]",
                  isEditorialMockPhoto ? "object-cover" : "object-contain p-3"
                )}
              />
            )}

            {/* Overlay Top Bar: Store Badge (Mono) + Discount % (Mono) */}
            <div className="absolute top-2 right-2 left-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] font-medium text-foreground">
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
              </span>

              <div className="flex items-center gap-1">
                {discount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#16A34A] px-2 py-0.5 font-mono text-[11px] font-bold text-white tabular-nums">
                    <TrendingDown className="size-3" />-{discount}%
                  </span>
                ) : discount < 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#FF4F00]/45 bg-card px-2 py-0.5 font-mono text-[11px] font-bold text-[#FF4F00] tabular-nums">
                    <TrendingUp className="size-3" />+{Math.abs(discount)}%
                  </span>
                ) : null}

                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="outline"
                        size="icon-xs"
                        aria-label="Más acciones del producto"
                        className="rounded-md bg-card"
                      />
                    }
                  >
                    <MoreHorizontal className="size-3.5" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-52">
                    <DropdownMenuItem onClick={onOpenTargetPrice}>
                      <Target className="size-4 text-[#16A34A]" />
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
                      <Search className="size-4 text-[#FF4F00]" />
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
                              <Check className="size-3.5 text-[#16A34A]" />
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

            {/* Etiqueta sólida "MEJOR PRECIO ENCONTRADO" */}
            {isBestPriceFound && (
              <div className="pointer-events-none absolute bottom-2 left-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-[#16A34A] px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-white uppercase">
                  <Award className="size-3" />
                  MEJOR PRECIO ENCONTRADO
                </span>
              </div>
            )}
          </div>

          {/* Buying Signal + Timestamp (Mono) + Title */}
          <CardHeader className="gap-2 py-0">
            <div className="flex items-center justify-between gap-2">
              <BuyingSignalBadge
                kind={verdict.kind}
                label={verdict.shortLabel}
                explanation={verdict.explanation}
              />
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-muted-foreground tabular-nums">
                <Clock className="size-3" />
                {isRefreshing ? "VERIFICANDO..." : product.lastCheckedLabel}
              </span>
            </div>

            <CardTitle className="line-clamp-2 min-h-[2.6rem] text-sm font-semibold leading-snug sm:text-[15px]">
              {product.name}
            </CardTitle>
          </CardHeader>

          {/* Odómetro AnimatedPrice + Sparkline + Meta + Comparador */}
          <CardContent className="space-y-2.5 pt-0">
            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-baseline gap-2">
                  <AnimatedPrice
                    value={product.currentPrice}
                    currency={product.currency}
                    className="text-2xl font-bold tracking-tight"
                  />
                  {product.previousPrice !== product.currentPrice && (
                    <span className="font-mono text-xs text-muted-foreground line-through tabular-nums">
                      {formatPrice(product.previousPrice, product.currency)}
                    </span>
                  )}
                </div>
                {discount > 0 ? (
                  <p className="mt-0.5 font-mono text-[11px] font-semibold text-[#16A34A] uppercase tabular-nums">
                    AHORRÁS{" "}
                    {formatPrice(
                      product.previousPrice - product.currentPrice,
                      product.currency
                    )}
                  </p>
                ) : verdict.kind === "inflated" ? (
                  <p className="mt-0.5 font-mono text-[11px] font-semibold text-[#FF4F00] uppercase">
                    SOBREPRECIO DETECTADO
                  </p>
                ) : (
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Folder className="size-3" />
                    {product.collection}
                  </p>
                )}
                {installmentsBadge && (
                  <span className="mt-1 inline-flex items-center gap-1 rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground">
                    <CreditCard className="size-2.5" />
                    {installmentsBadge}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onOpenHistory}
                aria-label="Abrir historial de precios"
                className="rounded-md p-1 transition-colors hover:bg-secondary"
              >
                <PriceSparkline
                  history={product.priceHistory}
                  kind={verdict.kind}
                />
              </button>
            </div>

            {/* Target Price Visual Progress Bar */}
            {targetProgress.hasTarget ? (
              <button
                type="button"
                onClick={onOpenTargetPrice}
                className={cn(
                  "w-full rounded-lg border px-2.5 py-2 text-left transition-colors",
                  targetProgress.reached
                    ? "border-[#16A34A]/50 bg-[#16A34A]/10 hover:bg-[#16A34A]/15"
                    : "border-border bg-secondary/60 hover:bg-secondary"
                )}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 font-mono font-semibold tabular-nums",
                      targetProgress.reached
                        ? "text-[#16A34A]"
                        : "text-foreground"
                    )}
                  >
                    <Target className="size-3" />
                    {targetProgress.reached
                      ? "META ALCANZADA"
                      : `META: ${formatPrice(targetProgress.targetPrice, product.currency)}`}
                  </span>
                  {!targetProgress.reached && (
                    <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      -{formatPrice(
                        targetProgress.remainingAmount,
                        product.currency
                      )}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-border">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${targetProgress.progressPercent}%` }}
                    transition={{ duration: 0.45, ease: "easeOut" }}
                    className={cn(
                      "h-full rounded-full",
                      targetProgress.reached ? "bg-[#16A34A]" : "bg-[#FF4F00]"
                    )}
                  />
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenTargetPrice}
                className="flex w-full items-center justify-between rounded-lg border border-dashed border-border px-2.5 py-1.5 text-[11px] text-muted-foreground transition-colors hover:border-foreground/35 hover:text-foreground"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Target className="size-3" />
                  {product.notifyInstallments
                    ? "Alerta de cuotas sin interés activa"
                    : "Avisame si baja o hay cuotas..."}
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase">
                  {product.alertWhatsapp && (
                    <MessageCircle className="size-3 text-[#16A34A]" />
                  )}
                  ALERTAS
                </span>
              </button>
            )}

            {/* Comparativa Multi-Tienda */}
            {isComparingStores ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-secondary px-2.5 py-2">
                <span className="font-mono text-[11px] font-medium text-muted-foreground uppercase">
                  ESCANEANDO TIENDAS...
                </span>
                <Skeleton className="h-3 w-16 rounded-sm" />
              </div>
            ) : totalComparedStores > 1 ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={onOpenHistory}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-colors",
                  minPriceAcrossStores < product.currentPrice
                    ? "border-[#16A34A]/45 bg-[#16A34A]/10 text-[#16A34A]"
                    : "border-border bg-secondary/60 text-foreground hover:bg-secondary"
                )}
              >
                <span className="inline-flex min-w-0 items-center gap-1.5 font-medium">
                  <Scale className="size-3 shrink-0 text-[#FF4F00]" />
                  <span className="truncate tabular-nums">
                    En {totalComparedStores} tiendas desde{" "}
                    <strong className="font-mono">
                      {formatPrice(minPriceAcrossStores, product.currency)}
                    </strong>
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[10px] font-bold uppercase underline-offset-2 hover:underline">
                  VER
                </span>
              </motion.button>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={onSearchOtherStores}
                className={cn(
                  buttonVariants({ variant: "secondary", size: "xs" }),
                  "w-full justify-center gap-1.5 rounded-lg text-[11px]"
                )}
              >
                <Search className="size-3" />
                Buscar en otras tiendas
              </motion.button>
            )}

            {comparison && (
              <div className="rounded-lg border border-border bg-secondary/40 px-2.5 py-1.5 text-[11px]">
                {comparison.isCheapest ? (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#16A34A] uppercase tabular-nums">
                    <Scale className="size-3" />
                    MEJOR PRECIO ENTRE {comparison.totalStores} LINKS TUYOS
                  </span>
                ) : (
                  <a
                    href={buildGoUrl(
                      comparison.cheapestProduct.id,
                      comparison.cheapestProduct.productUrl
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#FF4F00] tabular-nums hover:underline"
                  >
                    <Scale className="size-3" />
                    -{formatPrice(comparison.priceDiff, product.currency)} en{" "}
                    {comparison.cheapestProduct.store} →
                  </a>
                )}
              </div>
            )}
          </CardContent>
        </div>

        {/* Footer CTAs con micro-interacción táctil */}
        <CardFooter className="mt-1 gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            className={cn(
              buttonVariants({ variant: "outline", size: "default" }),
              "flex-1"
            )}
            onClick={onOpenHistory}
          >
            <History className="size-4" />
            Historial
          </motion.button>
          <motion.a
            href={buildGoUrl(product.id, product.productUrl)}
            target="_blank"
            rel="noopener noreferrer"
            whileTap={{ scale: 0.97 }}
            className={cn(
              buttonVariants({ variant: "default", size: "default" }),
              "flex-1 font-semibold"
            )}
          >
            Ir a comprar
            <ExternalLink className="size-3.5" />
          </motion.a>
        </CardFooter>
      </Card>
    </motion.div>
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
        {collectionName}» o cloná una lista destacada abajo.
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

function EmptyFilterState({
  selectedStore,
  onReset,
}: {
  selectedStore: string;
  onReset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card/50 px-6 py-14 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <SearchX className="size-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold">
        {selectedStore !== "Todas"
          ? `Aún no seguís productos de ${selectedStore}`
          : "No encontramos productos con esos filtros"}
      </h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {selectedStore !== "Todas"
          ? `Pegá arriba cualquier link de ${selectedStore} para empezar a monitorear su precio.`
          : "Probá cambiando los filtros seleccionados o buscando con otro término."}
      </p>
      <Button
        variant="outline"
        size="default"
        onClick={onReset}
        className="mt-5"
      >
        <RotateCcw className="size-4" />
        Ver todos mis productos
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
        Pegá el enlace de cualquier producto arriba, cloná una plantilla de
        inspiración o probá en un clic con estos enlaces reales:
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
    <Card className="relative flex h-full flex-col justify-between overflow-hidden pt-0">
      <div className="flex flex-col gap-3.5">
        <Skeleton className="mx-2.5 mt-2.5 aspect-[16/10] rounded-lg" />
        <CardHeader className="gap-2 py-0">
          <Skeleton className="h-5 w-36 rounded-md" />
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
          <Skeleton className="h-8 w-full rounded-lg" />
        </CardContent>
      </div>
      <CardFooter className="mt-1 gap-2">
        <Skeleton className="h-8 flex-1" />
        <Skeleton className="h-8 flex-1" />
      </CardFooter>
    </Card>
  );
}
