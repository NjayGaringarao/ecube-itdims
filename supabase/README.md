# Database setup

The schema follows [the database contract](../docs/database-contract.md) and [migration plan](../docs/migrations-and-seeds-plan.md). Feature providers still use their existing inline data.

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

Set these environment variables in a trusted terminal: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `BOOTSTRAP_USER_ID`, `BOOTSTRAP_USERNAME`, `BOOTSTRAP_PASSWORD`, `BOOTSTRAP_NAME`, and `BOOTSTRAP_ROLE` (`IT` or `EXECUTIVE`). Run:

```powershell
node scripts/bootstrap-admin.mjs
```

Credentials are never seeded or committed. The script creates an email-confirmed Auth account and its public profile, and attempts Auth cleanup if profile creation fails. It is a one-time provisioning command, not a repeatable reference seed. Clear secret environment variables after use. General username policy is still pending; the bootstrap accepts lowercase letters, digits, dots, underscores, and hyphens.

## Access boundary

Authenticated clients can read their own active profile. Other table/storage policies await the approved role matrix. IT/Executive account administration will be checked by the server using the access predicate when that flow is connected.

Bundle/deployment RPCs are executable only by the trusted service role. They use invoker permissions, validate an active actor, and write logs in the same transaction. The server must derive the actor from the verified session and authorize the specific operation before calling them; actor input alone is not proof of authorization. Do not expose a generic service-role RPC proxy.

Profile bucket limit is 20 MiB (20 * 1024 * 1024 bytes). The existing UI limit and feature log constants are unchanged and must be aligned when those features connect to the backend. Storage object policies and upload compensation are pending that integration.

Room seeds use stable UUIDs and preserve existing records on conflicts. Production reference provisioning is explicit; local reset seeds do not automatically provision production. No remote database has been modified.
