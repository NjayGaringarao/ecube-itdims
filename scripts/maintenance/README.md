# Maintenance commands

Maintenance commands run from the project root against the local Supabase stack. They load the root `.env.local`, then `.env` for missing values, while terminal variables retain precedence. Configure a local Supabase URL and `SUPABASE_SECRET_KEY`; commands refuse non-loopback targets.

Keep administrator configs and backup ZIP files private. `scripts/maintenance/admin.json` and `scripts/maintenance/backups/` are ignored. Commands never print service keys, payload contents, or passwords. ZIP compression is not encryption.

## Application backup

Create a reconstruction backup:

```powershell
node scripts/maintenance/backup.mjs
```

Use `--output "<parent-directory>"` to store the timestamped `.zip` file elsewhere:

```powershell
node scripts/maintenance/backup.mjs --output "<parent-directory>"
```

The output path is the parent directory; the command creates the timestamped ZIP filename inside it. Existing destinations are never replaced.

Each ZIP contains `manifest.json`, `users.json`, `devices.json`, `bundles.json`, `deployment.json`, and `device-borrows.json`. The four established payload structures remain unchanged. The new payload contains active device-borrow rows and their matching `BORROW_CREATED` event snapshots. The manifest records checksums, source information, rooms, included active-borrow counts, and omitted data counts.

Restore also accepts version 1 ZIPs, which contain only the four established payloads. Version 1 archives did not include active borrow rows or creation-event snapshots; these restore as zero active borrows, and the restore command warns that the omitted borrow state cannot be recovered from that archive.

The backup preserves users, devices, official bundle assignments, memberships, deployment placements, active borrow rows, and their creation events. It does not preserve original passwords, Auth sessions, returned-borrow history, unrelated historical system logs, pending Sticker Printing queue items or print claims, file metadata, profile pictures, Storage objects, generated bundle/deployment UUIDs, or other original timestamps. Active borrowing and pending sticker work do not block a backup.

After writing the archive, the command records one system-attributed `APPLICATION_BACKED_UP` event with entity and omitted-record counts. The event is written to the source System Logs after archive creation, so it is not included in the backup itself. If audit recording fails, the completed archive is retained and the command reports the audit failure; verify System Logs before retrying.

Restoration credentials are role defaults and affect only accounts created during a future restore:

- IT and Executive: `admin1.2`
- Team Leader and Agent: `p@ssw0rd1234`

These credentials are intentionally local recovery defaults. Restored users should change them after signing in.

Stop application writes while creating a backup. The command reads and compares the normalized state twice and aborts if it detects a change, but this check is not a substitute for a maintenance window.

## Application restore

Validate a package without loading environment files or contacting Supabase:

```powershell
node scripts/maintenance/restore.mjs --input "<backup.zip>" --validate-only
```

Restore or resume a matching partial restore:

```powershell
node scripts/maintenance/restore.mjs --input "<backup.zip>"
```

A bare filename is resolved from `scripts/maintenance/backups/`. Absolute paths and relative paths containing directories are used as supplied, with relative paths resolved from the current working directory.

The restore command never resets, truncates, deletes, or overwrites database records. Reset is a separate, explicit local operation:

```powershell
npx.cmd supabase db reset
node scripts/maintenance/restore.mjs --input "<backup.zip>"
```

The target must contain only the seeded rooms on the first run. It must not contain pending Sticker Printing queue items or active print claims. A retry may contain only records matching the same package and system logs produced by initial provisioning, application restoration, or the included borrow creation events. Missing records continue; differing, extra, unlinked, or ambiguous records stop the command.

Auth accounts are prepared first, then one service-only `restore_application` RPC restores public state and active borrows in a single PostgreSQL transaction. It maps borrow bundle names to reconstructed bundle IDs, preserves active row IDs/timestamps, and inserts each original creation event without firing a duplicate. A successful call that inserts records writes one `SYSTEM_RESTORED` event; matching no-op retries do not add another event. Auth account creation remains outside that transaction, so newly created accounts carry a temporary server-managed package marker until the database restore is verified. A retry may resume only with the same package and matching marker; ambiguous accounts stop the restore. Final verification compares the reconstructed state with the package while ignoring regenerated bundle/deployment identifiers and unrelated audit-log IDs. Returned-borrow history and unrelated logs are not restored. See the [single-event restore plan](../../docs/backup-and-restore-implementation-plan/single-event-restore-plan.md) for the transaction and audit boundary.

## Initial administrator

When no backup exists, copy `admin.example.json` to ignored `scripts/maintenance/admin.json`, supply the administrator details, and run:

```powershell
node scripts/maintenance/provision-admin.mjs --config=scripts/maintenance/admin.json
```

The command accepts one active IT or Executive user, defaults an omitted password to `admin1.2`, and requires empty public and Auth user sets. It creates the Auth account and public profile with initial-provisioning audit attribution. Normal user administration belongs in the application after this first account exists.

## File cleanup

Run:

```powershell
node scripts/maintenance/cleanup_files.mjs
```

The command consumes Files-owned cleanup RPCs and has no dependency on Me code. It retries protected cleanup tasks only; it does not enumerate or delete arbitrary objects. Claimed files cannot gain new profile references. Referenced files are retained. Successful object deletion is followed by metadata cleanup; failures remain retryable. Missing objects are safe to retry. A run handles up to 1,000 tasks.

Unlinked uploads are retained for at least three hours and until one hour after the actual signed authorization expires. Old replaced or removed pictures become eligible after their profile transaction commits and any original signed upload authorization has expired. Failed attempts back off for five minutes; interrupted claims expire after five minutes.

Profile saves attempt one cleanup batch for their owner. Run or schedule this command to process expired uploads and deferred failures; no automatic scheduler is installed. Keep credentials out of command-line arguments and logs.

## Verification

Run contract tests locally:

```powershell
node --test tests/**/*.test.mjs
```

`supabase/tests/restore-application.sql` is a rollback-only database contract test. Run it only on a fresh, disposable local stack with current migrations and room seeds; it inserts Auth fixtures inside a transaction and rolls them back.

Full reset-and-restore checks belong on a separate disposable local stack. Never reset a shared or ambiguous target for verification.
