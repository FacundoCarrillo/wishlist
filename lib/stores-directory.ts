export type StoreVertical =
  | "Tecnología"
  | "Electro"
  | "Moda/Deportes"
  | "Hogar/Deco"
  | "Supermercado"
  | "Farmacia/Belleza"
  | "Internacional";

export type AffiliateNetworkType =
  | "meli"
  | "amazon"
  | "awin"
  | "skimlinks";

export type EcommercePlatformType =
  | "custom"
  | "vtex"
  | "tiendanube"
  | "shopify";

export interface StoreDirectoryEntry {
  id: string;
  name: string;
  domain: string;
  domainAliases?: string[];
  vertical: StoreVertical;
  secondaryVerticals?: StoreVertical[];
  region: "AR" | "LATAM" | "GLOBAL";
  affiliateNetwork: AffiliateNetworkType;
  platform: EcommercePlatformType;
  /** Si la tienda expone catálogo público VTEX, URL base para consulta en vivo */
  vtexBaseUrl?: string;
  /** Función para construir una URL real y verificada de búsqueda hacia la tienda */
  buildSearchUrl: (query: string) => string;
  /** Etiqueta típica de envío/financiación de la tienda */
  defaultPerks: string[];
  /** Si es una tienda oficial monomarca, palabras clave requeridas para sugerirla en modo referencia */
  exclusiveBrandKeywords?: string[];
}

const enc = (q: string) => encodeURIComponent(q.trim().slice(0, 60));
const slugify = (q: string) =>
  encodeURIComponent(
    q
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-")
      .slice(0, 55)
  );

/**
 * Directorio maestro con más de 45 tiendas reales de Argentina, LATAM y globales.
 */
export const STORES_DIRECTORY: StoreDirectoryEntry[] = [
  // ==================== MARKETPLACES & INTERNACIONAL ====================
  {
    id: "mercadolibre-ar",
    name: "Mercado Libre",
    domain: "mercadolibre.com.ar",
    domainAliases: [
      "mercadolibre.com",
      "mercadolibre.com.mx",
      "mercadolibre.cl",
      "mercadolibre.com.co",
      "mercadolibre.com.uy",
      "mercadolivre.com.br",
    ],
    vertical: "Tecnología",
    secondaryVerticals: [
      "Electro",
      "Moda/Deportes",
      "Hogar/Deco",
      "Farmacia/Belleza",
    ],
    region: "LATAM",
    affiliateNetwork: "meli",
    platform: "custom",
    buildSearchUrl: (q) => `https://listado.mercadolibre.com.ar/${slugify(q)}`,
    defaultPerks: ["Envío Full gratis mañana", "Hasta 6 cuotas"],
  },
  {
    id: "amazon-us",
    name: "Amazon US",
    domain: "amazon.com",
    vertical: "Internacional",
    secondaryVerticals: ["Tecnología", "Hogar/Deco", "Moda/Deportes"],
    region: "GLOBAL",
    affiliateNetwork: "amazon",
    platform: "custom",
    buildSearchUrl: (q) => `https://www.amazon.com/s?k=${enc(q)}`,
    defaultPerks: ["Envío internacional tarifa plana", "AmazonGlobal"],
  },
  {
    id: "amazon-es",
    name: "Amazon España",
    domain: "amazon.es",
    vertical: "Internacional",
    secondaryVerticals: ["Tecnología", "Moda/Deportes"],
    region: "GLOBAL",
    affiliateNetwork: "amazon",
    platform: "custom",
    buildSearchUrl: (q) => `https://www.amazon.es/s?k=${enc(q)}`,
    defaultPerks: ["Envío internacional express", "Garantía europea"],
  },
  {
    id: "aliexpress",
    name: "AliExpress",
    domain: "aliexpress.com",
    domainAliases: ["es.aliexpress.com"],
    vertical: "Internacional",
    secondaryVerticals: ["Tecnología", "Hogar/Deco"],
    region: "GLOBAL",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://es.aliexpress.com/w/wholesale-${slugify(q)}.html`,
    defaultPerks: ["Envío Choice internacional", "Compra protegida"],
  },
  {
    id: "ebay",
    name: "eBay",
    domain: "ebay.com",
    domainAliases: ["ar.ebay.com"],
    vertical: "Internacional",
    secondaryVerticals: ["Tecnología"],
    region: "GLOBAL",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) => `https://www.ebay.com/sch/i.html?_nkw=${enc(q)}`,
    defaultPerks: ["Envío global disponible", "Garantía al cliente"],
  },
  {
    id: "bestbuy",
    name: "Best Buy",
    domain: "bestbuy.com",
    vertical: "Internacional",
    secondaryVerticals: ["Tecnología", "Electro"],
    region: "GLOBAL",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://www.bestbuy.com/site/searchpage.jsp?st=${enc(q)}`,
    defaultPerks: ["Retiro en tienda USA", "Ofertas Deal of the Day"],
  },
  {
    id: "falabella",
    name: "Falabella",
    domain: "falabella.com",
    domainAliases: ["falabella.com.co", "falabella.com.pe"],
    vertical: "Hogar/Deco",
    secondaryVerticals: ["Moda/Deportes", "Electro", "Internacional"],
    region: "LATAM",
    affiliateNetwork: "awin",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://www.falabella.com/falabella-cl/search?Ntt=${enc(q)}`,
    defaultPerks: ["Despacho rápido LATAM", "Cuotas CMR"],
  },

  // ==================== ELECTRO & RETAIL ====================
  {
    id: "fravega",
    name: "Frávega",
    domain: "fravega.com",
    vertical: "Electro",
    secondaryVerticals: ["Tecnología", "Hogar/Deco"],
    region: "AR",
    affiliateNetwork: "awin",
    platform: "custom",
    buildSearchUrl: (q) => `https://www.fravega.com/l/?keyword=${enc(q)}`,
    defaultPerks: ["Hasta 6 cuotas s/interés", "Retiro gratis en sucursal"],
  },
  {
    id: "oncity",
    name: "On City",
    domain: "oncity.com",
    domainAliases: ["garbarino.com", "garbarino.com.ar"],
    vertical: "Electro",
    secondaryVerticals: ["Tecnología", "Hogar/Deco"],
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://www.oncity.com",
    buildSearchUrl: (q) =>
      `https://www.oncity.com/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["Hasta 6 cuotas s/interés", "+200 sucursales"],
  },
  {
    id: "cetrogar",
    name: "Cetrogar",
    domain: "cetrogar.com.ar",
    vertical: "Electro",
    secondaryVerticals: ["Tecnología", "Hogar/Deco"],
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://www.cetrogar.com.ar",
    buildSearchUrl: (q) =>
      `https://www.cetrogar.com.ar/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["Hasta 9 cuotas s/interés", "Envío a domicilio"],
  },
  {
    id: "musimundo",
    name: "Musimundo",
    domain: "musimundo.com",
    vertical: "Electro",
    secondaryVerticals: ["Tecnología"],
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://www.musimundo.com/busqueda?q=${enc(q)}`,
    defaultPerks: ["Crédito Musimundo", "Retiro gratis en tienda"],
  },
  {
    id: "megatone",
    name: "Megatone",
    domain: "megatone.net",
    vertical: "Electro",
    secondaryVerticals: ["Tecnología", "Hogar/Deco"],
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: () => `https://www.megatone.net/`,
    defaultPerks: ["Hasta 12 cuotas fijas", "Envío a todo el país"],
  },
  {
    id: "naldo",
    name: "Naldo",
    domain: "naldo.com.ar",
    vertical: "Electro",
    secondaryVerticals: ["Tecnología", "Hogar/Deco"],
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://www.naldo.com.ar",
    buildSearchUrl: (q) =>
      `https://www.naldo.com.ar/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["Cuotas sin interés", "Retiro inmediato"],
  },
  {
    id: "casadelaudio",
    name: "Casa del Audio",
    domain: "casadelaudio.com",
    vertical: "Electro",
    secondaryVerticals: ["Tecnología"],
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://www.casadelaudio.com",
    buildSearchUrl: (q) =>
      `https://www.casadelaudio.com/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["Hasta 6 cuotas s/interés", "Envío AMBA 24hs"],
  },
  {
    id: "provinciacompras",
    name: "Provincia Compras",
    domain: "provinciacompras.com.ar",
    vertical: "Electro",
    secondaryVerticals: ["Tecnología", "Hogar/Deco"],
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://www.provinciacompras.com.ar",
    buildSearchUrl: (q) =>
      `https://www.provinciacompras.com.ar/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["Hasta 12 cuotas Banco Provincia", "Envío nacional"],
  },
  {
    id: "pardo",
    name: "Pardo",
    domain: "pardo.com.ar",
    vertical: "Electro",
    secondaryVerticals: ["Hogar/Deco"],
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://www.pardo.com.ar",
    buildSearchUrl: (q) =>
      `https://www.pardo.com.ar/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["Descuento pago contado", "Retiro en sucursal"],
  },

  // ==================== TECNOLOGÍA & HARDWARE ====================
  {
    id: "compragamer",
    name: "Compra Gamer",
    domain: "compragamer.com",
    vertical: "Tecnología",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://compragamer.com/productos?criterio=${enc(q)}`,
    defaultPerks: ["Precio especial transferencia", "Envío OCA / Andreani"],
  },
  {
    id: "fullh4rd",
    name: "FullH4rd",
    domain: "fullh4rd.com.ar",
    vertical: "Tecnología",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://fullh4rd.com.ar/cat/search/${enc(q)}`,
    defaultPerks: ["Mejor precio efectivo/transf.", "Retiro en Galería Jardín"],
  },
  {
    id: "venex",
    name: "Venex",
    domain: "venex.com.ar",
    vertical: "Tecnología",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://www.venex.com.ar/resultado-busqueda.htm?keywords=${enc(q)}`,
    defaultPerks: ["Precio especial contado", "Envío rápido todo el país"],
  },
  {
    id: "mexx",
    name: "Mexx",
    domain: "mexx.com.ar",
    vertical: "Tecnología",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) => `https://www.mexx.com.ar/buscar/?q=${enc(q)}`,
    defaultPerks: ["Descuento transferencia", "Factura A/B inmediata"],
  },
  {
    id: "start",
    name: "Start_",
    domain: "start.com.ar",
    vertical: "Tecnología",
    secondaryVerticals: ["Electro"],
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: () => `https://www.start.com.ar/`,
    defaultPerks: ["Hasta 6 cuotas s/interés", "Tiendas oficiales gaming"],
  },
  {
    id: "compumundo",
    name: "Compumundo",
    domain: "compumundo.com.ar",
    vertical: "Tecnología",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: () => `https://www.compumundo.com.ar/`,
    defaultPerks: ["Cuotas con bancos adheridos", "Garantía oficial"],
  },
  {
    id: "apple",
    name: "Apple Store",
    domain: "apple.com",
    vertical: "Tecnología",
    secondaryVerticals: ["Internacional"],
    region: "GLOBAL",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) => `https://www.apple.com/us/search/${enc(q)}`,
    defaultPerks: ["Tienda oficial Apple", "Garantía global 1 año"],
    exclusiveBrandKeywords: [
      "apple",
      "iphone",
      "ipad",
      "macbook",
      "airpods",
      "imac",
      "mac mini",
      "apple watch",
    ],
  },
  {
    id: "samsung",
    name: "Samsung Store",
    domain: "samsung.com",
    domainAliases: ["shop.samsung.com"],
    vertical: "Tecnología",
    secondaryVerticals: ["Electro"],
    region: "AR",
    affiliateNetwork: "awin",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://www.samsung.com/ar/search/?searchvalue=${enc(q)}`,
    defaultPerks: ["Plan Canje Samsung", "Hasta 12 cuotas s/interés"],
    exclusiveBrandKeywords: ["samsung", "galaxy", "odyssey", "bespoke"],
  },
  {
    id: "lenovo",
    name: "Lenovo Oficial",
    domain: "lenovo.com",
    vertical: "Tecnología",
    region: "AR",
    affiliateNetwork: "awin",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://www.lenovo.com/ar/es/search?fq=&text=${enc(q)}`,
    defaultPerks: ["Envío gratis oficial", "Cuotas sin interés"],
    exclusiveBrandKeywords: [
      "lenovo",
      "thinkpad",
      "ideapad",
      "legion",
      "loq",
      "yoga",
    ],
  },
  {
    id: "sony-ar",
    name: "Sony Store",
    domain: "store.sony.com.ar",
    vertical: "Tecnología",
    secondaryVerticals: ["Electro"],
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://store.sony.com.ar",
    buildSearchUrl: (q) =>
      `https://store.sony.com.ar/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["Tienda oficial Sony", "6 cuotas sin interés"],
    exclusiveBrandKeywords: [
      "sony",
      "playstation",
      "ps5",
      "dualsense",
      "wh-1000",
      "wf-1000",
      "bravia",
    ],
  },

  // ==================== MODA & DEPORTES ====================
  {
    id: "nike",
    name: "Nike",
    domain: "nike.com.ar",
    domainAliases: ["nike.com"],
    vertical: "Moda/Deportes",
    region: "AR",
    affiliateNetwork: "awin",
    platform: "custom",
    buildSearchUrl: (q) => `https://www.nike.com.ar/buscar?q=${enc(q)}`,
    defaultPerks: ["Hasta 6 cuotas s/interés", "Envío gratis compra superior"],
    exclusiveBrandKeywords: [
      "nike",
      "jordan",
      "pegasus",
      "air max",
      "air force",
      "dunk",
      "vapormax",
    ],
  },
  {
    id: "adidas",
    name: "Adidas",
    domain: "adidas.com.ar",
    domainAliases: ["adidas.com"],
    vertical: "Moda/Deportes",
    region: "AR",
    affiliateNetwork: "awin",
    platform: "custom",
    buildSearchUrl: (q) => `https://www.adidas.com.ar/search?q=${enc(q)}`,
    defaultPerks: ["3 y 6 cuotas s/interés", "Cambios gratis adiClub"],
    exclusiveBrandKeywords: [
      "adidas",
      "ultraboost",
      "samba",
      "gazelle",
      "campus",
      "predator",
      "river plate",
      "boca juniors",
    ],
  },
  {
    id: "puma",
    name: "Puma",
    domain: "ar.puma.com",
    domainAliases: ["puma.com"],
    vertical: "Moda/Deportes",
    region: "AR",
    affiliateNetwork: "awin",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://ar.puma.com/catalogsearch/result/?q=${enc(q)}`,
    defaultPerks: ["3 cuotas sin interés", "10% OFF primera compra"],
    exclusiveBrandKeywords: ["puma", "suede"],
  },
  {
    id: "dexter",
    name: "Dexter",
    domain: "dexter.com.ar",
    vertical: "Moda/Deportes",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) => `https://www.dexter.com.ar/buscar?q=${enc(q)}`,
    defaultPerks: ["3 y 6 cuotas s/interés", "Retiro gratis en +60 locales"],
  },
  {
    id: "stockcenter",
    name: "Stock Center",
    domain: "stockcenter.com.ar",
    vertical: "Moda/Deportes",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) => `https://www.stockcenter.com.ar/buscar?q=${enc(q)}`,
    defaultPerks: ["3 y 6 cuotas s/interés", "Retiro gratis en sucursal"],
  },
  {
    id: "moov",
    name: "Moov",
    domain: "moov.com.ar",
    vertical: "Moda/Deportes",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) => `https://www.moov.com.ar/buscar?q=${enc(q)}`,
    defaultPerks: ["Sneakers edición limitada", "Hasta 6 cuotas s/interés"],
  },
  {
    id: "solodeportes",
    name: "Solo Deportes",
    domain: "solodeportes.com.ar",
    vertical: "Moda/Deportes",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://www.solodeportes.com.ar/catalogsearch/result/?q=${enc(q)}`,
    defaultPerks: ["Envío gratis en calzado", "Cuotas sin interés"],
  },
  {
    id: "opensports",
    name: "Open Sports",
    domain: "opensports.com.ar",
    vertical: "Moda/Deportes",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://www.opensports.com.ar/catalogsearch/result/?q=${enc(q)}`,
    defaultPerks: ["3 y 6 cuotas s/interés", "Envío a todo el país"],
  },
  {
    id: "vaypol",
    name: "Vaypol",
    domain: "vaypol.com.ar",
    vertical: "Moda/Deportes",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://www.vaypol.com.ar/productos/busqueda?s=${enc(q)}`,
    defaultPerks: ["Hasta 6 cuotas s/interés", "Indumentaria oficial"],
  },
  {
    id: "zara",
    name: "Zara",
    domain: "zara.com",
    vertical: "Moda/Deportes",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://www.zara.com/ar/es/search?searchTerm=${enc(q)}`,
    defaultPerks: ["Retiro sin cargo en tienda", "3 cuotas sin interés"],
    exclusiveBrandKeywords: ["zara"],
  },
  {
    id: "hm",
    name: "H&M",
    domain: "hm.com",
    domainAliases: ["cl.hm.com", "uy.hm.com", "pe.hm.com"],
    vertical: "Moda/Deportes",
    region: "LATAM",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://www2.hm.com/es_us/search-results.html?q=${enc(q)}`,
    defaultPerks: ["Devolución gratuita 30 días", "Envío estándar"],
    exclusiveBrandKeywords: ["h&m", "hm"],
  },
  {
    id: "dafiti",
    name: "Dafiti",
    domain: "dafiti.com.ar",
    domainAliases: ["dafiti.com.br", "dafiti.cl", "dafiti.com.co"],
    vertical: "Moda/Deportes",
    region: "LATAM",
    affiliateNetwork: "awin",
    platform: "custom",
    buildSearchUrl: (q) => `https://www.dafiti.cl/catalog/?q=${enc(q)}`,
    defaultPerks: ["Primer cambio gratis", "Cuotas sin interés"],
  },

  // ==================== HOGAR & DECO ====================
  {
    id: "sodimac",
    name: "Sodimac",
    domain: "sodimac.com.ar",
    domainAliases: ["sodimac.cl"],
    vertical: "Hogar/Deco",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://www.sodimac.com.ar/sodimac-ar/search?Ntt=${enc(q)}`,
    defaultPerks: ["Retiro en tienda gratis", "Cuotas sin interés"],
  },
  {
    id: "easy",
    name: "Easy",
    domain: "easy.com.ar",
    vertical: "Hogar/Deco",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://www.easy.com.ar",
    buildSearchUrl: (q) =>
      `https://www.easy.com.ar/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["Descuentos Cencosud", "Retiro Pick Up gratis"],
  },
  {
    id: "arredo",
    name: "Arredo",
    domain: "arredo.com.ar",
    vertical: "Hogar/Deco",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://www.arredo.com.ar",
    buildSearchUrl: (q) =>
      `https://www.arredo.com.ar/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["6 cuotas sin interés", "Envío gratis desde monto mínimo"],
  },
  {
    id: "simmons",
    name: "Simmons",
    domain: "simmons.com.ar",
    vertical: "Hogar/Deco",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://www.simmons.com.ar",
    buildSearchUrl: (q) =>
      `https://www.simmons.com.ar/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["Hasta 12 cuotas s/interés", "Envío directo de fábrica"],
  },

  // ==================== SUPERMERCADO ====================
  {
    id: "carrefour",
    name: "Carrefour",
    domain: "carrefour.com.ar",
    vertical: "Supermercado",
    secondaryVerticals: ["Electro", "Hogar/Deco"],
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://www.carrefour.com.ar",
    buildSearchUrl: (q) =>
      `https://www.carrefour.com.ar/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["Mi Carrefour descuentos", "Cuotas en electro"],
  },
  {
    id: "coto",
    name: "Coto Digital",
    domain: "cotodigital3.com.ar",
    domainAliases: ["coto.com.ar"],
    vertical: "Supermercado",
    secondaryVerticals: ["Electro"],
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: () => `https://www.cotodigital3.com.ar/`,
    defaultPerks: ["Comunidad Coto 15% OFF", "Envío programado a domicilio"],
  },
  {
    id: "jumbo",
    name: "Jumbo",
    domain: "jumbo.com.ar",
    vertical: "Supermercado",
    secondaryVerticals: ["Hogar/Deco", "Electro"],
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://www.jumbo.com.ar",
    buildSearchUrl: (q) =>
      `https://www.jumbo.com.ar/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["Jumbo Prime envío gratis", "Promos bancarias"],
  },
  {
    id: "masonline",
    name: "Masonline",
    domain: "masonline.com.ar",
    vertical: "Supermercado",
    secondaryVerticals: ["Electro", "Hogar/Deco"],
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://www.masonline.com.ar",
    buildSearchUrl: (q) =>
      `https://www.masonline.com.ar/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["Retiro Drive-Thru gratis", "Cuotas sin interés"],
  },

  // ==================== FARMACIA & BELLEZA ====================
  {
    id: "farmacity",
    name: "Farmacity",
    domain: "farmacity.com",
    vertical: "Farmacia/Belleza",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://www.farmacity.com",
    buildSearchUrl: (q) =>
      `https://www.farmacity.com/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["2x1 y descuentos 2da unidad", "Retiro 24hs en sucursal"],
  },
  {
    id: "juleriaque",
    name: "Juleriaque",
    domain: "juleriaque.com.ar",
    vertical: "Farmacia/Belleza",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://www.juleriaque.com.ar",
    buildSearchUrl: (q) =>
      `https://www.juleriaque.com.ar/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["6 cuotas s/interés + muestras", "Perfumería oficial"],
  },
  {
    id: "pigmento",
    name: "Perfumerías Pigmento",
    domain: "perfumeriaspigmento.com.ar",
    vertical: "Farmacia/Belleza",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "vtex",
    vtexBaseUrl: "https://www.perfumeriaspigmento.com.ar",
    buildSearchUrl: (q) =>
      `https://www.perfumeriaspigmento.com.ar/${enc(q)}?_q=${enc(q)}&map=ft`,
    defaultPerks: ["3 y 6 cuotas s/interés", "Retiro gratis en locales"],
  },
  {
    id: "rouge",
    name: "Perfumerías Rouge",
    domain: "perfumeriasrouge.com",
    vertical: "Farmacia/Belleza",
    region: "AR",
    affiliateNetwork: "skimlinks",
    platform: "custom",
    buildSearchUrl: (q) =>
      `https://www.perfumeriasrouge.com/catalogsearch/result/?q=${enc(q)}`,
    defaultPerks: ["Importador oficial", "Envío gratis perfumado"],
  },

  // ==================== PLATAFORMAS E-COMMERCE ====================
  {
    id: "tiendanube",
    name: "Tiendanube",
    domain: "mitiendanube.com",
    domainAliases: ["tiendanube.com"],
    vertical: "Moda/Deportes",
    secondaryVerticals: ["Hogar/Deco", "Tecnología"],
    region: "LATAM",
    affiliateNetwork: "skimlinks",
    platform: "tiendanube",
    buildSearchUrl: () => `https://www.tiendanube.com/`,
    defaultPerks: ["Descuento por transferencia", "Marcas independientes"],
  },
  {
    id: "shopify",
    name: "Shopify Stores",
    domain: "myshopify.com",
    domainAliases: ["shopify.com"],
    vertical: "Internacional",
    secondaryVerticals: ["Moda/Deportes", "Tecnología"],
    region: "GLOBAL",
    affiliateNetwork: "skimlinks",
    platform: "shopify",
    buildSearchUrl: () => `https://www.shopify.com/`,
    defaultPerks: ["Tiendas oficiales D2C", "Checkout directo"],
  },
];

function stripKey(val: string): string {
  return val
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\.(com|net|org|ar|br|mx|cl|uy|es|co|uk)/g, "")
    .replace(/[^a-z0-9]/g, "");
}

/**
 * Busca una tienda en el directorio por su dominio limpio o nombre comercial.
 */
export function findStoreInDirectory(
  domainOrName: string
): StoreDirectoryEntry | null {
  const lower = domainOrName.trim().toLowerCase();
  if (!lower) return null;

  for (const entry of STORES_DIRECTORY) {
    if (
      entry.domain === lower ||
      entry.domainAliases?.some((alias) => alias === lower)
    ) {
      return entry;
    }
  }

  const key = stripKey(lower);
  if (!key) return null;

  for (const entry of STORES_DIRECTORY) {
    const entryKey = stripKey(entry.name);
    const domainKey = stripKey(entry.domain);
    if (
      entryKey === key ||
      domainKey === key ||
      (key.length >= 4 && (entryKey.includes(key) || key.includes(entryKey)))
    ) {
      return entry;
    }
  }

  return null;
}

/**
 * Clasifica automáticamente a qué rubro pertenece un producto a partir de su título y tienda.
 */
export function inferProductVertical(
  title: string,
  originalDomain?: string
): StoreVertical {
  const t = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (
    /\b(perfume|eau de|parfum|toilette|crema|serum|shampoo|acondicionador|protector solar|labial|maquillaje|dermaglos|la roche|cerave|vichy|dior|chanel)\b/.test(
      t
    )
  ) {
    return "Farmacia/Belleza";
  }

  if (
    /\b(zapatilla|zapatillas|botines|remera|camiseta|buzo|campera|pantalon|jean|short|calza|vestido|zara|nike|adidas|puma|running|jordan|samba|pegasus|ultraboost)\b/.test(
      t
    )
  ) {
    return "Moda/Deportes";
  }

  if (
    /\b(heladera|lavarropas|secarropas|lavavajillas|aire acondicionado|split|inverter|microondas|cocina|horno|termotanque|calefactor|aspiradora|cafetera|licuadora|pava electrica|freidora|air fryer|airfryer|batidora|procesadora|tostadora|afeitadora|secador|planchita|smart tv|televisor|qled)\b/.test(
      t
    )
  ) {
    return "Electro";
  }

  if (
    /\b(colchon|sommier|sabana|sabanas|acolchado|almohada|sillon|sofa|mesa|silla|escritorio|placard|taladro|amoladora|pintura|cortina|toalla)\b/.test(
      t
    )
  ) {
    return "Hogar/Deco";
  }

  if (
    /\b(notebook|macbook|laptop|monitor|auricular|auriculares|teclado|mouse|placa de video|rtx|radeon|ryzen|intel|procesador|motherboard|ram|ssd|nvme|iphone|ipad|galaxy|celular|smartphone|playstation|ps5|xbox|nintendo|switch|webcam|microfono)\b/.test(
      t
    )
  ) {
    return "Tecnología";
  }

  if (originalDomain) {
    const matched = findStoreInDirectory(originalDomain);
    if (matched && matched.vertical !== "Internacional") {
      return matched.vertical;
    }
  }

  return "Tecnología";
}

/**
 * Devuelve las tiendas prioritarias del directorio para comparar un rubro dado.
 */
export function getRelevantStoresForVertical(
  vertical: StoreVertical
): StoreDirectoryEntry[] {
  const primary = STORES_DIRECTORY.filter(
    (s) =>
      s.platform !== "tiendanube" &&
      s.platform !== "shopify" &&
      s.vertical === vertical
  );
  const secondary = STORES_DIRECTORY.filter(
    (s) =>
      s.platform !== "tiendanube" &&
      s.platform !== "shopify" &&
      s.vertical !== vertical &&
      s.secondaryVerticals?.includes(vertical)
  );

  return [...primary, ...secondary];
}
