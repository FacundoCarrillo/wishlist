import { NextResponse, type NextRequest } from "next/server";
import { buildRateLimitResponse, checkRateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

interface ClaimRouteContext {
  params: Promise<{ slug: string }>;
}

export async function POST(request: NextRequest, { params }: ClaimRouteContext) {
  const rl = checkRateLimit(request, {
    namespace: "shared-list-claim",
    limit: 12,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return buildRateLimitResponse(rl.retryAfterSeconds);
  }

  const { slug } = await params;
  const cleanSlug = slug?.trim();
  if (!cleanSlug || cleanSlug.length < 3) {
    return NextResponse.json(
      { error: "Identificador de lista inválido." },
      { status: 400 }
    );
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
    return NextResponse.json({ error: "Parámetros inválidos." }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const itemId = typeof record.itemId === "string" ? record.itemId.trim() : "";
  const claimType = record.claimType === "group" ? "group" : "full";
  const guestName =
    typeof record.guestName === "string" ? record.guestName.trim() : "";
  const guestMessage =
    typeof record.guestMessage === "string" && record.guestMessage.trim()
      ? record.guestMessage.trim().slice(0, 280)
      : null;
  const contributionAmount =
    claimType === "group" &&
    typeof record.contributionAmount === "number" &&
    Number.isFinite(record.contributionAmount) &&
    record.contributionAmount > 0
      ? record.contributionAmount
      : null;
  const currency =
    typeof record.currency === "string" && record.currency.trim()
      ? record.currency.trim().toUpperCase()
      : "ARS";
  const isAnonymous = Boolean(record.isAnonymous);

  if (!itemId || guestName.length < 2) {
    return NextResponse.json(
      { error: "Debes indicar el regalo y tu nombre (mínimo 2 letras)." },
      { status: 400 }
    );
  }

  if (claimType === "group" && contributionAmount === null) {
    return NextResponse.json(
      { error: "Ingresá un monto válido mayor a 0 para el aporte grupal." },
      { status: 400 }
    );
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("claim_shared_list_gift", {
      p_slug: cleanSlug,
      p_item_id: itemId,
      p_claim_type: claimType,
      p_guest_name: guestName,
      p_guest_message: guestMessage,
      p_contribution_amount: contributionAmount,
      p_currency: currency,
      p_is_anonymous: isAnonymous,
    });

    if (error || !data || typeof data !== "object" || Array.isArray(data)) {
      return NextResponse.json(
        {
          error:
            error?.message ||
            "No pudimos registrar la reserva en esta lista compartida.",
        },
        { status: 422 }
      );
    }

    const payload = data as {
      claim?: {
        id: string;
        item_id: string;
        claim_type: string;
        guest_name: string;
        guest_message: string | null;
        contribution_amount: number | null;
        currency: string;
        is_anonymous: boolean;
        created_at: string;
      };
      shipping_address?: string | null;
    };

    if (!payload.claim) {
      return NextResponse.json(
        { error: "Respuesta incompleta al registrar la reserva." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        claim: {
          id: payload.claim.id,
          itemId: payload.claim.item_id,
          claimType: payload.claim.claim_type === "group" ? "group" : "full",
          guestName: payload.claim.guest_name,
          guestMessage: payload.claim.guest_message,
          contributionAmount:
            payload.claim.contribution_amount !== null
              ? Number(payload.claim.contribution_amount)
              : null,
          currency: payload.claim.currency,
          isAnonymous: Boolean(payload.claim.is_anonymous),
          createdAt: payload.claim.created_at,
        },
        shippingAddress: payload.shipping_address ?? null,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Error inesperado al procesar la reserva del regalo." },
      { status: 500 }
    );
  }
}
