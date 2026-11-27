import { NextResponse } from "next/server";
import { searchProductAcrossStores } from "@/lib/store-search";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        error:
          "El cuerpo de la petición debe ser JSON válido con { title, currentUrl, currency }.",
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
    typeof record.currentPrice === "number" && Number.isFinite(record.currentPrice)
      ? record.currentPrice
      : undefined;

  if (!title || !currentUrl) {
    return NextResponse.json(
      { error: "Los campos 'title' y 'currentUrl' son obligatorios." },
      { status: 400 }
    );
  }

  const result = await searchProductAcrossStores({
    title,
    currentUrl,
    currency,
    currentPrice,
  });

  return NextResponse.json(result, { status: 200 });
}
