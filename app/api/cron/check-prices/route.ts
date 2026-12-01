import { NextResponse, type NextRequest } from "next/server";
import {
  createAdminOrAnonClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";
import { scrapeProductFromUrl } from "@/lib/scraper";
import { sendPriceDropAlertEmail } from "@/lib/emails";

const MAX_PRODUCTS_PER_RUN = 20;
const BATCH_CONCURRENCY = 4;
const MAX_CONSECUTIVE_FAILURES = 5;
const HISTORY_HEARTBEAT_MS = 12 * 60 * 60 * 1000;

type ProductRow = Database["public"]["Tables"]["products"]["Row"];

interface ProductCheckOutcome {
  id: string;
  title: string;
  oldPrice: number;
  newPrice: number | null;
  status: string;
  updated: boolean;
  failed: boolean;
  alertsSent: number;
  alertsSimulated: number;
}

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

function shouldRecordHistoryPoint(
  oldPrice: number,
  newPrice: number,
  lastCheckedAtIso: string
): boolean {
  if (Math.abs(newPrice - oldPrice) >= 0.01) {
    return true;
  }
  const previousMs = Date.parse(lastCheckedAtIso);
  if (!Number.isFinite(previousMs)) {
    return true;
  }
  return Date.now() - previousMs >= HISTORY_HEARTBEAT_MS;
}

async function processSingleProduct(
  supabase: ReturnType<typeof createAdminOrAnonClient>,
  product: ProductRow
): Promise<ProductCheckOutcome> {
  const oldPrice = Number(product.current_price);
  const nowIso = new Date().toISOString();

  try {
    const scraped = await scrapeProductFromUrl(product.url);
    const newPrice = scraped.price;

    await supabase
      .from("products")
      .update({
        title: scraped.title || product.title,
        image_url: scraped.image_url ?? product.image_url,
        current_price: newPrice,
        currency: scraped.currency || product.currency,
        last_checked_at: nowIso,
        consecutive_failures: 0,
        last_error: null,
      })
      .eq("id", product.id);

    if (shouldRecordHistoryPoint(oldPrice, newPrice, product.last_checked_at)) {
      await supabase.from("price_history").insert({
        product_id: product.id,
        price: newPrice,
      });
    }

    let alertsSent = 0;
    let alertsSimulated = 0;

    const { data: subscribers } = await supabase
      .from("wishlist_items")
      .select(
        "id, user_id, target_price, alert_email, notify_installments, last_notified_price"
      )
      .eq("product_id", product.id);

    const hasZeroInterestInstallments = Boolean(
      scraped.installments_text &&
        /sin\s*inter[eé]s|s\/inter[eé]s/i.test(scraped.installments_text)
    );

    if (subscribers && subscribers.length > 0) {
      for (const sub of subscribers) {
        const target =
          sub.target_price !== null ? Number(sub.target_price) : null;
        const lastNotified =
          sub.last_notified_price !== null
            ? Number(sub.last_notified_price)
            : null;

        const reachedTarget = target !== null && newPrice <= target;
        const droppedSignificantly = oldPrice > 0 && newPrice < oldPrice * 0.97;
        const installmentsTriggered = Boolean(
          sub.notify_installments && hasZeroInterestInstallments
        );

        if (
          (reachedTarget || droppedSignificantly || installmentsTriggered) &&
          lastNotified !== newPrice
        ) {
          let recipientEmail = sub.alert_email?.trim() || null;

          if (!recipientEmail) {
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
              installmentsText: scraped.installments_text,
              triggeredByInstallments:
                installmentsTriggered && !reachedTarget && !droppedSignificantly,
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

    return {
      id: product.id,
      title: product.title,
      oldPrice,
      newPrice,
      status: "updated",
      updated: true,
      failed: false,
      alertsSent,
      alertsSimulated,
    };
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : "scrape_failed";
    const nextFailures = (product.consecutive_failures ?? 0) + 1;

    // Anti poison-pill: rotar el producto al final de la cola y registrar fallos consecutivos
    await supabase
      .from("products")
      .update({
        last_checked_at: nowIso,
        consecutive_failures: nextFailures,
        last_error: errorMessage.slice(0, 240),
      })
      .eq("id", product.id);

    return {
      id: product.id,
      title: product.title,
      oldPrice,
      newPrice: null,
      status:
        nextFailures >= MAX_CONSECUTIVE_FAILURES
          ? `paused_after_${nextFailures}_failures: ${errorMessage}`
          : `retry_scheduled (${nextFailures}/${MAX_CONSECUTIVE_FAILURES}): ${errorMessage}`,
      updated: false,
      failed: true,
      alertsSent: 0,
      alertsSimulated: 0,
    };
  }
}

async function runPriceCheckJob(request: NextRequest) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json(
      { error: "No autorizado. CRON_SECRET inválido o ausente." },
      { status: 401 }
    );
  }

  if (!hasServiceRoleKey()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "SUPABASE_SERVICE_ROLE_KEY es obligatoria para que el Cron Job actualice productos y procese alertas con RLS estricto.",
      },
      { status: 503 }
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

  const { data: products, error: fetchError } = await supabase
    .from("products")
    .select("*")
    .lt("consecutive_failures", MAX_CONSECUTIVE_FAILURES)
    .order("last_checked_at", { ascending: true })
    .limit(MAX_PRODUCTS_PER_RUN);

  if (fetchError) {
    return NextResponse.json(
      {
        ok: false,
        checked: 0,
        updated: 0,
        failed: 0,
        alertsSent: 0,
        message:
          "No se pudo leer la tabla products. Asegurate de tener actualizado supabase/schema.sql.",
        detail: fetchError.message,
      },
      { status: 500 }
    );
  }

  if (!products || products.length === 0) {
    return NextResponse.json({
      ok: true,
      checked: 0,
      updated: 0,
      failed: 0,
      alertsSent: 0,
      message:
        "No hay productos activos pendientes de verificación en la cola.",
    });
  }

  const outcomes: ProductCheckOutcome[] = [];

  for (let i = 0; i < products.length; i += BATCH_CONCURRENCY) {
    const batch = products.slice(i, i + BATCH_CONCURRENCY);
    const settled = await Promise.allSettled(
      batch.map((product) => processSingleProduct(supabase, product))
    );

    for (const item of settled) {
      if (item.status === "fulfilled") {
        outcomes.push(item.value);
      }
    }
  }

  const checked = outcomes.length;
  const updated = outcomes.filter((o) => o.updated).length;
  const failed = outcomes.filter((o) => o.failed).length;
  const alertsSent = outcomes.reduce((acc, o) => acc + o.alertsSent, 0);
  const alertsSimulated = outcomes.reduce(
    (acc, o) => acc + o.alertsSimulated,
    0
  );

  return NextResponse.json({
    ok: true,
    checked,
    updated,
    failed,
    alertsSent,
    alertsSimulated,
    details: outcomes.map(({ id, title, oldPrice, newPrice, status }) => ({
      id,
      title,
      oldPrice,
      newPrice,
      status,
    })),
  });
}

export async function GET(request: NextRequest) {
  return runPriceCheckJob(request);
}

export async function POST(request: NextRequest) {
  return runPriceCheckJob(request);
}
