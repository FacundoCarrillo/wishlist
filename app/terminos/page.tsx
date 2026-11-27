import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Términos y Condiciones de Uso — PrecioRadar",
  description:
    "Condiciones de uso del servicio de monitoreo y comparación de precios de PrecioRadar, carácter referencial de los precios y divulgación de afiliados.",
};

export default function TerminosPage() {
  return (
    <div className="flex flex-1 flex-col bg-background text-foreground">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
              <Sparkles className="size-4" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold tracking-tight leading-none sm:text-base">
                PrecioRadar
              </span>
              <span className="mt-0.5 text-[11px] text-muted-foreground">
                Información Legal
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <ArrowLeft className="size-4" />
              Volver al inicio
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-8 space-y-3 border-b pb-6">
          <Badge variant="secondary" className="gap-1.5">
            <FileText className="size-3.5" />
            Documento legal vigente
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Términos y Condiciones de Uso
          </h1>
          <p className="text-sm text-muted-foreground">
            Última actualización: Noviembre de 2026
          </p>
        </div>

        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
          <section className="space-y-2.5">
            <h2 className="text-lg font-semibold text-foreground">
              1. Naturaleza del Servicio
            </h2>
            <p>
              <strong>PrecioRadar</strong> es una plataforma informativa e
              independiente de organización de listas de deseos (
              <em>wishlists</em>), seguimiento histórico de precios y
              comparación de ofertas públicas disponibles en comercios
              electrónicos de terceros. PrecioRadar{" "}
              <strong className="text-foreground">
                no es una tienda online
              </strong>
              , no comercializa productos directamente, no procesa pagos ni
              interviene en el envío, facturación o garantía de ningún artículo.
            </p>
          </section>

          <section className="space-y-2.5 rounded-2xl border bg-card p-5">
            <h2 className="text-lg font-semibold text-foreground">
              2. Carácter Referencial de Precios, Stock y Promociones
            </h2>
            <p>
              Toda la información sobre precios, moneda, porcentajes de ahorro,
              historial y disponibilidad mostrada en PrecioRadar tiene carácter{" "}
              <strong className="text-foreground">
                estrictamente informativo y referencial
              </strong>
              :
            </p>
            <ul className="list-inside list-disc space-y-1.5 pl-1">
              <li>
                Los precios y el stock dependen exclusivamente de cada tienda
                externa (como Mercado Libre, Amazon, Frávega, On City, Cetrogar,
                Carrefour, Nike, Adidas u otros comercios) y pueden variar en
                cualquier momento sin previo aviso.
              </li>
              <li>
                Puede existir una diferencia temporal entre el último precio
                relevado por nuestro sistema y el precio vigente en tiempo real
                dentro del sitio del vendedor.
              </li>
              <li>
                El único precio, condición de financiación, costo de envío y
                disponibilidad vinculante será el informado por la tienda
                externa en su propia página de pago (<em>checkout</em>) al
                momento de concretar la compra.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-semibold text-foreground">
              3. Divulgación de Enlaces de Marketing de Afiliados
            </h2>
            <p>
              PrecioRadar se financia de manera transparente mediante programas
              de marketing de afiliados, incluyendo pero no limitado a{" "}
              <strong className="text-foreground">
                Mercado Libre Afiliados, Amazon Associates, Awin y Skimlinks
              </strong>
              . Cuando hacés clic en botones como «Ir a comprar», «Ir a esta
              oferta» o «Comprar regalo», nuestro sistema redirige hacia el
              sitio oficial del comercio pudiendo incorporar identificadores de
              atribución comercial.
            </p>
            <p>
              Esto puede generar una comisión para PrecioRadar por compras
              calificadas,{" "}
              <strong className="text-foreground">
                sin ningún recargo ni costo adicional para vos
              </strong>
              . La existencia o ausencia de acuerdos de afiliación no altera el
              cálculo objetivo del historial de precios ni las alertas
              configuradas por el usuario.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-semibold text-foreground">
              4. Cuentas de Usuario, Alertas y Listas Compartidas
            </h2>
            <p>
              Podés utilizar PrecioRadar en modo local (invitado) o crear una
              cuenta gratuita para sincronizar tus colecciones en la nube y
              configurar alertas de precio objetivo por correo electrónico. Al
              generar un enlace público para compartir una lista (por ejemplo,
              en Modo Regalo), aceptás que cualquier persona con dicho enlace
              pueda visualizar el nombre de la lista y los productos incluidos
              en ella.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-semibold text-foreground">
              5. Uso Aceptable y Propiedad Intelectual
            </h2>
            <p>
              Las marcas comerciales, nombres de tiendas, logotipos e imágenes
              de productos exhibidos pertenecen a sus respectivos propietarios y
              se muestran únicamente con fines identificativos e informativos
              para facilitar la comparación al consumidor. Queda prohibido el
              uso automatizado masivo o abusivo de nuestros endpoints con fines
              distintos al uso personal en la plataforma.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-semibold text-foreground">
              6. Limitación de Responsabilidad y Contacto
            </h2>
            <p>
              PrecioRadar no asume responsabilidad por transacciones celebradas
              entre el usuario y comercios terceros, demoras de entrega, errores
              de catálogo de las tiendas ni interrupciones temporales de acceso.
              Para consultas legales, soporte o reportes podés escribirnos en
              cualquier momento a{" "}
              <a
                href="mailto:contacto@precioradar.com"
                className="font-medium text-foreground underline underline-offset-4"
              >
                contacto@precioradar.com
              </a>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
