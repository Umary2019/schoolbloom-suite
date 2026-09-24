import { isSupabaseConfigured, supabase, SUPABASE_URL } from "./client";

export interface SupabaseHealthStatus {
  clientConnected: boolean;
  databaseConfigured: boolean;
  authConfigured: boolean;
  details: {
    url: string;
    authError?: string;
    dbMessage?: string;
  };
}

export async function checkSupabaseHealth(): Promise<SupabaseHealthStatus> {
  if (!isSupabaseConfigured()) {
    return {
      clientConnected: false,
      databaseConfigured: false,
      authConfigured: false,
      details: {
        url: "",
        dbMessage: "Missing Supabase URL or publishable key in environment.",
      },
    };
  }

  let authConfigured = false;
  let clientConnected = false;
  let databaseConfigured = false;
  let authError: string | undefined;
  let dbMessage = "";

  try {
    const { error: sessionError } = await supabase.auth.getSession();
    if (!sessionError) {
      authConfigured = true;
      clientConnected = true;
    } else {
      authError = sessionError.message;
    }
  } catch (err) {
    authError = err instanceof Error ? err.message : "Auth connection error";
  }

  try {
    // Attempt a lightweight query to detect whether database tables have been migrated
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: dbError } = await (supabase.from as any)("profiles").select("count").limit(1);

    if (!dbError) {
      databaseConfigured = true;
      clientConnected = true;
      dbMessage = "Database tables present and accessible";
    } else if (dbError.code === "PGRST205") {
      // PGRST205 confirms PostgREST is online and authenticated, but table is not yet migrated
      clientConnected = true;
      databaseConfigured = false;
      dbMessage = "Connected to PostgREST; tables not yet migrated (PGRST205)";
    } else {
      clientConnected = true;
      databaseConfigured = false;
      dbMessage = `${dbError.code ?? "ERR"}: ${dbError.message}`;
    }
  } catch (err) {
    dbMessage = err instanceof Error ? err.message : "Database connection error";
  }

  return {
    clientConnected,
    databaseConfigured,
    authConfigured,
    details: {
      url: SUPABASE_URL,
      authError,
      dbMessage,
    },
  };
}
