import Link from "next/link";
import { Mail, Sparkles } from "lucide-react";

export function SiteFooter() {
  const currentYear = 2026;

  return (
    <footer className="border-t border-border/80 bg-card/50 text-muted-foreground">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
        {/* Top Row: Brand & Legal Navigation */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Sparkles className="size-3.5" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-foreground">
              PrecioRadar
            </span>
            <span className="text-xs text-muted-foreground">
              · Wishlist & Comparador de Precios
            </span>
          </div>

          <nav
            aria-label="Enlaces legales y de contacto"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium"
          >
            <Link
              href="/terminos"
              className="transition-colors hover:text-foreground hover:underline underline-offset-4"
            >
              Términos y Condiciones
            </Link>
            <Link
              href="/privacidad"
              className="transition-colors hover:text-foreground hover:underline underline-offset-4"
            >
              Política de Privacidad
            </Link>
            <a
              href="mailto:contacto@precioradar.com"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground hover:underline underline-offset-4"
            >
              <Mail className="size-3.5" />
              contacto@precioradar.com
            </a>
          </nav>
        </div>

        {/* Mandatory Affiliate Disclosure Box */}
        <div className="rounded-xl border border-border/70 bg-muted/35 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          <p>
            PrecioRadar participa en programas de marketing de afiliados y puede
            recibir una comisión por compras calificadas realizadas a través de
            nuestros enlaces, sin costo adicional para ti. En calidad de
            Afiliado de Amazon y miembro de redes asociadas, obtenemos ingresos
            por las compras adscritas que cumplen los requisitos aplicables. Los
            precios y la disponibilidad están sujetos a cambios según cada
            tienda externa.
          </p>
        </div>

        {/* Bottom Copyright */}
        <div className="flex flex-col justify-between gap-2 text-[11px] text-muted-foreground/80 sm:flex-row sm:items-center">
          <p>© {currentYear} PrecioRadar. Todos los derechos reservados.</p>
          <p>
            Herramienta independiente de monitoreo · No somos tienda ni
            procesamos pagos.
          </p>
        </div>
      </div>
    </footer>
  );
}
