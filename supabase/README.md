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
| `550?559_`           | Policy access predicates/assertions  |
| `6xx_`               | RLS/access                           |
| `7xx_`               | Triggers/helpers                     |
| `8xx_`               | Internal database helpers            |
| `9xx_`               | Public RPCs called by apps/scripts   |

Public and private tables live in `200_tables_public.sql` and `201_tables_private.sql`. Constraints are split by entity into `3xx_constraint_<entity>.sql`.

Each version is unique. After shared deployment, append higher versions rather than editing or renumbering applied migrations.

## Verification and types

```powershell
Get-Content supabase/tests/database-contract.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U postgres -d postgres -v ON_ERROR_STOP=1
npx.cmd supabase gen types --local --lang typescript --schema public | Set-Content -Encoding utf8 src/types/database.ts
```

The SQL test uses rollback-only fixtures. It checks assignment conflicts, duplicate memberships/serials, occupied deployments, swaps, stale edits, deletion cleanup, logs, client grants, and bucket limits. Separate concurrent-session and actual storage upload tests remain integration work.

## Bootstrap users

Apply migrations through 900. Set the Supabase URL and `SUPABASE_SECRET_KEY` in `.env.local` (or terminal variables). Copy [users.example.json](../scripts/bootstrap/users.example.json) to ignored `scripts/bootstrap/users.json`, fill in the records and passwords, and include an ACTIVE IT/Executive user for initial administration.

```powershell
node scripts/bootstrap/users.mjs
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

Authenticated clients can read/update their own active profile's name and owned picture reference. IT/Executive can read management data; device mutations use authorized server actions and service-only RPCs. Account/role administration and transactional bundle/deployment changes use authorized server operations when those features connect. TL/Agent receive no inventory data grants; dashboard integration remains deferred.

Bundle/deployment RPCs are executable only by the trusted service role. They use invoker permissions, validate an active actor, and write logs in the same transaction. The server must derive the actor from the verified session and authorize the specific operation before calling them; actor input alone is not proof of authorization. Do not expose a generic service-role RPC proxy.

Profile bucket limit is 20 MiB (20 _ 1024 _ 1024 bytes), matching the Me UI limit. Active users can upload to their own Auth UUID folder; replacement uses new object keys. Storage cleanup and upload compensation remain part of Me integration. Feature log constants still need the deployment events when logs connect.

Room seeds use stable UUIDs and preserve existing records on conflicts. Production reference provisioning is explicit; local reset seeds do not automatically provision production. No remote database has been modified.

## Device inventory integration

Device audit infrastructure follows migration regions: protected storage in 201, shared attribution helpers in 800 and 801, client access in 601, device triggers in 704, and shared RPC validation in 802. Device reads and mutation RPCs follow in 910?914.

Authenticated managers retain RLS-protected reads. Direct authenticated device writes are revoked; the server verifies an active manager and the service-only mutation RPC checks that manager again. Updates and deletes compare all original fields, including assignment, under a row lock. Device audit events are trigger-generated and transactional, including assignment changes from other write paths. No-op changes produce no events.

The shared helper reuses the existing private transaction/connection context table and is called directly by Users and Devices RPCs. Device management uses source `devices-management`; bootstrap uses `devices-bootstrap` with no human actor. Existing Users and credential attribution remains unchanged.

### Bootstrap devices

Copy [devices.example.json](../scripts/bootstrap/devices.example.json) to ignored `scripts/bootstrap/devices.json`, fill in inventory details, and use the same local environment conventions as the user bootstrap script:

```powershell
node scripts/bootstrap/devices.mjs
```

The script validates the complete input first, then processes each device independently. New devices have no bundle assignment. Matching existing inventory is skipped; differing IDs or duplicate serials are reported without overwriting records. Partial batches may succeed; uncertain results are reconciled through a read and never blindly retried. Reruns preserve existing bundle assignments.

Brand, model, and serial number are nullable in the base schema and optional in forms and imports. Empty, omitted, or null details are stored as null. Multiple unknown serials are allowed, while supplied serials remain case-insensitively unique. To validate your config without writing inventory, run `node scripts/bootstrap/devices.mjs --validate-only`.

### Device verification

Run against the local stack only:

```powershell
Get-Content supabase/tests/device-integration.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U postgres -d postgres -v ON_ERROR_STOP=1
npx.cmd playwright test --config tests/devices.playwright.config.ts
node --test tests/integration/bootstrap-devices.test.mjs
```

SQL fixtures and their logs roll back. Checks cover role boundaries, assignment preservation, literal search, cursors, stale writes, audit events/attribution, failure rollback, and Users helper compatibility. Browser checks use a dedicated app port and verified local Supabase credentials, create temporary fixture accounts/assets, and clean them up. Local append-only audit history remains. The bootstrap integration check requires `scripts/bootstrap/devices.json` to be absent and refuses to overwrite an existing local input file; it checks validation, reruns, overwrite rejection, and competing inserts. Fixture account cleanup bypasses the last-manager guard only within a transaction on its own connection so it can remove a test-created first manager.

Internal helpers live in `private`; externally called RPCs live in `public`. Trigger functions and bindings remain in `7xx`. Policy dependencies stay in `550?559`. Avoid migration-time data writes until all required helpers are installed.

## Bundle and deployment integration

See [BP06](../docs/BP06-bundles-and-deployment-integration-plan.md). Bundle search uses server-side literal matching and UUID cursors; map/picker reads return complete consistent relationship snapshots. Public mutation RPCs accept verified actors and structured values, require service-role execution, recheck active manager access, and compare original revisions. New placements are created on the map; empty deployment records are not selectable.

Triggers audit bundle/membership and deployment changes. Device assignment audit events continue through the existing Device trigger. Bundle events aggregate transaction before/after state, suppress no-ops, and retain deleted record details. Inventory writes take a coarse transaction advisory lock before row locks, including Devices actions; this intentionally serializes writes for the current workload. Revisit lock granularity if measured contention warrants it.

For bootstrap setup, private inputs, execution order, and validation commands, see the [bootstrap guide](../scripts/bootstrap/README.md). The broader integration verification requirements are documented in BP06. For already applied/shared migration history, use forward migrations rather than replaying rewritten initial migrations onto populated schemas.

## Bootstrap bundles

Use `scripts/bootstrap/bundles.mjs` after bootstrapping the referenced users and devices. It reads ignored `scripts/bootstrap/bundles.json`; [bundles.example.json](../scripts/bootstrap/bundles.example.json) shows the format. Each record contains `name`, `user_ids`, and `device_ids`. IDs and timestamps are database generated, and no deployment is created.

```powershell
node scripts/bootstrap/bundles.mjs --validate-only
node scripts/bootstrap/bundles.mjs
```

Validation checks the complete input before writes, including duplicate names, repeated device claims, and references to local user/device configs when available. Normal execution also checks database references before starting. Use `--config=<path>` to select another bundle input file.

Requires the current migration definitions through `923_rpc_bootstrap_bundle.sql`, including the updated audit helper in `800_helper_set_audit_context.sql`. Apply schema changes through the appropriate initial-schema or forward-migration workflow; the script does not modify migration history or schemas. Connection settings follow the other bootstrap scripts: `.env.local`, then `.env`, with existing terminal variables taking precedence.

The service-only RPC creates each bundle and its assignments atomically without an administrator login. Matching reruns skip existing bundles and preserve their memberships, timestamps, and deployment. Different existing records and devices assigned elsewhere are rejected without overwriting. The batch is not atomic: successful bundles remain if a later bundle fails. Uncertain results are reported without automatic retries; a deliberate rerun safely checks the persisted relationships again. Audit triggers use source `bundles-bootstrap` with no human actor.

Run validation tests with `node --test tests/integration/bootstrap-bundles.test.mjs`. The rollback-only database checks are in `supabase/tests/bundle-bootstrap.sql` and require the current schema.

## Bootstrap deployment

After rooms and bundles exist, insert placements using ignored `scripts/bootstrap/deployment.json`. See [deployment.example.json](../scripts/bootstrap/deployment.example.json) for the format. Room and bundle names resolve case-insensitively, so regenerated UUIDs after a reset do not invalidate the input. Deployment IDs are generated by the database.

```powershell
node scripts/bootstrap/deployments.mjs --validate-only
node scripts/bootstrap/deployments.mjs
```

The script only validates references and inserts placements; it does not export database records or generate its input file. Validation checks the full input for repeated bundles, duplicate room/cell coordinates, supported types, and signed integer coordinates. Normal execution verifies room and bundle names before its first write. Use `--config=<path>` for another input file; connection settings follow the other bootstrap scripts.

Requires the current migrations through `924_rpc_bootstrap_deployment.sql`, including `deployment-bootstrap` attribution in the updated `800_helper_set_audit_context.sql`. The service-only RPC creates a deployment and attaches its bundle in one transaction. Identical placements are skipped without changing IDs or timestamps; occupied cells and differently deployed bundles are rejected without moving or overwriting records. Each input placement commits independently. Failures and uncertain responses are reported without automatic retries. Existing audit triggers record the deployment and bundle relationship changes with a null human actor and source `deployment-bootstrap`.

The initial private config was populated from the current database by the agent, preserving placement names and coordinates. Subsequent changes to the map do not automatically change that config.

Run validation tests with `node --test tests/integration/bootstrap-deployment.test.mjs`. Rollback-only database checks are in `supabase/tests/deployment-bootstrap.sql`.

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

Follow [BP08](../docs/BP08-system-logs-integration-plan.md). Migration `933_rpc_list_system_logs.sql` adds the bounded, security-invoker read RPC. It uses the authenticated session and existing manager-only RLS; no service key is used for viewer reads. Apply pending migrations to the local stack using the installed CLI:

```powershell
npx.cmd supabase migration up
```

The local database was advanced from 932 to 933 during implementation, without a reset. Remote/shared targets require their normal authorized migration workflow. The viewer searches stored IDs, titles, type labels, and metadata literally; sorting uses exact timestamp/UUID cursors. Metadata substring searches may scan history; the existing indexes support chronological ordering and type filtering, not arbitrary substring matches.

The provider reloads the first page on entry/focus and retains selection independently of loaded pages. Load more reads bounded pages; the footer reports loaded records rather than an aggregate total. Errors use the shared Toast. The viewer never creates or edits logs, resolves current names as historical values, or installs Realtime/polling.

Verification commands:

```powershell
Get-Content supabase/tests/system-logs.sql -Raw | docker exec -i supabase_db_ecube-itdims psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1
node --test tests/integration/system-logs.test.mjs
$env:BP08_BROWSER = '1'
node --test tests/integration/system-logs-browser.test.mjs
```

SQL fixtures roll back, including audit/access/pagination checks. The opt-in browser check requires the running local app, local Supabase, Chrome, Docker, root environment settings, and an existing manager so fixture cleanup can preserve the last-manager rule. It creates temporary accounts/devices through trusted APIs and removes them afterward. Their append-only audit events remain; no existing user/device records or audit history are rewritten. Set `BP08_APP_URL` to use a different local app port.

## Dashboard integration

Follow [BP09](../docs/BP09-dashboard-integration-plan.md). The server conditionally mounts the manager Available Devices dashboard or the TL/Agent personal-bundle dashboard. Migration 934 adds `available_device_counts`; migration 935 adds `list_my_bundles`. Both were applied to the verified local stack without a reset. Use the normal authorized migration workflow for other targets.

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
