import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

const SUPABASE_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.["VITE_SUPABASE_URL"]) ||
  (typeof process !== "undefined" && process.env?.["VITE_SUPABASE_URL"]) ||
  "https://smxyprskasfyhrceenhh.supabase.co";

const SUPABASE_KEY =
  (typeof import.meta !== "undefined" &&
    (import.meta.env?.["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
      import.meta.env?.["VITE_SUPABASE_ANON_KEY"])) ||
  (typeof process !== "undefined" &&
    (process.env?.["VITE_SUPABASE_PUBLISHABLE_KEY"] || process.env?.["VITE_SUPABASE_ANON_KEY"])) ||
  "sb_publishable_odgXaRw7UcaNI0LqpYRosg_eHbBtjai";

let clientInstance: SupabaseClient<Database> | null = null;

export function getSupabaseServiceRoleKey(): string {
  if (typeof window !== "undefined") return "";
  return (typeof process !== "undefined" && process.env?.["SUPABASE_SERVICE_ROLE_KEY"]) || "";
}

export function getSupabase(): SupabaseClient<Database> {
  if (!clientInstance) {
    clientInstance = createClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: typeof window !== "undefined",
        autoRefreshToken: typeof window !== "undefined",
        detectSessionInUrl: typeof window !== "undefined",
      },
    });
  }
  return clientInstance;
}

export function getSupabaseAdminClient(): SupabaseClient<Database> | null {
  if (typeof window !== "undefined") return null;
  const serviceRoleKey = getSupabaseServiceRoleKey();
  if (!SUPABASE_URL || !serviceRoleKey) return null;

  return createClient<Database>(SUPABASE_URL, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export const supabase = getSupabase();

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

export { SUPABASE_URL, SUPABASE_KEY };
