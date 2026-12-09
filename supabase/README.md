# Database setup

The schema follows [the database contract](../docs/BP00-database-contract.md) and [migration plan](../docs/BP01-migrations-and-seeds-plan.md). Users, Devices, Bundles, Deployment, and Me have persisted backend adapters; apply the matching schema before using them. Providers retain independent workspace state.

## Local setup

With Docker running, from the project root:

```powershell
npx.cmd supabase start
npx.cmd supabase migration up --local
Get-Content supabase/seeds/001_rooms.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U postgres -d postgres -v ON_ERROR_STOP=1
```

On a disposable local stack only, `npx.cmd supabase db reset --local` rebuilds the database and runs configured seeds. It deletes local data. Never use reset against a shared environment.

## Migration naming

| Prefix               | Category                             |
| -------------------- | ------------------------------------ |
| `000_`               | Required extensions (none currently) |
| `1xx_`               | Enums                                |
| `2xx_`               | Core schema                          |
| `3xx_`               | Constraints                          |
| `4xx_`               | Indexes/read models                  |
| `5xx_` before `550_` | Storage                              |
| `550_`–`559_`       | Policy access predicates/assertions  |
| `6xx_`               | RLS/access                           |
| `7xx_`               | Trigger functions and bindings       |
| `8xx_`               | Internal database helpers            |
| `9xx_`               | Public RPCs called by apps/scripts   |

Public and private tables live in `200_tables_public.sql` and `201_tables_private.sql`. Constraints are split by entity into `3xx_constraint_<entity>.sql`.

Each version is unique. The prefix ranges organize the initial schema. After shared deployment, append higher versions and preserve applied migrations. A forward migration's version reflects when it must run in the existing sequence.

The initial borrowing schema defines its active-only table in `200`, constraints in `308`, indexes in `400`, and manager access in `601`. The table setup enables RLS as soon as it is created. Borrow guards and audit triggers live in `713` and `714`. Local databases with the earlier grouped-pair/retained-row schema must follow the data-preserving [BP12 conversion procedure](../docs/backend-implementation-plans/BP12-local-borrow-conversion.md); do not reset them or expect already-applied migrations to rerun.

## Verification and types

```powershell
Get-Content supabase/tests/database-contract.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U postgres -d postgres -v ON_ERROR_STOP=1
npx.cmd supabase gen types --local --lang typescript --schema public | Set-Content -Encoding utf8 src/types/database.ts
```

The SQL test uses rollback-only fixtures. It checks assignment conflicts, duplicate memberships/serials, occupied deployments, swaps, stale edits, deletion cleanup, logs, client grants, and bucket limits. Separate concurrent-session and actual storage upload tests remain integration work.

## Initial administrator

After applying the schema, provision the first local administrator through the service-only `provision_user` boundary. The trusted command and private-config instructions live in the [maintenance guide](../scripts/maintenance/README.md). Normal accounts are created through the application after the first active IT or Executive profile exists.

## User audit logging

Public USER inserts and meaningful changes to name, role, status, or picture_file_id are audited by database triggers in migration 703. No-op updates are ignored. Disabling records an update and a disable event. Manager RPCs establish verified attribution and an operation ID in protected transaction/connection context, then restore it after the write. Authenticated self-profile writes derive their actor from Auth identity and ignore client-supplied audit settings.

System-attributed provisioning and maintenance writes use restricted sources with no human actor. Unattributed service-key writes use `service-role`; manual SQL uses `manual-sql`. Metadata contains whitelisted field changes and a `profile` stage. Credential events remain explicit after Auth succeeds and use the `credentials` stage; no Auth-table triggers are introduced.

```powershell
Get-Content supabase/tests/user-audit.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U postgres -d postgres -v ON_ERROR_STOP=1
```

The test is rollback-only and checks attribution, retries, context isolation, no-op handling, and atomic rollback when audit insertion fails. Application reconstruction uses the distinct protected batch context and a single summary event; normal management and initial-provisioning audit behavior is unchanged.

## Access boundary

Authenticated clients can read/update their own active profile's name and owned picture reference. IT/Executive can read management data; device mutations use authorized server actions and service-only RPCs. Account/role administration and transactional bundle/deployment changes use authorized server operations when those features connect. TL/Agent receive no inventory data grants; dashboard integration remains deferred.

Bundle/deployment RPCs are executable only by the trusted service role. They use invoker permissions, validate an active actor, and write logs in the same transaction. The server must derive the actor from the verified session and authorize the specific operation before calling them; actor input alone is not proof of authorization. Do not expose a generic service-role RPC proxy.

Profile bucket limit is 20 MiB (20 _ 1024 _ 1024 bytes), matching the Me UI limit. Active users can upload to their own Auth UUID folder; replacement uses new object keys. Storage cleanup and upload compensation remain part of Me integration. Feature log constants still need the deployment events when logs connect.

Room seeds use stable UUIDs and preserve existing records on conflicts. Production reference provisioning is explicit; local reset seeds do not automatically provision production. No remote database has been modified.

## Device inventory integration

Device audit infrastructure follows migration regions: protected storage in 201, shared attribution helpers in 800 and 801, client access in 601, device triggers in 704, and shared RPC validation in 802. Device reads and mutation RPCs follow in 910?914.

Authenticated managers retain RLS-protected reads. Direct authenticated device writes are revoked; the server verifies an active manager and the service-only mutation RPC checks that manager again. Updates and deletes compare all original fields, including assignment, under a row lock. Device audit events are trigger-generated and transactional, including assignment changes from other write paths. No-op changes produce no events.

The shared helper reuses the existing private transaction/connection context table and is called directly by Users and Devices RPCs. Device management uses source `devices-management`. Existing Users and credential attribution remains unchanged.

Brand, model, and serial number are nullable in the base schema and optional in forms and imports. Empty, omitted, or null details are stored as null. Multiple unknown serials are allowed, while supplied serials remain case-insensitively unique.

### Device verification

Run against the local stack only:

```powershell
Get-Content supabase/tests/device-integration.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U postgres -d postgres -v ON_ERROR_STOP=1
npx.cmd playwright test --config tests/devices.playwright.config.ts
```

SQL fixtures and their logs roll back. Checks cover role boundaries, assignment preservation, literal search, cursors, stale writes, audit events/attribution, failure rollback, and Users helper compatibility. Browser checks use a dedicated app port and verified local Supabase credentials, create temporary fixture accounts/assets, and clean them up. Local append-only audit history remains. Fixture account cleanup bypasses the last-manager guard only within a transaction on its own connection so it can remove a test-created first manager.

Internal helpers live in `private`; externally called RPCs live in `public`. Trigger functions and bindings remain in `7xx`. Policy dependencies stay in `550?559`. Avoid migration-time data writes until all required helpers are installed.

## Bundle and deployment integration

See [BP06](../docs/BP06-bundles-and-deployment-integration-plan.md). Bundle search uses server-side literal matching and UUID cursors; map/picker reads return complete consistent relationship snapshots. Public mutation RPCs accept verified actors and structured values, require service-role execution, recheck active manager access, and compare original revisions. New placements are created on the map; empty deployment records are not selectable.

Triggers audit bundle/membership and deployment changes. Device assignment audit events continue through the existing Device trigger. Bundle events aggregate transaction before/after state, suppress no-ops, and retain deleted record details. Inventory writes take a coarse transaction advisory lock before row locks, including Devices actions; this intentionally serializes writes for the current workload. Revisit lock granularity if measured contention warrants it.

The broader integration verification requirements are documented in BP06. For already applied/shared migration history, use forward migrations rather than replaying rewritten initial migrations onto populated schemas.

## Files and Me integration

Follow [BP07](../docs/BP07-me-and-file-storage-integration-plan.md). Apply the updated initial schema definitions (including private lifecycle/credential storage) and migrations through `932_rpc_set_file_upload_expiry.sql` before using the Me integration. For shared/applied history, deliver equivalent forward migrations; applying only the new RPC files does not retrofit changed initial table definitions.

Files owns storage reservations, verification, metadata access, signed reads, and cleanup. Me binds the profile-picture policy on the server and owns self-profile linking for all four active roles. Direct profile/FILE writes are revoked in favor of validated server operations. Pictures use immutable keys and server-decoded JPEG/PNG/WebP up to 20 MiB, with a 40-million-pixel decoder bound. The general FILE model remains open to other types. Signed reads expire and renew without resetting drafts; FILE never stores signed URLs.

File-only entry points are `prepare_file_upload` (925), `get_file_upload` (926), `set_file_upload_expiry` (932), and the existing cleanup RPCs (928-929). Each is service-role-only. Me's `save_me_profile` delegates to Files helpers 809-812 for reference checks, reference locking, metadata finalization, and cleanup scheduling; finalization and profile linking remain one transaction. The profile-specific guard in 712 retains ownership and picture eligibility checks. Extend the reference registry before adding another attachment relationship.

Auth credential updates happen after the public profile stage. A failure may leave name/picture saved with username unsaved; the result reports that explicitly. Confirmed Auth changes have a signed audit-recovery receipt retained in feature memory. Finish saving never changes credentials again. Unknown Auth results are not blindly retried; expired five-minute reservations allow a deliberate later operation after checking the account. No passwords, hashes, signed tokens, or recovery receipts are written to application logs.

Old images and abandoned uploads use a protected cleanup queue. Profile saves attempt owner-scoped cleanup; run or schedule `node scripts/maintenance/cleanup_files.mjs` for deferred work. See [maintenance instructions](../scripts/maintenance/README.md). No automatic scheduler is installed. Reference checks currently cover user picture links; extend them when introducing other file attachments.

Retained rollback-only database checks:

```powershell
Get-Content supabase/tests/files-lifecycle.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1
Get-Content supabase/tests/me-files.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1
```

These checks cover generic Files behavior, including a fixture non-image purpose, and profile/file transaction and credential integration. Apply the matching schema before running them; their fixture changes roll back.

Implementation verification also covered concurrent transactions, private Storage, Auth changes, and browser picture upload/retry/reload. The JavaScript test files used for those checks are no longer retained in this checkout. Temporary profiles, Auth accounts, and objects were removed; their append-only audit events remain. The user accepted BP07 as complete after confirming the feature works.

## System Logs integration

Follow [BP08](../docs/BP08-system-logs-integration-plan.md) and the [interpretation and export extension](../docs/feature-extension-implementation-plans/system-log-interpretation-and-export-plan.md). Migration `933_rpc_list_system_logs.sql` adds the bounded, security-invoker read RPC; `940_rpc_export_system_logs.sql` adds the matching CSV query. Both accept typed activity groups. The event enum is defined in `100_enums.sql`; migrations 941-943 define the dedicated System Logs export, inventory export, and application backup audit RPCs. Reads and manager export auditing use the authenticated session. Apply pending migrations to the local stack using the installed CLI:

```powershell
npx.cmd supabase migration up
```

The local database was advanced from 932 to 933 during the original integration, without a reset. Remote/shared targets require their normal authorized migration workflow. The viewer searches stored IDs, titles, type labels, and metadata literally; sorting uses exact timestamp/UUID cursors. Metadata substring searches may scan history; the existing indexes support chronological ordering and type filtering, not arbitrary substring matches.

The filter groups event types into User, Device, Borrow, Bundling, Deployment, Maintenance, and Exports activities. Exports includes sticker-batch events, successful Devices/Bundles/System Logs CSV exports, and successful local application backups. Export events record the actor or system source, result/count details, relevant category or filters, and whether a search was used; they do not persist search text, backup paths, or exported contents. Failed or over-limit exports do not create an event.

The rollback-only `system-log-activity-filters.sql` check verifies activity-group filtering and authenticated export-event audit boundaries. `application-backup-audit.sql` checks the system-attributed backup event and service-role-only RPC:

```powershell
Get-Content supabase/tests/system-log-activity-filters.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U postgres -d postgres -v ON_ERROR_STOP=1
Get-Content supabase/tests/application-backup-audit.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U postgres -d postgres -v ON_ERROR_STOP=1
```

The provider reloads the first page on entry/focus and retains selection independently of loaded pages. Load more reads bounded pages; the footer reports loaded records rather than an aggregate total. Errors use the shared Toast. Browsing does not create events, historical names are not resolved from current records, and no Realtime/polling is installed.

Verification commands:

```powershell
Get-Content supabase/tests/system-logs.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1
node --test tests/integration/system-logs.test.mjs
$env:BP08_BROWSER = '1'
node --test tests/integration/system-logs-browser.test.mjs
```

SQL fixtures roll back, including audit/access/pagination checks. The opt-in browser check requires the running local app, local Supabase, Chrome, Docker, root environment settings, and an existing manager so fixture cleanup can preserve the last-manager rule. It creates temporary accounts/devices through trusted APIs and removes them afterward. Their append-only audit events remain; no existing user/device records or audit history are rewritten. Set `BP08_APP_URL` to use a different local app port.

## Dashboard integration

Follow [BP09](../docs/BP09-dashboard-integration-plan.md). All roles see their personal bundles. The server mounts Available Devices only for managers. Migration 934 adds `available_device_counts`; migration 935 adds `list_my_bundles`. Both were applied to the verified local stack without a reset. Use the normal authorized migration workflow for other targets.

Manager counts and device lists include only unbundled devices with `INVENTORY` status. Counts cover the full dataset and every defined type; modal searches/pages reuse `list_devices` with availability/status fixed by the Dashboard action. Lists display loaded counts rather than aggregate totals.

`list_my_bundles` is a narrowly scoped security-definer read: it resolves the active public user from `auth.uid()` and joins only that user's memberships. Its output includes linked bundles, devices, and nullable deployment/room details. It accepts no actor/user target, exposes no other members' profiles, and adds no direct management-table policies or write permissions. Device condition/status remains accurate even when assigned equipment is for disposal. Reads use authenticated clients; no service key is used by either dashboard.

Both views refresh on entry/focus. Providers invalidate obsolete queries and identity changes, preserve retryable pages, and use the shared Toast for errors. Dashboard reads generate no audit events.

```powershell
Get-Content supabase/tests/dashboard.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1
node --test tests/integration/dashboard.test.mjs
$env:BP09_BROWSER = '1'
node --test tests/integration/dashboard-browser.test.mjs
```

The SQL checks roll back. Browser prerequisites match the System Logs checks and require an existing manager for safe fixture cleanup. Temporary accounts, devices, memberships, bundles, deployment, and room records are removed afterward; their append-only audit events remain. Use `BP09_APP_URL` for another local app port. No database reset or remote migration is part of these checks.
