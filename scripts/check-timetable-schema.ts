import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://smxyprskasfyhrceenhh.supabase.co";
const SUPABASE_KEY = "sb_publishable_odgXaRw7UcaNI0LqpYRosg_eHbBtjai";

const client = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main() {
  const { data, error } = await client.from("timetable_entries").select("*").limit(5);
  console.log("timetable_entries:", {
    count: data?.length,
    error: error?.message,
    sample: data?.[0],
  });

  const { data: rooms, error: rErr } = await client.from("rooms").select("*").limit(5);
  console.log("rooms:", { count: rooms?.length, error: rErr?.message, sample: rooms?.[0] });

  const { data: sessions, error: sErr } = await client
    .from("academic_sessions")
    .select("id, name")
    .limit(3);
  console.log("academic_sessions:", {
    count: sessions?.length,
    error: sErr?.message,
    sample: sessions?.[0],
  });

  const { data: terms, error: tErr } = await client
    .from("terms")
    .select("id, name, session_id")
    .limit(3);
  console.log("terms:", { count: terms?.length, error: tErr?.message, sample: terms?.[0] });
}

main().catch(console.error);
