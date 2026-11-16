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

## Bootstrap users

Apply migrations through 800. Set the Supabase URL and `SUPABASE_SECRET_KEY` in `.env.local` (or terminal variables). Copy [users.example.json](../scripts/users.example.json) to ignored `scripts/users.json`, fill in the records and passwords, and include an ACTIVE IT/Executive user for initial administration.

```powershell
node scripts/bootstrap_users.mjs
```

The script creates each Auth account and calls `bootrap_user` once for its public profile. It supports every role, including the first administrator, without an existing admin account. The RPC is service-role-only. User audit triggers attribute these records to system source `provisioning`, with no human actor.

Each user is processed independently; the batch is not atomic. Reruns skip matching existing profiles without editing them or resetting passwords. Uncertain Auth creation without a confirmed profile requires manual review. No actor IDs, operation IDs, retry state, or administrator credentials are needed. Historical `users.state.*` files are ignored.

The script automatically loads `.env.local`, then `.env` for missing connection values. Terminal variables take precedence. Node.js 20.12 or later is required. Keep local configs private: they contain initial passwords, and only their examples are committed.

## User audit logging

Public USER inserts and meaningful changes to name, role, status, or picture_file_id are audited by database triggers in migration 703. No-op updates are ignored. Disabling records an update and a disable event. Manager RPCs establish verified attribution and an operation ID in protected transaction/connection context, then restore it after the write. Authenticated self-profile writes derive their actor from Auth identity and ignore client-supplied audit settings.

The unified provisioning script uses source `provisioning` with no human actor. Historical events retain their original source. Unattributed service-key writes use `service-role`; manual SQL uses `manual-sql`. Metadata contains whitelisted field changes and a `profile` stage. Credential events remain explicit after Auth succeeds and use the `credentials` stage; no Auth-table triggers are introduced.

```powershell
Get-Content supabase/tests/user-audit.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U postgres -d postgres -v ON_ERROR_STOP=1
```

The test is rollback-only and checks attribution, retries, context isolation, no-op handling, and atomic rollback when audit insertion fails. Apply the same pattern to other features as they integrate; their existing RPC audit writes are unchanged for now.

## Access boundary

Authenticated clients can read/update their own active profile's name and owned picture reference. IT/Executive can read management data and mutate devices. Account/role administration and transactional bundle/deployment changes use authorized server operations when those features connect. TL/Agent receive no inventory data grants; dashboard integration remains deferred.

Bundle/deployment RPCs are executable only by the trusted service role. They use invoker permissions, validate an active actor, and write logs in the same transaction. The server must derive the actor from the verified session and authorize the specific operation before calling them; actor input alone is not proof of authorization. Do not expose a generic service-role RPC proxy.

Profile bucket limit is 20 MiB (20 * 1024 * 1024 bytes), matching the Me UI limit. Active users can upload to their own Auth UUID folder; replacement uses new object keys. Storage cleanup and upload compensation remain part of Me integration. Feature log constants still need the deployment events when logs connect.

Room seeds use stable UUIDs and preserve existing records on conflicts. Production reference provisioning is explicit; local reset seeds do not automatically provision production. No remote database has been modified.
