import { NextResponse, type NextRequest } from "next/server";
import { createAdminOrAnonClient } from "@/lib/supabase/admin";
import { scrapeProductFromUrl } from "@/lib/scraper";
import { sendPriceDropAlertEmail } from "@/lib/emails";

function isAuthorizedCronRequest(request: NextRequest): boolean {
  const expectedSecret = process.env.CRON_SECRET?.trim();
  if (!expectedSecret) return false;

  const authHeader = request.headers.get("authorization");
  if (authHeader === `Bearer ${expectedSecret}`) {
    return true;
  }

  const querySecret = request.nextUrl.searchParams.get("secret")?.trim();
  return querySecret === expectedSecret;
}

async function runPriceCheckJob(request: NextRequest) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json(
      { error: "No autorizado. CRON_SECRET inválido o ausente." },
      { status: 401 }
    );
  }

  let supabase;
  try {
    supabase = createAdminOrAnonClient();
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Configuración de Supabase incompleta.",
      },
      { status: 500 }
    );
  }

  // Consultar hasta 10 productos con verificación más antigua
  const { data: products, error: fetchError } = await supabase
    .from("products")
    .select("*")
    .order("last_checked_at", { ascending: true })
    .limit(10);

  if (fetchError) {
    return NextResponse.json(
      {
        ok: false,
        checked: 0,
        updated: 0,
        alertsSent: 0,
        message:
          "No se pudo leer la tabla products. Asegurate de haber ejecutado supabase/schema.sql.",
        detail: fetchError.message,
      },
      { status: 200 }
    );
  }

  if (!products || products.length === 0) {
    return NextResponse.json({
      ok: true,
      checked: 0,
      updated: 0,
      alertsSent: 0,
      message: "No hay productos registrados en Supabase para verificar todavía.",
    });
  }

  let checked = 0;
  let updated = 0;
  let alertsSent = 0;
  let alertsSimulated = 0;
  const details: Array<{
    id: string;
    title: string;
    oldPrice: number;
    newPrice: number | null;
    status: string;
  }> = [];

  for (const product of products) {
    checked += 1;
    const oldPrice = Number(product.current_price);

    try {
      const scraped = await scrapeProductFromUrl(product.url);
      const newPrice = scraped.price;

      // Actualizar producto y registrar punto en historial
      await supabase
        .from("products")
        .update({
          title: scraped.title || product.title,
          image_url: scraped.image_url ?? product.image_url,
          current_price: newPrice,
          currency: scraped.currency || product.currency,
          last_checked_at: new Date().toISOString(),
        })
        .eq("id", product.id);

      await supabase.from("price_history").insert({
        product_id: product.id,
        price: newPrice,
      });

      updated += 1;

      // Buscar usuarios suscriptos a este producto para notificar si bajó o alcanzó target_price
      const { data: subscribers } = await supabase
        .from("wishlist_items")
        .select("id, user_id, target_price, alert_email, last_notified_price")
        .eq("product_id", product.id);

      if (subscribers && subscribers.length > 0) {
        for (const sub of subscribers) {
          const target =
            sub.target_price !== null ? Number(sub.target_price) : null;
          const lastNotified =
            sub.last_notified_price !== null
              ? Number(sub.last_notified_price)
              : null;

          const reachedTarget = target !== null && newPrice <= target;
          const droppedSignificantly = newPrice < oldPrice * 0.97;

          if (
            (reachedTarget || droppedSignificantly) &&
            lastNotified !== newPrice
          ) {
            let recipientEmail = sub.alert_email?.trim() || null;

            // Si tenemos SUPABASE_SERVICE_ROLE_KEY y falta alert_email, consultar auth.admin
            if (!recipientEmail && process.env.SUPABASE_SERVICE_ROLE_KEY) {
              const { data: userLookup } =
                await supabase.auth.admin.getUserById(sub.user_id);
              recipientEmail = userLookup.user?.email ?? null;
            }

            if (recipientEmail) {
              const emailRes = await sendPriceDropAlertEmail({
                toEmail: recipientEmail,
                productId: product.id,
                productTitle: scraped.title || product.title,
                productUrl: product.url,
                imageUrl: scraped.image_url ?? product.image_url,
                storeDomain: product.store_domain,
                previousPrice: oldPrice,
                newPrice,
                targetPrice: target,
                currency: scraped.currency || product.currency,
              });

              if (emailRes.sent || emailRes.simulated) {
                if (emailRes.sent) alertsSent += 1;
                if (emailRes.simulated) alertsSimulated += 1;

                await supabase
                  .from("wishlist_items")
                  .update({ last_notified_price: newPrice })
                  .eq("id", sub.id);
              }
            }
          }
        }
      }

      details.push({
        id: product.id,
        title: product.title,
        oldPrice,
        newPrice,
        status: "updated",
      });
    } catch (err) {
      details.push({
        id: product.id,
        title: product.title,
        oldPrice,
        newPrice: null,
        status: err instanceof Error ? err.message : "scrape_failed",
      });
    }
  }

  return NextResponse.json({
    ok: true,
    checked,
    updated,
    alertsSent,
    alertsSimulated,
    details,
  });
}

export async function GET(request: NextRequest) {
  return runPriceCheckJob(request);
}

export async function POST(request: NextRequest) {
  return runPriceCheckJob(request);
}
