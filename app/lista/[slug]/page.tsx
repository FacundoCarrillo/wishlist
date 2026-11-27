import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SharedListView } from "@/components/shared-list-view";
import { createClient } from "@/lib/supabase/server";
import {
  decodeSharedListSnapshot,
  type SharedWishlistItem,
  type SharedWishlistPayload,
} from "@/lib/share-lists";
import { cn } from "@/lib/utils";

interface SharedListPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ d?: string }>;
}

async function resolveSharedList(
  slug: string,
  encodedSnapshot?: string
): Promise<SharedWishlistPayload | null> {
  // 1. Intentar leer desde Supabase (shared_lists) si existe
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("shared_lists")
      .select("title, items_snapshot")
      .eq("slug", slug)
      .maybeSingle();

    if (data && Array.isArray(data.items_snapshot)) {
      return {
        t: data.title,
        items: data.items_snapshot as unknown as SharedWishlistItem[],
      };
    }
  } catch {
    // Fallback al snapshot codificado en la URL si la tabla aún no fue creada
  }

  // 2. Fallback universal sin estado (?d=...)
  return decodeSharedListSnapshot(encodedSnapshot);
}

export async function generateMetadata({
  params,
  searchParams,
}: SharedListPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { d } = await searchParams;
  const resolved = await resolveSharedList(slug, d);

  if (!resolved) {
    return {
      title: "Lista compartida — PrecioRadar",
    };
  }

  const count = resolved.items.length;
  return {
    title: `${resolved.t} (${count} productos) — PrecioRadar`,
    description: `Mirá la wishlist «${resolved.t}» con precios monitoreados en tiempo real en PrecioRadar.`,
    openGraph: {
      title: `${resolved.t} — Wishlist en PrecioRadar`,
      description: `${count} productos seleccionados con seguimiento inteligente de precios y Modo Regalo.`,
      type: "website",
    },
  };
}

async function SharedListContent({
  params,
  searchParams,
}: SharedListPageProps) {
  const { slug } = await params;
  const { d } = await searchParams;
  const resolved = await resolveSharedList(slug, d);

  if (!resolved || resolved.items.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <Sparkles className="size-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold">
          No encontramos esta lista compartida
        </h1>
        <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
          Es posible que el enlace esté incompleto o que la lista haya sido
          eliminada.
        </p>
        <Link
          href="/"
          className={cn(buttonVariants({ variant: "default" }), "mt-6")}
        >
          Ir a PrecioRadar
        </Link>
      </div>
    );
  }

  return <SharedListView slug={slug} payload={resolved} />;
}

function SharedListFallback() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
      <Skeleton className="h-36 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}

export default function SharedListPage(props: SharedListPageProps) {
  return (
    <Suspense fallback={<SharedListFallback />}>
      <SharedListContent {...props} />
    </Suspense>
  );
}
