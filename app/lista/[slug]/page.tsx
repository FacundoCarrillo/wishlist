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
import type {
  CoverThemeId,
  GiftClaimRecord,
  WishlistEventType,
} from "@/lib/event-lists";
import { fetchSharedListClaimsFromCloud } from "@/lib/wishlist-storage";
import { cn } from "@/lib/utils";

interface SharedListPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ d?: string }>;
}

async function resolveSharedListBundle(
  slug: string,
  encodedSnapshot?: string
): Promise<{
  payload: SharedWishlistPayload;
  initialClaims: GiftClaimRecord[];
  isCloudBacked: boolean;
} | null> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("shared_lists")
      .select(
        "title, event_type, event_date, cover_theme, welcome_message, has_shipping_address, surprise_mode, items_snapshot"
      )
      .eq("slug", slug)
      .maybeSingle();

    if (!error && data && Array.isArray(data.items_snapshot)) {
      const claims = (await fetchSharedListClaimsFromCloud(supabase, slug)) ?? [];
      return {
        payload: {
          t: data.title,
          et: (data.event_type as WishlistEventType) || "personal",
          ed: data.event_date ?? undefined,
          ct: (data.cover_theme as CoverThemeId) || "aurora",
          wm: data.welcome_message ?? undefined,
          ha: Boolean(data.has_shipping_address),
          sm: Boolean(data.surprise_mode),
          items: data.items_snapshot as unknown as SharedWishlistItem[],
        },
        initialClaims: claims,
        isCloudBacked: true,
      };
    }

    // Fallback si la tabla tiene el esquema anterior sin columnas de evento
    if (error) {
      const legacy = await supabase
        .from("shared_lists")
        .select("title, items_snapshot")
        .eq("slug", slug)
        .maybeSingle();

      if (legacy.data && Array.isArray(legacy.data.items_snapshot)) {
        return {
          payload: {
            t: legacy.data.title,
            items: legacy.data.items_snapshot as unknown as SharedWishlistItem[],
          },
          initialClaims: [],
          isCloudBacked: true,
        };
      }
    }
  } catch {
    // Continuar al fallback por snapshot en URL
  }

  const decoded = decodeSharedListSnapshot(encodedSnapshot);
  if (!decoded) return null;

  return {
    payload: decoded,
    initialClaims: [],
    isCloudBacked: false,
  };
}

export async function generateMetadata({
  params,
  searchParams,
}: SharedListPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { d } = await searchParams;
  const bundle = await resolveSharedListBundle(slug, d);

  if (!bundle) {
    return {
      title: "Lista de regalos — PrecioRadar",
    };
  }

  const count = bundle.payload.items.length;
  return {
    title: `${bundle.payload.t} (${count} regalos) — PrecioRadar`,
    description:
      bundle.payload.wm ||
      `Mirá la lista colaborativa «${bundle.payload.t}», compará precios entre tiendas y reservá tu regalo sin crear cuenta.`,
    openGraph: {
      title: `${bundle.payload.t} — Lista Colaborativa en PrecioRadar`,
      description: `${count} ideas de regalo con precios comparados en vivo, reserva sin repetirse y opción de vaquita grupal.`,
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
  const bundle = await resolveSharedListBundle(slug, d);

  if (!bundle || bundle.payload.items.length === 0) {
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

  return (
    <SharedListView
      slug={slug}
      payload={bundle.payload}
      initialClaims={bundle.initialClaims}
      isCloudBacked={bundle.isCloudBacked}
    />
  );
}

function SharedListFallback() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
      <Skeleton className="h-48 w-full rounded-3xl" />
      <Skeleton className="h-16 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-88 rounded-xl" />
        <Skeleton className="h-88 rounded-xl" />
        <Skeleton className="h-88 rounded-xl" />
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
