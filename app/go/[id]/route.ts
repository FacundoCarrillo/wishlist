import { NextResponse, type NextRequest } from "next/server";
import { applyAffiliateParams } from "@/lib/affiliates";
import { createClient } from "@/lib/supabase/server";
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

  let rawTargetUrl = isExternalOffer ? queryUrl : "";

  // 1. Si no es una oferta externa y el ID es un UUID real, buscar primero en Supabase
  if (!rawTargetUrl && isUuid) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("products")
        .select("url")
        .eq("id", id)
        .maybeSingle();

      if (data?.url) {
        rawTargetUrl = data.url;
      }
    } catch {
      // Si Supabase no tiene la tabla creada aún, usar los fallbacks locales
    }
  }

  // 2. Buscar en datos mock si no se resolvió desde Supabase
  if (!rawTargetUrl) {
    const matchedProduct = MOCK_WISHLIST_PRODUCTS.find(
      (product) => product.id === id
    );
    if (matchedProduct) {
      rawTargetUrl = matchedProduct.productUrl;
    }
  }

  // 3. Fallback a URL codificada por query param (?url=...)
  if (!rawTargetUrl) {
    rawTargetUrl = queryUrl;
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

    // Registrar clic saliente en Supabase sin bloquear ni demorar la redirección
    void (async () => {
      try {
        const supabase = await createClient();
        await supabase.from("outbound_clicks").insert({
          product_id: isUuid ? id : null,
          store_domain: storeDomain,
          destination_url: finalUrl,
        });
      } catch {
        // Ignorar silenciosamente si la tabla outbound_clicks aún no fue ejecutada
      }
    })();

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
