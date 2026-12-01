import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|go/.*|api/scrape|api/search-products|api/compare-stores|api/shared-lists/.*|api/cron/.*|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
