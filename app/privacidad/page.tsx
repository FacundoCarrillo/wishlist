import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Política de Privacidad — PrecioRadar",
  description:
    "Política de privacidad de PrecioRadar sobre cuentas de usuario, alertas por correo electrónico, almacenamiento local y enlaces de afiliados.",
};

export default function PrivacidadPage() {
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
                Privacidad y Datos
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
            <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            Protección de datos
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Política de Privacidad
          </h1>
          <p className="text-sm text-muted-foreground">
            Última actualización: Noviembre de 2026
          </p>
        </div>

        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
          <section className="space-y-2.5">
            <h2 className="text-lg font-semibold text-foreground">
              1. Información que Recopilamos
            </h2>
            <p>
              En <strong>PrecioRadar</strong> recolectamos únicamente los datos
              mínimos necesarios para ofrecerte seguimiento de precios y
              organización de tus listas:
            </p>
            <ul className="list-inside list-disc space-y-1.5 pl-1">
              <li>
                <strong className="text-foreground">Datos de cuenta:</strong> si
                elegís registrarte o iniciar sesión (gestionado mediante{" "}
                <em>Supabase Auth</em>), almacenamos tu dirección de correo
                electrónico y credenciales cifradas.
              </li>
              <li>
                <strong className="text-foreground">
                  Listas y preferencias de monitoreo:
                </strong>{" "}
                las URLs de productos que decidís seguir, las carpetas creadas y
                el precio objetivo configurado para tus alertas, protegidos con
                políticas de seguridad a nivel de fila (<em>Row Level Security</em>
                ) para que solo vos accedas a tus ítems privados.
              </li>
              <li>
                <strong className="text-foreground">
                  Métricas técnicas anónimas de salida:
                </strong>{" "}
                cuando visitás una tienda mediante nuestra pasarela de compra,
                registramos de forma agregada y no identificable el dominio de
                destino para medir el funcionamiento del servicio.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5 rounded-2xl border bg-card p-5">
            <h2 className="text-lg font-semibold text-foreground">
              2. Almacenamiento Local en tu Navegador (LocalStorage y Cookies)
            </h2>
            <p>
              Para que puedas usar PrecioRadar sin obligación de abrir una
              cuenta, utilizamos el almacenamiento local de tu propio navegador
              (<code>localStorage</code>) y cookies estrictamente técnicas:
            </p>
            <ul className="list-inside list-disc space-y-1.5 pl-1">
              <li>
                Guardar tus productos, carpetas y comparativas cuando navegás en
                modo invitado.
              </li>
              <li>
                Recordar tu preferencia visual entre modo claro, oscuro o
                sistema.
              </li>
              <li>
                Mantener tu sesión autenticada activa de manera segura y
                recordar reservas locales en el Modo Regalo de listas
                compartidas.
              </li>
            </ul>
            <p>
              Podés borrar estos datos locales en cualquier momento desde la
              configuración de tu navegador.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-semibold text-foreground">
              3. Envío de Correos Electrónicos y Alertas
            </h2>
            <p>
              Utilizamos tu dirección de email exclusivamente para dos fines
              transaccionales, procesados a través de nuestro proveedor{" "}
              <strong>Resend</strong>:
            </p>
            <ul className="list-inside list-disc space-y-1.5 pl-1">
              <li>
                Enviarte enlaces de confirmación o acceso rápido (
                <em>Magic Link</em>) cuando vos lo solicitás.
              </li>
              <li>
                Notificarte cuando un producto de tu wishlist alcanza el precio
                objetivo o registra una baja relevante.
              </li>
            </ul>
            <p>
              <strong className="text-foreground">
                No vendemos, alquilamos ni cedemos tu correo electrónico a
                terceros
              </strong>{" "}
              ni enviamos publicidad no solicitada. Podés quitar cualquier
              alerta de precio con un clic desde cada tarjeta de tu lista.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-semibold text-foreground">
              4. Enlaces hacia Tiendas Externas y Redes de Afiliados
            </h2>
            <p>
              Al hacer clic para visitar una tienda externa desde PrecioRadar,
              abandonás nuestro sitio y pasás a regirte por la política de
              privacidad y cookies del comercio de destino. Nuestros enlaces de
              salida pueden emplear parámetros de atribución de redes de
              afiliados autorizadas (<strong>Mercado Libre Afiliados</strong>,{" "}
              <strong>Amazon Associates</strong>, <strong>Awin</strong> y{" "}
              <strong>Skimlinks</strong>), las cuales pueden utilizar cookies de
              atribución estándar en el sitio del comercio para reconocer que la
              visita provino de PrecioRadar, sin identificar datos personales
              tuyos ante nosotros.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-lg font-semibold text-foreground">
              5. Tus Derechos y Contacto
            </h2>
            <p>
              Tenés derecho a acceder, actualizar, exportar o solicitar la
              eliminación total de tu cuenta y tus datos almacenados en nuestros
              servidores en cualquier momento. Para ejercer estos derechos o
              realizarnos cualquier consulta de privacidad, escribinos a{" "}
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
