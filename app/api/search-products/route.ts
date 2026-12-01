import { NextResponse } from "next/server";
import { searchProductsMultiStore } from "@/lib/product-search";
import { buildRateLimitResponse, checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const rateLimit = checkRateLimit(request, {
    namespace: "api-search-products",
    limit: 25,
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
          "El cuerpo de la petición debe ser un JSON válido con { query }.",
      },
      { status: 400 }
    );
  }

  const query =
    typeof body === "object" &&
    body !== null &&
    "query" in body &&
    typeof (body as { query: unknown }).query === "string"
      ? (body as { query: string }).query.trim()
      : "";

  if (query.length < 2) {
    return NextResponse.json(
      {
        error:
          "El campo 'query' es obligatorio y debe tener al menos 2 caracteres.",
      },
      { status: 400 }
    );
  }

  try {
    const payload = await searchProductsMultiStore(query);
    return NextResponse.json(payload, { status: 200 });
  } catch {
    return NextResponse.json(
      {
        error:
          "Ocurrió un error inesperado al buscar productos en múltiples tiendas.",
      },
      { status: 500 }
    );
  }
}
