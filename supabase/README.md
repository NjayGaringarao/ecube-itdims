# Database setup

The schema follows [the database contract](../docs/BP00-database-contract.md) and [migration plan](../docs/BP01-migrations-and-seeds-plan.md). Feature providers still use their existing inline data.

## Local setup

With Docker running, from the project root:

```powershell
npx.cmd supabase start
npx.cmd supabase migration up --local
Get-Content supabase/seeds/001_rooms.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U postgres -d postgres -v ON_ERROR_STOP=1
```

On a disposable local stack only, `npx.cmd supabase db reset --local` rebuilds the database and runs configured seeds. It deletes local data. Never use reset against a shared environment.

## Migration naming

| Prefix | Category |
| --- | --- |
| `000_` | Required extensions (none currently) |
| `1xx_` | Enums |
| `2xx_` | Core schema |
| `3xx_` | Constraints |
| `4xx_` | Indexes/read models |
| `5xx_` before `550_` | Storage |
| `550_` | Access predicates |
| `6xx_` | RLS/access |
| `7xx_` | Triggers/helpers |
| `8xx_` | Transactional RPC |

Each version is unique. After shared deployment, append higher versions rather than editing or renumbering applied migrations.

## Verification and types

```powershell
Get-Content supabase/tests/database-contract.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U postgres -d postgres -v ON_ERROR_STOP=1
npx.cmd supabase gen types --local --lang typescript --schema public | Set-Content -Encoding utf8 src/types/database.ts
```

The SQL test uses rollback-only fixtures. It checks assignment conflicts, duplicate memberships/serials, occupied deployments, swaps, stale edits, deletion cleanup, logs, client grants, and bucket limits. Separate concurrent-session and actual storage upload tests remain integration work.

## First administrator

Set these variables in `.env.local` or your terminal: `SUPABASE_SECRET_KEY`, `BOOTSTRAP_USER_ID`, `BOOTSTRAP_USERNAME`, `BOOTSTRAP_PASSWORD`, `BOOTSTRAP_NAME`, and `BOOTSTRAP_ROLE` (`IT` or `EXECUTIVE`). For the URL, use `SUPABASE_URL`, the existing `SUPABASE_PROJECT_URL`, or `NEXT_PUBLIC_SUPABASE_URL`. Run:

```powershell
node scripts/bootstrap-admin.mjs
```

The script automatically loads `.env.local`, then `.env` for missing values; existing terminal variables take precedence. Native environment-file loading requires Node.js 20.12 or later.

Credentials are never seeded or committed. The script creates an email-confirmed Auth account and its public profile, and attempts Auth cleanup if profile creation fails. It is a one-time provisioning command, not a repeatable reference seed. Clear secret environment variables after use. Usernames use lowercase letters/digits separated by single dots or underscores, matching login and My Profile validation.

## Access boundary

Authenticated clients can read/update their own active profile's name and owned picture reference. IT/Executive can read management data and mutate devices. Account/role administration and transactional bundle/deployment changes use authorized server operations when those features connect. TL/Agent receive no inventory data grants; dashboard integration remains deferred.

Bundle/deployment RPCs are executable only by the trusted service role. They use invoker permissions, validate an active actor, and write logs in the same transaction. The server must derive the actor from the verified session and authorize the specific operation before calling them; actor input alone is not proof of authorization. Do not expose a generic service-role RPC proxy.

Profile bucket limit is 20 MiB (20 * 1024 * 1024 bytes), matching the Me UI limit. Active users can upload to their own Auth UUID folder; replacement uses new object keys. Storage cleanup and upload compensation remain part of Me integration. Feature log constants still need the deployment events when logs connect.

Room seeds use stable UUIDs and preserve existing records on conflicts. Production reference provisioning is explicit; local reset seeds do not automatically provision production. No remote database has been modified.
