import { after, NextResponse, type NextRequest } from "next/server";
import {
  applyAffiliateParams,
  getCleanStoreDomain,
  isTrustedStoreRedirectUrl,
} from "@/lib/affiliates";
import { createAdminOrAnonClient } from "@/lib/supabase/admin";
import { MOCK_WISHLIST_PRODUCTS } from "@/lib/wishlist";

interface GoRouteContext {
  params: Promise<{ id: string }>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest, { params }: GoRouteContext) {
  const { id } = await params;
  const isUuid = UUID_REGEX.test(id);
  const isExternalOffer = request.nextUrl.searchParams.get("offer") === "1";
  const queryUrl = request.nextUrl.searchParams.get("url")?.trim() ?? "";

  let rawTargetUrl = "";
  let resolvedFromTrustedRecord = false;

  // 1. Si no es una oferta externa y el ID es un UUID real, buscar primero en Supabase
  if (!isExternalOffer && isUuid) {
    try {
      const supabase = createAdminOrAnonClient();
      const { data } = await supabase
        .from("products")
        .select("url")
        .eq("id", id)
        .maybeSingle();

      if (data?.url) {
        rawTargetUrl = data.url;
        resolvedFromTrustedRecord = true;
      }
    } catch {
      // Continuar a los fallbacks seguros
    }
  }

  // 2. Buscar en datos de muestra locales si coincide por ID
  if (!rawTargetUrl && !isExternalOffer) {
    const matchedProduct = MOCK_WISHLIST_PRODUCTS.find(
      (product) => product.id === id
    );
    if (matchedProduct) {
      rawTargetUrl = matchedProduct.productUrl;
      resolvedFromTrustedRecord = true;
    }
  }

  // 3. Si viene por query param (?url=...), validar estrictamente contra allowlist o catálogo conocido
  if (!rawTargetUrl && queryUrl) {
    if (isTrustedStoreRedirectUrl(queryUrl)) {
      rawTargetUrl = queryUrl;
    } else {
      // Permitir únicamente si el dominio exacto ya pertenece a un producto registrado en nuestra base
      try {
        const candidateUrl = new URL(queryUrl);
        if (
          (candidateUrl.protocol === "http:" ||
            candidateUrl.protocol === "https:") &&
          !candidateUrl.username &&
          !candidateUrl.password
        ) {
          const candidateDomain = getCleanStoreDomain(candidateUrl.hostname);
          const supabase = createAdminOrAnonClient();
          const { data: existingStore } = await supabase
            .from("products")
            .select("id")
            .eq("store_domain", candidateDomain)
            .limit(1)
            .maybeSingle();

          if (existingStore?.id) {
            rawTargetUrl = queryUrl;
          }
        }
      } catch {
        rawTargetUrl = "";
      }

      if (!rawTargetUrl) {
        return NextResponse.json(
          {
            error:
              "El dominio de destino no está autorizado por seguridad (protección contra Open Redirect).",
          },
          { status: 403 }
        );
      }
    }
  }

  if (!rawTargetUrl) {
    return NextResponse.json(
      {
        error:
          "No se encontró la URL de destino para el producto solicitado.",
      },
      { status: 404 }
    );
  }

  try {
    const { finalUrl, storeDomain } = applyAffiliateParams(rawTargetUrl);

    // Registrar clic saliente usando after() de Next.js 16 (extiende waitUntil en Serverless sin sumar latencia)
    after(async () => {
      try {
        const supabase = createAdminOrAnonClient();
        await supabase.from("outbound_clicks").insert({
          product_id: isUuid && resolvedFromTrustedRecord ? id : null,
          store_domain: storeDomain,
          destination_url: finalUrl,
        });
      } catch {
        // No interrumpir si la analítica falla
      }
    });

    const response = NextResponse.redirect(finalUrl, 302);
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return NextResponse.json(
      { error: "La URL de destino proporcionada no es válida." },
      { status: 400 }
    );
  }
}
