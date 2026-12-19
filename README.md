# SchoolBloom Suite

SchoolBloom Suite is a responsive school operations platform built with TanStack Start, React, TypeScript, Tailwind CSS, and Supabase.

## Features

- Student, guardian, class, subject, teacher, and staff management
- Admissions and promotions
- Daily and period attendance
- Assessment schemes, score entry, results, and report cards
- Timetables and examination management
- Finance, library, inventory, transport, hostel, health, discipline, communications, and reports
- Supabase authentication, active-school membership, role-based access, and row-level security

## Technology

- TanStack Start and TanStack Router
- React 19
- TypeScript
- Tailwind CSS 4
- Supabase Auth and PostgreSQL
- Radix UI and shadcn-style components
- Recharts and Lucide
- Vite and Nitro

## Prerequisites

- Node.js 20 or newer
- npm 10 or newer
- A Supabase project
- Supabase CLI for local database work

## Installation

```bash
npm ci
cp .env.example .env.local
npm run dev
```

## Environment variables

Browser variables:

- `VITE_SUPABASE_URL`: Supabase project URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: Supabase publishable/anonymous key.

Server-only variables:

- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role key used only by trusted server-side user provisioning.

Never expose `SUPABASE_SERVICE_ROLE_KEY` in browser code, public environment variables, logs, or source control.

## Supabase setup

Link or create a Supabase project, then apply migrations:

```bash
supabase link --project-ref <project-ref>
supabase db push
```

For a local Supabase stack:

```bash
supabase start
supabase db reset
```

The repository migration history in `supabase/migrations/` is the source of truth. `supabase/schema.sql` and `supabase/policies.sql` are reference snapshots and should not replace migration verification.

Migration `20260926170000_disable_known_demo_credentials.sql` remediates the historical demo credentials migration. It bans only exact demo email addresses that also use the known demo password hash. Review and test this migration before applying it to an existing environment.

## Development seed data

Demo and test accounts must be provisioned only in isolated development or test environments. They must not use production credentials or production data.

Integration scripts expect an isolated Supabase project and environment-specific test users. Configure test users and credentials outside production and never commit them.

## Architecture

- `src/routes`: file-based TanStack routes
- `src/components`: reusable application and UI components
- `src/services`: application workflows and Supabase operations
- `src/repositories`: persistent data access implementations
- `src/hooks`: React providers and state hooks
- `src/lib`: calculations, utilities, authorization, and Supabase client setup
- `src/types`: domain types and centralized role types
- `supabase/migrations`: ordered database schema and policy migrations
- `scripts`: isolated Supabase integration and security tests

Frontend role checks improve navigation and user experience; database RLS and server-side authorization remain the security boundary.

## Verification

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

Run the complete local verification pipeline:

```bash
npm run verify
```

## Integration tests

Integration tests require isolated Supabase credentials. Run the suites individually or as a batch:

```bash
export SUPABASE_TEST_ENVIRONMENT=isolated
export VITE_SUPABASE_URL=https://<test-project>.supabase.co
export VITE_SUPABASE_PUBLISHABLE_KEY=<test-publishable-key>
npm run test:core:supabase
npm run test:results:supabase
npm run test:admissions:supabase
npm run test:promotion:supabase
npm run test:scores:supabase
npm run test:assessment:supabase
npm run test:attendance:supabase
npm run test:timetable:supabase
npm run test:examinations:supabase
npm run test:security:supabase
npm run test:auth:supabase
npm run test:integration
```

Never point these scripts at production Supabase credentials.

## Production build and deployment

```bash
npm ci
npm run verify
npm run build
npm run preview
```

Deploy the generated TanStack Start/Nitro application using the target platform's supported Cloudflare or Node-compatible configuration. Configure the required environment variables in the deployment platform.

Before deployment:

1. Apply migrations to a staging project.
2. Run RLS and role-isolation tests.
3. Apply migrations to production.
4. Configure authentication redirect URLs and password-reset URLs.
5. Configure secret variables only in server/deployment settings.
6. Verify backup and rollback procedures.

## Security

- Supabase RLS protects direct database access.
- Server-side user provisioning validates the authenticated caller, active membership, caller role, target role, and target school.
- Cached user profile and role data is a UI hint only.
- Unknown database roles fail closed.
- Service-role credentials must never enter browser bundles.
- Audit logging should be reviewed for every sensitive administrative, publication, lock, and financial operation.

## Troubleshooting

- If Supabase variables are missing, confirm `.env.local` contains `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
- If server-side user creation fails, confirm `SUPABASE_SERVICE_ROLE_KEY` is set only in the server environment.
- If a session cannot restore, sign out and sign in again and verify the active `school_memberships` record.
- If RLS operations fail, verify the authenticated JWT, membership status, school ID, role, and applicable policy.
