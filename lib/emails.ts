import { Resend } from "resend";
import { buildGoUrl } from "@/lib/affiliates";
import { formatPrice } from "@/lib/wishlist";

export interface PriceDropEmailInput {
  toEmail: string;
  productId: string;
  productTitle: string;
  productUrl: string;
  imageUrl: string | null;
  storeDomain: string;
  previousPrice: number;
  newPrice: number;
  targetPrice: number | null;
  currency: string;
  installmentsText?: string | null;
  triggeredByInstallments?: boolean;
}

export interface SendAlertResult {
  sent: boolean;
  simulated: boolean;
  id?: string;
  error?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendPriceDropAlertEmail(
  input: PriceDropEmailInput
): Promise<SendAlertResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "PrecioRadar <onboarding@resend.dev>";
  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000"
  ).replace(/\/$/, "");

  const goPath = buildGoUrl(input.productId, input.productUrl);
  const ctaUrl = `${appUrl}${goPath}`;

  const formattedNew = formatPrice(input.newPrice, input.currency);
  const formattedPrev = formatPrice(input.previousPrice, input.currency);
  const reachedTarget =
    input.targetPrice !== null && input.newPrice <= input.targetPrice;
  const installmentsOnly = Boolean(
    input.triggeredByInstallments && !reachedTarget && input.newPrice >= input.previousPrice
  );

  const subject = reachedTarget
    ? `🎯 ¡Meta alcanzada! ${input.productTitle} bajó a ${formattedNew}`
    : installmentsOnly
      ? `💳 ¡Cuotas sin interés! ${input.productTitle} en ${input.storeDomain}`
      : `📉 Bajó de precio: ${input.productTitle} ahora a ${formattedNew}`;

  const badgeLabel = reachedTarget
    ? "META DE PRECIO ALCANZADA"
    : installmentsOnly
      ? "CUOTAS SIN INTERÉS DETECTADAS"
      : "BAJADA DE PRECIO VERIFICADA";

  const safeTitle = escapeHtml(input.productTitle);
  const safeStore = escapeHtml(input.storeDomain);
  const safeInstallments = input.installmentsText
    ? escapeHtml(input.installmentsText)
    : null;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 28px 20px; color: #09090b; background-color: #ffffff;">
      <div style="margin-bottom: 20px;">
        <span style="display: inline-block; padding: 4px 10px; border-radius: 6px; border: 1px solid #16a34a; background-color: #f0fdf4; color: #16a34a; font-family: monospace; font-size: 11px; font-weight: 700; letter-spacing: 0.04em;">
          ${badgeLabel}
        </span>
      </div>

      <h1 style="font-size: 20px; line-height: 1.35; margin: 0 0 12px 0; color: #09090b;">
        ${safeTitle}
      </h1>

      <p style="font-size: 14px; color: #52525b; margin: 0 0 20px 0;">
        Detectamos una oportunidad verificada en <strong>${safeStore}</strong>:
      </p>

      <div style="border: 1px solid #e4e4e7; border-radius: 12px; padding: 18px; margin-bottom: 24px; background-color: #fafafa;">
        ${
          input.imageUrl
            ? `<img src="${escapeHtml(input.imageUrl)}" alt="${safeTitle}" style="max-height: 160px; width: auto; display: block; margin: 0 auto 16px auto; border-radius: 8px;" />`
            : ""
        }
        <div style="font-size: 28px; font-weight: 700; color: #16a34a; font-variant-numeric: tabular-nums;">
          ${escapeHtml(formattedNew)}
        </div>
        ${
          input.previousPrice > input.newPrice
            ? `<div style="font-size: 13px; color: #71717a; text-decoration: line-through; margin-top: 4px; font-variant-numeric: tabular-nums;">Antes: ${escapeHtml(formattedPrev)}</div>`
            : ""
        }
        ${
          safeInstallments
            ? `<div style="font-size: 12px; font-weight: 600; color: #09090b; margin-top: 8px;">💳 ${safeInstallments}</div>`
            : ""
        }
        ${
          input.targetPrice !== null
            ? `<div style="font-size: 12px; color: #16a34a; margin-top: 8px; font-variant-numeric: tabular-nums;">Tu meta configurada: ${escapeHtml(formatPrice(input.targetPrice, input.currency))}</div>`
            : ""
        }
      </div>

      <a href="${escapeHtml(ctaUrl)}" style="display: inline-block; background-color: #ff4f00; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 22px; border-radius: 8px;">
        Ver oferta en ${safeStore} →
      </a>

      <p style="font-size: 12px; color: #71717a; margin-top: 28px;">
        Enviado automáticamente por PrecioRadar. Los precios y cuotas pueden variar según stock de la tienda.
      </p>
    </div>
  `;

  // Si aún no se configuró RESEND_API_KEY, simular envío limpio sin romper el cron
  if (!apiKey || apiKey.startsWith("re_tu_")) {
    return {
      sent: false,
      simulated: true,
    };
  }

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [input.toEmail],
      subject,
      html,
    });

    if (error) {
      return {
        sent: false,
        simulated: false,
        error: error.message,
      };
    }

    return {
      sent: true,
      simulated: false,
      id: data?.id,
    };
  } catch (err) {
    return {
      sent: false,
      simulated: false,
      error: err instanceof Error ? err.message : "Error enviando email",
    };
  }
}
