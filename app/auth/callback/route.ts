import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const nextPath = request.nextUrl.searchParams.get("next") ?? "/";
  const safePath = nextPath.startsWith("/") ? nextPath : "/";

  if (code) {
    try {
      const supabase = await createClient();
      await supabase.auth.exchangeCodeForSession(code);
    } catch {
      // Si el código expiró o falló, redirigimos igualmente al inicio
    }
  }

  return NextResponse.redirect(new URL(safePath, request.url));
}
