import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

function readValidKey(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (
    !trimmed ||
    trimmed.startsWith("tu_") ||
    trimmed.includes("tu-proyecto")
  ) {
    return null;
  }
  return trimmed;
}

export function hasServiceRoleKey(): boolean {
  return readValidKey(process.env.SUPABASE_SERVICE_ROLE_KEY) !== null;
}

/**
 * Cliente administrativo de Supabase para tareas exclusivas de backend (Cron Jobs,
 * sincronización del catálogo global y escritura analítica).
 * Ignora valores placeholder de ejemplo como "tu_supabase_service_role_key".
 */
export function createAdminOrAnonClient() {
  const supabaseUrl = readValidKey(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceKey =
    readValidKey(process.env.SUPABASE_SERVICE_ROLE_KEY) ??
    readValidKey(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o las credenciales válidas de Supabase."
    );
  }

  return createSupabaseClient<Database>(supabaseUrl, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
