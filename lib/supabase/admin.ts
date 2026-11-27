import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

/**
 * Cliente administrativo de Supabase para tareas de backend (ej. Cron Jobs).
 * Usa SUPABASE_SERVICE_ROLE_KEY si está disponible para consultar alertas globales;
 * de lo contrario usa NEXT_PUBLIC_SUPABASE_ANON_KEY como fallback seguro.
 */
export function createAdminOrAnonClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o las credenciales de Supabase."
    );
  }

  return createSupabaseClient<Database>(supabaseUrl, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
