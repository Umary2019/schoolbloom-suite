const url = process.env.VITE_SUPABASE_URL ?? "";
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_ANON_KEY ?? "";

if (!url || !key) {
  console.error(
    "Integration tests blocked: configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for an isolated test project.",
  );
  process.exit(1);
}

if (process.env.SUPABASE_TEST_ENVIRONMENT !== "isolated") {
  console.error(
    "Integration tests blocked: set SUPABASE_TEST_ENVIRONMENT=isolated. Never run integration tests against production.",
  );
  process.exit(1);
}

console.log("Supabase integration test environment validation passed.");
