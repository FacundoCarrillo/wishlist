import { STORES_DIRECTORY } from "@/lib/stores-directory";
import type { WishlistProduct } from "@/lib/wishlist";

export interface SupportedStoreInfo {
  id: string;
  name: string;
  domain: string;
  category: string;
}

export interface InspirationListTemplate {
  id: string;
  title: string;
  collectionName: string;
  subtitle: string;
  badge: string;
  accentGradient: string;
  estimatedSavingsLabel: string;
  items: WishlistProduct[];
}

/**
 * Más de 45 tiendas reales conectadas desde STORES_DIRECTORY.
 */
export const SUPPORTED_STORES_CATALOG: SupportedStoreInfo[] =
  STORES_DIRECTORY.map((store) => ({
    id: store.id,
    name: store.name,
    domain: store.domain,
    category: store.vertical,
  }));

export const HERO_QUICK_SUGGESTIONS: Array<{
  label: string;
  query: string;
}> = [
  { label: "iPhone 16", query: "iPhone 16" },
  { label: "Zapatillas Running", query: "Zapatillas Running" },
  { label: "Monitor 144Hz", query: "Monitor 144Hz" },
  { label: "Cafetera Express", query: "Cafetera Express" },
  { label: "PlayStation 5", query: "PlayStation 5" },
];

export const INSPIRATION_TEMPLATES: InspirationListTemplate[] = [
  {
    id: "tpl-setup-gamer-2026",
    title: "Setup Gamer 2026",
    collectionName: "Setup Gamer 2026",
    subtitle: "Monitor OLED 240Hz, audio inalámbrico y periféricos pro",
    badge: "TENDENCIA #01",
    accentGradient: "border-t-2 border-t-[#FF4F00]",
    estimatedSavingsLabel: "Ahorro detectado: USD 270",
    items: [
      {
        id: "tpl-gamer-monitor-oled",
        name: 'ASUS ROG Swift 27" OLED 240Hz QHD 0.03ms G-Sync Compatible',
        store: "amazon.com",
        category: "Monitores",
        collection: "Setup Gamer 2026",
        targetPrice: 680,
        imageUrl:
          "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=800&q=80",
        productUrl: "https://www.amazon.com/s?k=ASUS+ROG+Swift+27+OLED+240Hz",
        currency: "USD",
        currentPrice: 699,
        previousPrice: 899,
        lastCheckedLabel: "Hace 8 min",
        priceHistory: [
          { date: "01 Oct", price: 899 },
          { date: "20 Oct", price: 849 },
          { date: "08 Nov", price: 799 },
          { date: "Hoy", price: 699 },
        ],
      },
      {
        id: "tpl-gamer-mouse-superlight",
        name: "Logitech G Pro X Superlight 2 Mouse Gamer Inalámbrico Lightspeed",
        store: "amazon.com",
        category: "Periféricos",
        collection: "Setup Gamer 2026",
        targetPrice: 129,
        imageUrl:
          "https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=800&q=80",
        productUrl: "https://www.amazon.com/s?k=Logitech+G+Pro+X+Superlight+2",
        currency: "USD",
        currentPrice: 129,
        previousPrice: 159,
        lastCheckedLabel: "Hace 14 min",
        priceHistory: [
          { date: "05 Oct", price: 159 },
          { date: "25 Oct", price: 149 },
          { date: "12 Nov", price: 139 },
          { date: "Hoy", price: 129 },
        ],
      },
      {
        id: "tpl-gamer-teclado-wooting",
        name: "Keychron K2 HE Teclado Mecánico Magnético Hall Effect Rapid Trigger",
        store: "amazon.com",
        category: "Teclados",
        collection: "Setup Gamer 2026",
        targetPrice: 125,
        imageUrl:
          "https://images.unsplash.com/photo-1595225476474-87563907a212?auto=format&fit=crop&w=800&q=80",
        productUrl: "https://www.amazon.com/s?k=Keychron+K2+HE",
        currency: "USD",
        currentPrice: 139,
        previousPrice: 179,
        lastCheckedLabel: "Hace 22 min",
        priceHistory: [
          { date: "10 Oct", price: 179 },
          { date: "01 Nov", price: 159 },
          { date: "Hoy", price: 139 },
        ],
      },
    ],
  },
  {
    id: "tpl-casamiento",
    title: "Regalos de Casamiento",
    collectionName: "Regalos de Casamiento",
    subtitle: "Lista ideal para compartir en Modo Regalo con invitados",
    badge: "MODO REGALO",
    accentGradient: "border-t-2 border-t-foreground",
    estimatedSavingsLabel: "Ahorro detectado: ARS 240.000",
    items: [
      {
        id: "tpl-wedding-tv",
        name: 'Smart TV Samsung 55" 4K QLED Frame Art Mode Tizen',
        store: "fravega.com",
        category: "TV & Video",
        collection: "Regalos de Casamiento",
        targetPrice: 1150000,
        imageUrl:
          "https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=800&q=80",
        productUrl: "https://www.fravega.com/l/?keyword=Smart+TV+Samsung+55+QLED",
        currency: "ARS",
        currentPrice: 1199999,
        previousPrice: 1369999,
        lastCheckedLabel: "Hace 15 min",
        priceHistory: [
          { date: "01 Oct", price: 1369999 },
          { date: "02 Nov", price: 1299999 },
          { date: "Hoy", price: 1199999 },
        ],
      },
      {
        id: "tpl-wedding-robot",
        name: "Aspiradora Robot Xiaomi Vacuum S10+ Mopa Inteligente Láser",
        store: "oncity.com",
        category: "Electrohogar",
        collection: "Regalos de Casamiento",
        targetPrice: 520000,
        imageUrl:
          "https://images.unsplash.com/photo-1558317374-067fb5f30001?auto=format&fit=crop&w=800&q=80",
        productUrl: "https://www.oncity.com/",
        currency: "ARS",
        currentPrice: 549999,
        previousPrice: 619999,
        lastCheckedLabel: "Hace 30 min",
        priceHistory: [
          { date: "10 Oct", price: 619999 },
          { date: "10 Nov", price: 589999 },
          { date: "Hoy", price: 549999 },
        ],
      },
    ],
  },
  {
    id: "tpl-primer-depto",
    title: "Mi Primer Departamento",
    collectionName: "Mi Primer Departamento",
    subtitle: "Línea blanca esencial monitoreada entre 7 cadenas locales",
    badge: "ESENCIALES",
    accentGradient: "border-t-2 border-t-[#16A34A]",
    estimatedSavingsLabel: "Ahorro detectado: ARS 310.000",
    items: [
      {
        id: "tpl-depto-heladera",
        name: "Heladera Drean No Frost RDA250FVRT 250Lts Grafito",
        store: "fravega.com",
        category: "Heladeras",
        collection: "Mi Primer Departamento",
        targetPrice: 699999,
        imageUrl:
          "https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?auto=format&fit=crop&w=800&q=80",
        productUrl:
          "https://www.fravega.com/p/heladera-drean-no-frost-rda250fvrt-250lts-grafito-161330/",
        currency: "ARS",
        currentPrice: 699999,
        previousPrice: 899999,
        lastCheckedLabel: "Hace 6 min",
        priceHistory: [
          { date: "01 Oct", price: 899999 },
          { date: "01 Nov", price: 799999 },
          { date: "Hoy", price: 699999 },
        ],
      },
      {
        id: "tpl-depto-lavarropas",
        name: "Lavarropas Automático Inverter Samsung 8.5Kg Carga Frontal",
        store: "cetrogar.com.ar",
        category: "Lavado",
        collection: "Mi Primer Departamento",
        targetPrice: 780000,
        imageUrl:
          "https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=800&q=80",
        productUrl: "https://www.cetrogar.com.ar/",
        currency: "ARS",
        currentPrice: 819999,
        previousPrice: 929999,
        lastCheckedLabel: "Hace 19 min",
        priceHistory: [
          { date: "12 Oct", price: 929999 },
          { date: "08 Nov", price: 869999 },
          { date: "Hoy", price: 819999 },
        ],
      },
    ],
  },
  {
    id: "tpl-baby-shower",
    title: "Baby Shower",
    collectionName: "Baby Shower",
    subtitle: "Paseo, descanso y monitoreo para compartir con la familia",
    badge: "FAMILIAR",
    accentGradient: "border-t-2 border-t-[#FF4F00]",
    estimatedSavingsLabel: "Ahorro detectado: USD 95",
    items: [
      {
        id: "tpl-baby-monitor",
        name: "Monitor Inteligente de Bebé Video HD Visión Nocturna y Audio 2 Vías",
        store: "amazon.com",
        category: "Bebés",
        collection: "Baby Shower",
        targetPrice: 85,
        imageUrl:
          "https://images.unsplash.com/photo-1519689680058-324335c77eba?auto=format&fit=crop&w=800&q=80",
        productUrl: "https://www.amazon.com/s?k=Baby+Video+Monitor+HD",
        currency: "USD",
        currentPrice: 89,
        previousPrice: 129,
        lastCheckedLabel: "Hace 25 min",
        priceHistory: [
          { date: "01 Oct", price: 129 },
          { date: "01 Nov", price: 109 },
          { date: "Hoy", price: 89 },
        ],
      },
      {
        id: "tpl-baby-stroller",
        name: "Cochecito Travel System Plegado Ultracompacto Cabina Avión",
        store: "amazon.com",
        category: "Paseo",
        collection: "Baby Shower",
        targetPrice: 230,
        imageUrl:
          "https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=800&q=80",
        productUrl: "https://www.amazon.com/s?k=Compact+Baby+Stroller+Travel",
        currency: "USD",
        currentPrice: 245,
        previousPrice: 299,
        lastCheckedLabel: "Hace 34 min",
        priceHistory: [
          { date: "05 Oct", price: 299 },
          { date: "05 Nov", price: 269 },
          { date: "Hoy", price: 245 },
        ],
      },
    ],
  },
];
