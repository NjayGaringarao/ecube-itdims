# Application Backup and Restore Implementation Plan

## Status and decision

Replace the hand-authored bootstrap workflow with a local maintenance backup and restore workflow. Backups retain the four existing bootstrap-compatible JSON payloads and add active device-borrow rows with their creation audit events; a dedicated database RPC reconstructs the public records atomically.

The [single-event application restore plan](./single-event-restore-plan.md) defines the aggregate restore and single-event audit behavior.

This is an application-state reconstruction feature, not a full Supabase disaster-recovery system. It restores users, devices, official bundle assignments, memberships, deployment placements, and active borrows after a local database reset. For active borrows it preserves stable borrow/request/device IDs, creation timestamps, and the matching `BORROW_CREATED` event. Returned-borrow history, unrelated historical logs, files, original passwords, generated bundle/deployment UUIDs, and other original timestamps are not restored.

Keep one narrow first-administrator provisioning command. A fresh database without a backup otherwise has no account that can sign in. Remove all other manual bootstrap entry points and examples.

The initial implementation is local-only. It must reject hosted and otherwise non-loopback Supabase URLs.

## Goals

- Generate a private, versioned backup package from the current application state.
- Preserve the exact JSON collection structures already used for users, devices, bundles, and deployment.
- Restore a package after `supabase db reset` using one service-role-only database RPC after Auth account preparation.
- Support safe continuation after a partially completed restore.
- Reject differing or unrelated records instead of merging or overwriting them.
- Apply role-based restoration credentials without reading or exporting current passwords or password hashes.
- Make omitted history and files explicit in the backup manifest.
- Include active borrowing and exactly one creation event per active row.
- Remove obsolete bootstrap naming from scripts, RPCs, audit sources, types, and current documentation.

## Non-goals

- PostgreSQL physical or logical disaster-recovery backups.
- Hosted-project restore.
- Restoring Auth sessions, refresh tokens, password hashes, or existing passwords.
- Restoring profile-picture metadata or Storage object bytes.
- Restoring unrelated system-log history or returned-borrow history.
- Preserving bundle, membership, deployment, or Auth UUIDs.
- Preserving original creation/update timestamps.
- Merging a backup into an independently populated database.
- Automatically invoking `supabase db reset` or deleting existing data.
- Adding an application UI for backup or restore.

## Resulting operational structure

Remove `scripts/bootstrap/` after its reusable validation and orchestration behavior has moved. Retain the existing file-cleanup command and expand Maintenance:

```text
scripts/maintenance/
├── .gitignore
├── README.md
├── admin.example.json
├── backup.mjs
├── cleanup_files.mjs
├── provision-admin.mjs
├── restore.mjs
└── lib/
    ├── backup-contract.mjs
    ├── environment.mjs
    └── restore-client.mjs
```

Ignore these private paths:

```gitignore
/admin.json
/backups/
```

Do not retain ignored bootstrap JSON files or state files after the replacement workflow is working.

## Commands

Create a backup using the configured local Supabase stack:

```powershell
node scripts/maintenance/backup.mjs
```

Allow an explicit destination without permitting overwrite:

```powershell
node scripts/maintenance/backup.mjs --output "C:\secure-backups\ecube-itdims"
```

Validate a backup without loading environment files or contacting Supabase:

```powershell
node scripts/maintenance/restore.mjs `
  --input "scripts/maintenance/backups/ecube-itdims-backup-YYYY-MM-DD-HHmmss.zip" `
  --validate-only
```

Restore or resume restoration:

```powershell
node scripts/maintenance/restore.mjs `
  --input "scripts/maintenance/backups/ecube-itdims-backup-YYYY-MM-DD-HHmmss.zip"
```

For convenience, a bare archive filename resolves from `scripts/maintenance/backups/`. Absolute paths and relative paths that include directories retain their normal meaning.

Provision the first administrator when no backup exists:

```powershell
node scripts/maintenance/provision-admin.mjs `
  --config=scripts/maintenance/admin.json
```

Every script must reject unknown arguments. Secrets remain in environment files or ignored JSON, never command-line arguments.

## Backup package

Each run creates one new ZIP archive and refuses an existing destination:

```text
ecube-itdims-backup-YYYY-MM-DD-HHmmss.zip
├── manifest.json
├── users.json
├── devices.json
├── bundles.json
├── deployment.json
└── device-borrows.json
```

Use Asia/Manila for the archive's display timestamp and ISO 8601 UTC for manifest timestamps. Create the archive with owner-only permissions where supported. Build it at a sibling temporary path, flush it, and atomically rename it. Clean up only the temporary archive created by the failed run; never delete or replace an existing backup. Restore reads the six expected root entries directly without extracting files to disk and rejects extra, duplicate, nested, oversized, or invalid entries. ZIP compression is not encryption.

### `users.json`

Keep the current structure exactly:

```json
{
  "users": [
    {
      "id": "2026-01-0001",
      "name": "Administrator",
      "username": "administrator",
      "password": "admin1.2",
      "role": "IT",
      "status": "ACTIVE"
    }
  ]
}
```

- Obtain `username` from the Auth email local part using the application's established mapping.
- Never read or export a current password or password hash.
- Set `password` to `admin1.2` for `IT` and `EXECUTIVE` users.
- Set `password` to `p@ssw0rd1234` for `TL` and `AGENT` users.
- These role defaults affect only accounts created by a future restore; they do not change current accounts during backup.
- Sort users by `id`.

These passwords are intentionally predictable recovery credentials. Their use is acceptable only within this version's loopback-only restore boundary. Documentation must instruct restored users to change them after signing in, and a future hosted restore must replace this policy before hosted support can be enabled.

### `devices.json`

Keep the current device bootstrap shape, including nullable `brand`, `model`, and `serial_no`. Preserve device ID, type, descriptive fields, condition, and status. Do not include `bundle_id`; bundle assignment belongs to `bundles.json`. Sort devices by `id`.

### `bundles.json`

Keep the current structure:

```json
{
  "bundles": [
    {
      "name": "IT-PC01",
      "user_ids": ["2026-01-0001"],
      "device_ids": ["M-0001"]
    }
  ]
}
```

Sort bundles case-insensitively by name with a stable case-sensitive tie-breaker. Sort member and device IDs lexically. Bundle UUIDs and timestamps are intentionally omitted and regenerated.

### `deployment.json`

Keep the current name-based structure:

```json
{
  "deployments": [
    {
      "room_name": "Area 1",
      "bundle_name": "IT-PC01",
      "name": "Station 1",
      "coordinate_x": 0,
      "coordinate_y": 0,
      "type": "WORKSTATION"
    }
  ]
}
```

Resolve room and bundle names during backup and restore. Sort by normalized room name, coordinate Y, coordinate X, deployment name, and bundle name. Deployment UUIDs are intentionally omitted and regenerated.

### `device-borrows.json`

Include one entry per active device-borrow row with its stable row UUID, request UUID, device ID, current source bundle name (null for inventory), receiving bundle name, original `created_at`, and exactly one matching `BORROW_CREATED` event. Preserve the event ID, event timestamp, and original metadata snapshots (including historical bundle IDs and names); do not resolve or rewrite historical snapshots using current entities. Resolve the row's bundle names against the bundle records in the same archive. The event metadata is restricted to approved audit fields and safe snapshots; it contains no credentials or secrets. Sort rows by active borrow UUID.

Validation requires unique borrow IDs, device IDs, request/device pairs, and create-event IDs. Every active row must reference an included device and valid bundle names, match the device's official source allocation and `INVENTORY` status, and have exactly one event whose borrow/request/device IDs and creation timestamp match. Legacy create events from before the active-only schema may retain their original metadata shape; do not manufacture missing device snapshots.

Empty `devices`, `bundles`, or `deployments` arrays are valid backup payloads. The restore orchestrator skips the corresponding stage. A backup must contain at least one user and at least one active IT or Executive user so the restored application remains manageable.

### `manifest.json`

The version 2 manifest adds an included active-borrow count while retaining the four bootstrap-compatible payloads:

```json
{
  "format": "ecube-itdims-application-backup",
  "version": 2,
  "created_at": "2026-11-21T06:30:00.000Z",
  "source": {
    "project_url": "http://127.0.0.1:54321",
    "migration": "956"
  },
  "rooms": [
    {
      "id": "00000000-0000-4000-8000-000000000001",
      "name": "Area 1"
    }
  ],
  "files": {
    "users.json": {
      "sha256": "...",
      "records": 1
    },
    "devices.json": {
      "sha256": "...",
      "records": 1
    },
    "bundles.json": {
      "sha256": "...",
      "records": 1
    },
    "deployment.json": {
      "sha256": "...",
      "records": 1
    },
    "device-borrows.json": {
      "sha256": "...",
      "records": 1
    }
  },
  "included": {
    "active_device_borrows": 1
  },
  "omitted": {
    "system_logs": 0,
    "profile_pictures": 0,
    "file_records": 0
  }
}
```

- Calculate SHA-256 over the exact UTF-8 bytes written for each payload file.
- Treat the checksum as corruption detection, not encryption or authentication.
- Record the source URL for operator review, but never include keys, connection strings, current credentials, tokens, or Auth UUIDs. Role-default restoration passwords exist only in `users.json`, not the manifest.
- Record all rooms so restore can verify the seeded reference data even though rooms have no bootstrap payload.
- Record active borrows as included records, separately from returned-borrow history, unrelated system logs, and files that remain omitted.

## Backup consistency and safety

The backup script uses the server-only Supabase client and paginates every collection rather than relying on the Data API's default row limit.

Before writing output it must:

1. Resolve and display the exact local target URL.
2. Reject URLs whose hostname is not `localhost`, `127.0.0.1`, or `::1`.
3. Verify every public user has one accessible Auth account with the expected email mapping.
4. Verify there is at least one active manager.
5. Read active device-borrow rows and exactly one matching append-only `BORROW_CREATED` event per row. Count only unrelated and returned-borrow system logs as omitted, plus file records and profile pictures.
6. Read and normalize the reconstructable application state twice before adding role-default restoration passwords.
7. Abort if the two normalized projections differ.

Operators should stop application writes while backup runs. The double read detects ordinary concurrent changes but is not presented as a replacement for a database transaction or maintenance window.

The script logs only target information, output paths, counts, omitted counts, and success/failure. It must not print payloads, restoration passwords, environment values, or service keys.

## Restore validation contract

`scripts/maintenance/lib/backup-contract.mjs` owns parsing, normalization, validation, and checksum verification for both backup and restore.

Validation happens completely before a network connection or write and rejects:

- Missing, extra, or incorrectly typed manifest fields.
- An unknown format or version.
- Missing, extra, renamed, or malformed payload files.
- Checksum mismatches or a file larger than the documented limit.
- Unknown fields within any entity.
- Invalid user IDs, usernames, roles, statuses, or a password that does not match the required role default.
- Invalid device enums, details, IDs, or duplicate known serial numbers.
- Duplicate names, IDs, assignments, room cells, or bundle placements.
- Missing user/device references from bundles.
- Missing room/bundle references from deployments.
- More than one bundle claiming a device.
- No active manager.
- Any non-finite or out-of-range coordinate.

Reuse the application's enum values and validation expressions where practical without importing application feature contexts. Maintenance libraries remain independent server-side modules.

`--validate-only` must require only Node.js and the backup ZIP. It must not load `.env.local`, create a Supabase client, extract files to disk, or modify files.

## Restore target rules

The restore script never resets, truncates, deletes, deactivates, or overwrites database records. The operator explicitly chooses whether to reset beforehand:

```powershell
npx.cmd supabase db reset
```

On a first restore attempt, require:

- A loopback Supabase URL.
- Current migrations applied.
- Seeded rooms matching the manifest by ID and name.
- No public users, devices, bundles, deployments, memberships, active device-borrow records, or file records.
- No Auth users.
- No unrelated system logs.

The normal seeded room rows are the only allowed pre-existing application records.

Without `--validate-only`, a valid restore command proceeds to target preflight and restoration. Before beginning, print the resolved target URL, backup creation time, source URL, counts, omitted counts, and the fact that original passwords/history/files will not be restored. State that restored IT/Executive accounts receive `admin1.2`, while TL/Agent accounts receive `p@ssw0rd1234`.

## Restore and resume sequence

The consolidated restore script validates all collections first, prepares Auth accounts, then invokes one database RPC:

```text
Auth accounts with a package-scoped recovery marker
→ one atomic public-data and active-borrow restore transaction
→ one SYSTEM_RESTORED event when records were inserted
→ reconstructed-state verification
```

Auth account creation remains outside PostgreSQL's transaction boundary. The aggregate RPC validates all collections, checks exact matching records and relationships, inserts missing public records in dependency order, then restores active rows and their original create events after devices, bundles, and memberships exist. It writes the summary event in the same transaction. Any database failure rolls back both the public changes and the event.

The RPC:

- Inserts records that are missing, including active borrow rows and their matching original create events.
- Leaves exact matching records unchanged.
- Rejects differing or extra records without overwriting.
- Suppresses per-entity audit emission only under its protected batch context; integrity, authorization, foreign-key, manager-protection, and occupancy triggers remain active.
- Writes one `SYSTEM_RESTORED` event only when at least one public record was inserted. An exact no-op rerun writes no event.
- Never resets an existing Auth account's password.

After all stages, export the same normalized reconstructable projection and compare it with the input package while ignoring regenerated UUIDs, generated timestamps, and new audit-log IDs. A mismatch fails the restore and reports only entity identifiers and field names needed for review.

### Safe resume

A retry with the same package is allowed only when every existing reconstructable record is a matching subset of that package and every existing Auth account either maps to the expected profile or carries the same server-managed restore marker. Extra, differing, unlinked, or ambiguous accounts stop the run.

Summary audit records created with source `application-restore` and exact included borrow creation events are allowed during resume and are not part of the application-state comparison. Other pre-existing logs cause preflight to fail. The restore does not delete append-only events from attempts made by the older per-record implementation.

The package's role-default passwords remain stable across retries because they were written during backup. Matching existing accounts are adopted only through their already-linked matching public profiles. An unlinked account is eligible only when its server-managed marker matches this package; the restore never changes a password on an existing account.

## RPC and migration conversion

`restore_application` is the only public database RPC used for backup restoration and is executable only by `service_role`. It preserves strict field allowlists, transaction locking, matching-record behavior, and no-overwrite semantics. `provision_user` remains for first-administrator provisioning and accepts only `initial-provisioning`.

The forward migrations add `SYSTEM_RESTORED`, establish the unique protected batch context, update only the audit-trigger paths, and define the aggregate RPC. The old restore-specific `restore_device`, `restore_bundle`, and `restore_deployment` RPCs are removed after the script no longer calls them. Do not rewrite or reset shared migration history; follow the repository's migration policy for the target's deployment state.

Normal application mutations and their human actor attribution remain unchanged.

## First-administrator provisioning

`provision-admin.mjs` replaces the only bootstrap responsibility that cannot be removed. It reads an explicitly selected ignored config matching one user object:

```json
{
  "id": "2026-01-0001",
  "name": "Administrator",
  "username": "administrator",
  "password": "admin1.2",
  "role": "IT",
  "status": "ACTIVE"
}
```

The command:

- Accepts only `IT` or `EXECUTIVE` with `ACTIVE` status.
- Defaults an omitted password to `admin1.2`; an explicitly supplied password must still satisfy the normal password validation.
- Refuses a non-loopback target in version 1.
- Refuses to run when any public or Auth user already exists.
- Creates the Auth account, then calls `provision_user` with `initial-provisioning`.
- Reconciles an uncertain profile response before attempting Auth cleanup.
- Deletes only the Auth account created by the current attempt when profile creation definitely failed.
- Never prints or persists the password outside the supplied ignored config.

Normal user administration continues through the application's existing manager-authorized workflows and does not call `provision_user`.

## Removal and documentation work

After backup, restore, and provisioning are verified:

1. Remove the four bootstrap scripts, examples, private-path ignore rules, and bootstrap README.
2. Move stable environment loading and validation behavior into Maintenance libraries rather than duplicating it.
3. Expand `scripts/maintenance/README.md` with backup scope, reset/restore order, privacy requirements, resume behavior, and limitations.
4. Keep backup and restore instructions out of `supabase/README.md`; Maintenance owns the workflow, scope, and limitations.
5. Update the root README's setup and initial-data instructions.
6. Update authentication setup to use `provision-admin.mjs`.
7. Repair links and current references in backend plans. Where a document is historical, add a concise supersession note instead of rewriting its original decision narrative.
8. Regenerate or manually update `src/types/database.ts` for renamed RPCs and verify the generated diff contains no unrelated schema churn.
9. Remove every remaining executable or documentation reference to `bootrap_user`, `bootstrap_device`, `bootstrap_bundle`, `bootstrap_deployment`, and `scripts/bootstrap`.

## Verification plan

### Contract tests

Add Node tests for:

- A valid package and deterministic normalization.
- Empty optional collections.
- Unknown versions and fields.
- Missing files and checksum corruption.
- Oversized or malformed JSON.
- Duplicate IDs, names, serials, assignments, and cells.
- Broken cross-references.
- Invalid enums, usernames, passwords, and coordinates.
- Missing active manager.
- No environment loading or network access during `--validate-only`.

### Backup integration tests

Against a disposable local stack, verify:

- Pagination beyond 1,000 rows.
- Stable deterministic ordering.
- Auth username resolution.
- Correct role-default restoration passwords without exposing payload contents in output.
- Successful backup while active borrows exist, preserving their IDs, request IDs, timestamps, bundle names, and exactly one matching create event per active row.
- Exactly one system-attributed `APPLICATION_BACKED_UP` event after archive creation, with entity and omitted-record counts only.
- Accurate omitted counts.
- Concurrent-state mismatch rejection.
- Atomic file creation and refusal to overwrite.
- Loopback-only enforcement.

### Restore integration tests

Use a separate disposable local Supabase stack, never the working developer database. Verify:

- Fresh restore after migrations and room seeds.
- All reconstructable state matches the source projection.
- IT/Executive accounts can sign in with `admin1.2`, and TL/Agent accounts can sign in with `p@ssw0rd1234`.
- Matching reruns are no-ops except for reading/verifying state.
- Resume after interruption at each stage.
- Differing and extra records are rejected without overwrite.
- Uncertain Auth/profile results are reconciled safely.
- Bundle assignments and deployment cells are restored.
- Disposal-status devices assigned to bundles remain restorable.
- A successful backup event uses source `application-backup`; the archive includes only create events for active borrows and omits unrelated log history.
- First-administrator audit events use `initial-provisioning`; a completed application restore that inserts records emits exactly one `SYSTEM_RESTORED` event with source `application-restore`.
- Returned-borrow history, unrelated historical system logs, and files are not claimed as restored.

### Repository checks

Run:

```powershell
node --test tests/maintenance/*.test.mjs
npx.cmd supabase db reset
npx.cmd supabase gen types --local --lang typescript --schema public
npm run lint
npx.cmd tsc --noEmit
npm run build
```

Database reset in verification is authorized only for the disposable test stack selected for this work. Never reset a shared or ambiguous target.

## Implementation sequence

1. Extract shared environment, validation, normalization, and hashing utilities without changing the current bootstrap behavior.
2. Implement the backup reader and package writer, including active borrow rows and their creation events.
3. Add contract and backup tests.
4. Implement the aggregate restore RPC, trigger suppression context, and single-event type.
5. Update restore/Auth reconciliation, then add restore/resume and first-administrator tests on a disposable local stack.
6. Remove the per-entity restore RPCs, update callers, and regenerate database types.
7. Implement and verify `provision-admin.mjs`.
8. Remove `scripts/bootstrap/` and obsolete tests/configuration only after replacement verification passes.
9. Update Maintenance, Supabase, authentication, root, and historical-plan references.
10. Perform a complete source backup, disposable reset, restore, sign-in, state comparison, and safe rerun verification.

## Acceptance criteria

- One command creates a private ZIP containing the four unchanged bootstrap-compatible payload shapes and a verified manifest.
- Current passwords, hashes, tokens, Auth UUIDs, service keys, and Storage bytes never enter the backup.
- Backup includes active borrows and their create events, and clearly records omitted returned history and unrelated system logs.
- Offline validation performs no environment or network access.
- Restore never deletes, resets, or overwrites data and refuses non-local targets.
- A partial restore can safely resume from the identical package; differing or extra records stop it.
- Restored IT/Executive users can sign in with `admin1.2`, while restored TL/Agent users can sign in with `p@ssw0rd1234`.
- Users, devices, official assignments, memberships, and placements match the source reconstructable projection.
- The first administrator can still be provisioned without an existing account or backup.
- All service-only authorization, audit attribution, constraints, and no-overwrite guarantees remain enforced in the backend.
- The old bootstrap scripts, RPC names, audit sources, documentation links, and generated type entries no longer remain.
- Documentation explicitly distinguishes this reconstruction backup from full PostgreSQL, Auth-session, unrelated log-history, returned-borrow-history, and Storage backup.
