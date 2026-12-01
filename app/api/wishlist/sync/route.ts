import { NextResponse } from "next/server";
import { buildRateLimitResponse, checkRateLimit } from "@/lib/rate-limit";
import { validateAndNormalizeTargetUrl, extractStoreDomain } from "@/lib/scraper";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const rl = checkRateLimit(request, {
    namespace: "wishlist-sync",
    limit: 30,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return buildRateLimitResponse(rl.retryAfterSeconds);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "El cuerpo de la petición debe ser JSON válido." },
      { status: 400 }
    );
  }

  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ error: "Payload inválido." }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const rawUrl = typeof record.url === "string" ? record.url.trim() : "";
  const title = typeof record.title === "string" ? record.title.trim() : "";
  const imageUrl =
    typeof record.imageUrl === "string" && record.imageUrl.trim()
      ? record.imageUrl.trim()
      : null;
  const currency =
    typeof record.currency === "string" && record.currency.trim()
      ? record.currency.trim().toUpperCase()
      : "ARS";
  const price =
    typeof record.currentPrice === "number" && Number.isFinite(record.currentPrice)
      ? record.currentPrice
      : 0;
  const collectionName =
    typeof record.collection === "string" && record.collection.trim()
      ? record.collection.trim()
      : "Setup";
  const targetPrice =
    typeof record.targetPrice === "number" &&
    Number.isFinite(record.targetPrice) &&
    record.targetPrice > 0
      ? record.targetPrice
      : null;
  const alertWhatsapp =
    typeof record.alertWhatsapp === "string" && record.alertWhatsapp.trim()
      ? record.alertWhatsapp.trim()
      : null;
  const notifyInstallments = Boolean(record.notifyInstallments);

  if (!rawUrl || !title || price <= 0) {
    return NextResponse.json(
      { error: "URL, título y precio mayor a 0 son obligatorios." },
      { status: 400 }
    );
  }

  let normalizedUrl: string;
  let storeDomain: string;
  try {
    const parsed = validateAndNormalizeTargetUrl(rawUrl);
    normalizedUrl = parsed.toString();
    storeDomain =
      typeof record.storeDomain === "string" && record.storeDomain.trim()
        ? record.storeDomain.trim().toLowerCase()
        : extractStoreDomain(parsed.hostname);
  } catch {
    return NextResponse.json(
      { error: "La URL del producto no es válida." },
      { status: 400 }
    );
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const { data, error } = await supabase.rpc(
      "upsert_user_wishlist_product",
      {
        p_url: normalizedUrl,
        p_title: title,
        p_image_url: imageUrl,
        p_store_domain: storeDomain,
        p_price: price,
        p_currency: currency,
        p_collection_name: collectionName,
        p_target_price: targetPrice,
        p_alert_email: user.email ?? null,
        p_alert_whatsapp: alertWhatsapp,
        p_notify_installments: notifyInstallments,
      }
    );

    if (error || !data || typeof data !== "object" || Array.isArray(data)) {
      return NextResponse.json(
        {
          error:
            error?.message || "No se pudo sincronizar el producto en Supabase.",
        },
        { status: 422 }
      );
    }

    const resultObj = data as {
      product_id?: string;
      wishlist_item_id?: string;
    };

    return NextResponse.json(
      {
        productId: resultObj.product_id ?? null,
        wishlistItemId: resultObj.wishlist_item_id ?? null,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Error inesperado al sincronizar con la nube." },
      { status: 500 }
    );
  }
}
