# Authentication Setup

## Configuration

Use `.env.local` (see `.env.example`):

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for server/browser clients.
- Existing `SUPABASE_PROJECT_URL` and `SUPABASE_PUBLISHABLE_KEY` aliases are also supported. Next.js maps only that URL/publishable key into the corresponding public browser configuration at build time. Explicit `NEXT_PUBLIC_` values take precedence. Profile-picture uploads and previews use authenticated same-origin app routes, so the browser does not need a network path to the Storage origin for those transfers.
- `SUPABASE_SECRET_KEY` is server-only and needed only for administrative operations. Never prefix it with `NEXT_PUBLIC`.

Apply local migrations and provision an IT/Executive account using the [database setup](../supabase/README.md). Restart the development server after changing environment variables; production browser configuration requires a rebuild. Public signup and account provisioning are separate: users sign in with an administrator-created account.

Initial provisioning uses `scripts/maintenance/provision-admin.mjs` and an ignored administrator config copied from `scripts/maintenance/admin.example.json`. It creates exactly one active IT/Executive account when public and Auth user sets are empty. Supabase connection settings remain in `.env.local`; no existing administrator sign-in is needed. See the [maintenance guide](../../scripts/maintenance/README.md).

Local Auth configuration disables public signup. Restart an already-running local Supabase stack to apply that configuration change; mirror the disabled-signup setting when configuring a hosted project. Existing accounts and Admin API provisioning remain supported.

## Behavior

Login trims and lowercases usernames, accepts letters/digits separated by single dots or underscores, and appends `@gmail.com`. Passwords are passed unchanged to Supabase. No verification email flow is introduced. Logout signs out the current session.

The proxy refreshes cookie sessions. Server pages verify Auth and resolve the active public user by auth_id. IT/Executive can open every workspace; TL/Agent can open Dashboard and My Profile only. Each protected page checks access independently of the shared layout. Navigation visibility follows the same role rules. Changes to role/status are checked on subsequent requests.

App Shell provides the verified actor to client presentation. My Profile persists self-service name, username, password, and private picture changes through the [Me integration](BP07-me-and-file-storage-integration-plan.md). [Files](../src/features/files/README.md) independently authorizes storage operations using Me's server-bound picture policy and streams picture bytes through the app origin as described in [BP11](BP11-profile-picture-transport-plan.md). Identity changes refresh the shell; editable drafts remain feature-owned. [Dashboard](BP09-dashboard-integration-plan.md) conditionally mounts the manager inventory view or the TL/Agent personal-bundle view, with independent authorized data reads.

## Validation

With Docker and local Supabase running:

```powershell
npx.cmd playwright test tests/browser/auth.spec.ts --project=desktop
Get-Content supabase/tests/authorization.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U postgres -d postgres -v ON_ERROR_STOP=1
```

Browser tests create and clean up temporary local Auth/profile records. Existing workspace browser tests use a local IT session fixture. Run against the local stack configured in `.env.local`; do not point these tests at a hosted project.

Auth tests cover denied anonymous access, invalid credentials, all four role routes/navigation, profile identity, session persistence across reload, logout, missing profiles, role/status changes, and server refresh after the cached session expiry is forced into the past. SQL tests cover self-profile access, denied role escalation, restricted inventory reads/writes, privileged RPC denial, and inactive accounts. Actual JWT-expiry timing and backend feature CRUD tests remain future integration checks.

Implementation follows the [Supabase SSR guide](https://supabase.com/docs/guides/auth/server-side/nextjs) and the installed Next.js guides for Proxy, cookies, request-time rendering, and Suspense.
