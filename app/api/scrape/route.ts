import { NextResponse } from "next/server";
import { ScrapeError, scrapeProductFromUrl } from "@/lib/scraper";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "El cuerpo de la petición debe ser un JSON válido con { url }." },
      { status: 400 }
    );
  }

  const rawUrl =
    typeof body === "object" &&
    body !== null &&
    "url" in body &&
    typeof (body as { url: unknown }).url === "string"
      ? (body as { url: string }).url
      : "";

  if (!rawUrl.trim()) {
    return NextResponse.json(
      { error: "El campo 'url' es obligatorio." },
      { status: 400 }
    );
  }

  try {
    const product = await scrapeProductFromUrl(rawUrl);
    return NextResponse.json(product, { status: 200 });
  } catch (error) {
    if (error instanceof ScrapeError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      {
        error:
          "Ocurrió un error inesperado al intentar obtener los datos del producto.",
      },
      { status: 500 }
    );
  }
}
