import { createClient } from "@supabase/supabase-js";
import assert from "node:assert";

const SUPABASE_URL = "https://smxyprskasfyhrceenhh.supabase.co";
const SUPABASE_KEY = "sb_publishable_odgXaRw7UcaNI0LqpYRosg_eHbBtjai";

const client = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

function mapDbRoleToFrontendRole(dbRole: string | null | undefined): string {
  if (!dbRole) return "administrator";
  const normalized = dbRole.toUpperCase().replace(/\s+/g, "_");
  switch (normalized) {
    case "SUPER_ADMIN":
    case "SCHOOL_ADMIN":
    case "ADMINISTRATOR":
    case "ADMIN":
      return "administrator";
    case "PRINCIPAL":
      return "principal";
    case "EXAM_OFFICER":
    case "EXAMINATION_OFFICER":
      return "exam_officer";
    case "TEACHER":
      return "teacher";
    case "FORM_MASTER":
      return "form_master";
    case "ACCOUNTANT":
    case "BURSAR":
      return "accountant";
    case "LIBRARIAN":
      return "librarian";
    case "PARENT":
    case "GUARDIAN":
      return "parent";
    case "STUDENT":
      return "student";
    default:
      return "administrator";
  }
}

async function testAuth() {
  console.log("Testing Supabase signIn and get_current_user_profile...");

  // 1. Sign in as GISS Admin
  const { data: adminAuth, error: adminErr } = await client.auth.signInWithPassword({
    email: "admin@school.demo",
    password: "Password123!",
  });
  assert(!adminErr, "Admin login failed: " + adminErr?.message);
  assert(adminAuth.user, "No admin user returned");

  const { data: profileA, error: pErrA } = await client.rpc("get_current_user_profile");
  assert(!pErrA, "RPC error: " + pErrA?.message);
  console.log("Admin Profile RPC Result:", JSON.stringify(profileA, null, 2));

  assert.strictEqual(profileA?.profile?.full_name, "GISS Administrator");
  assert.strictEqual(mapDbRoleToFrontendRole(profileA?.membership?.role), "administrator");
  assert.strictEqual(profileA?.membership?.school_name, "Gombe International Secondary School");

  // Sign out
  await client.auth.signOut();

  // 2. Sign in as School B Admin
  const { data: bAuth, error: bErr } = await client.auth.signInWithPassword({
    email: "schoolb.user@school.demo",
    password: "Password123!",
  });
  assert(!bErr, "School B login failed: " + bErr?.message);

  const { data: profileB, error: pErrB } = await client.rpc("get_current_user_profile");
  assert(!pErrB, "RPC error: " + pErrB?.message);
  console.log("School B Profile RPC Result:", JSON.stringify(profileB, null, 2));

  assert.strictEqual(profileB?.profile?.full_name, "Kaduna Admin");
  assert.strictEqual(mapDbRoleToFrontendRole(profileB?.membership?.role), "administrator");
  assert.strictEqual(profileB?.membership?.school_name, "Kaduna Academy");

  // Sign out
  await client.auth.signOut();

  // 3. Sign in as Teacher A
  const { data: tAuth, error: tErr } = await client.auth.signInWithPassword({
    email: "teacher@school.demo",
    password: "Password123!",
  });
  assert(!tErr, "Teacher login failed: " + tErr?.message);

  const { data: profileT, error: pErrT } = await client.rpc("get_current_user_profile");
  assert(!pErrT, "RPC error: " + pErrT?.message);
  assert.strictEqual(mapDbRoleToFrontendRole(profileT?.membership?.role), "teacher");
  assert.strictEqual(profileT?.membership?.school_name, "Gombe International Secondary School");

  await client.auth.signOut();

  console.log("All Auth RPC and role mapping tests passed successfully!");
}

testAuth().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
