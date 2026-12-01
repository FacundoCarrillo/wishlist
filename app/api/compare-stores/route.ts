import { NextResponse } from "next/server";
import { buildRateLimitResponse, checkRateLimit } from "@/lib/rate-limit";
import { searchProductAcrossStores } from "@/lib/store-search";

export async function POST(request: Request) {
  const rateLimit = checkRateLimit(request, {
    namespace: "api-compare-stores",
    limit: 20,
    windowMs: 60_000,
  });
  if (!rateLimit.allowed) {
    return buildRateLimitResponse(rateLimit.retryAfterSeconds);
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        error:
          "El cuerpo de la petición debe ser JSON válido con { title, currentUrl?, currency? }.",
      },
      { status: 400 }
    );
  }

  if (typeof body !== "object" || body === null) {
    return NextResponse.json(
      { error: "Parámetros inválidos." },
      { status: 400 }
    );
  }

  const record = body as Record<string, unknown>;
  const title = typeof record.title === "string" ? record.title.trim() : "";
  const currentUrl =
    typeof record.currentUrl === "string" ? record.currentUrl.trim() : "";
  const currency =
    typeof record.currency === "string" && record.currency.trim()
      ? record.currency.trim().toUpperCase()
      : "ARS";
  const currentPrice =
    typeof record.currentPrice === "number" &&
    Number.isFinite(record.currentPrice)
      ? record.currentPrice
      : undefined;

  if (!title) {
    return NextResponse.json(
      { error: "El campo 'title' es obligatorio." },
      { status: 400 }
    );
  }

  try {
    const result = await searchProductAcrossStores({
      title,
      currentUrl: currentUrl || undefined,
      currency,
      currentPrice,
    });

    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "No pudimos comparar tiendas en este momento." },
      { status: 500 }
    );
  }
}
