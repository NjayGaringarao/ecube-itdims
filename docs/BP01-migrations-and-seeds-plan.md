# Versioned Migrations and Seeds Plan

Implement the [database contract](BP00-database-contract.md) as reproducible Supabase migrations. This phase creates the database foundation; feature providers and their inline mock data remain unchanged.

## Prerequisites

- Use an admin-supplied text USER.id and a unique, required UUID USER.auth_id referencing Auth. Application user foreign keys use the text business ID; session authorization resolves through auth_id.
- Inspect the existing Supabase configuration and migration history before generating files. The current `supabase/migration/` directory is singular; use the CLI-standard `supabase/migrations/` for versioned SQL.
- Confirm room seed names from the deployment workspace and assign stable UUIDs. Existing sample room IDs are not UUIDs.
- Follow the confirmed [authorization matrix](BP02-authentication-and-authorization-plan.md): IT/Executive management access and active users' self-profile access. Dashboard data integration remains deferred.

## Files and migration order

Use `<numeric_version>_<description>.sql`, following the category prefixes below for the initial migration sequence. Each numeric version must be unique; allocate numbers in dependency order within its range.

| Prefix | Category | Description |
| --- | --- | --- |
| `000_` | Extensions | PostgreSQL extensions |
| `1xx_` | Enums | Enum/type definitions |
| `2xx_` | Core Schema | FK-safe base table definitions |
| `3xx_` | Constraints | Data integrity constraints |
| `4xx_` | Indexes/RM | Indexes and read models |
| `5xx_` | Storage | Storage buckets and helpers |
| `550?559_` | Access predicates/assertions | Actor/access helper functions that the policy layer depends on |
| `6xx_` | RLS | Row Level Security policies and access layer |
| `7xx_` | Triggers | Trigger and helper functions |
| `8xx_` | Internal helpers | Private database helpers for audit context, validation, and shared operations |
| `9xx_` | RPC | Public entry points called by applications and scripts |

Reserve `550_` for access predicates; initial storage migrations must sort before it. Examples: `100_enums.sql`, `200_tables_public.sql`, `201_tables_private.sql`, `300_constraint_user.sql`, `400_indexes.sql`, `500_profile_picture_storage.sql`, `550_access_predicates.sql`, `600_rls.sql`, `700_trigger_protect_identity.sql`, and `907_bundle_deployment_operations.sql`. Add `000_extensions.sql` only if extensions are required.

1. **Extensions (`000_`):** enable only required extensions before dependent definitions.
2. **Enums (`1xx_`):** create all seven contract enums, including the three deployment log events.
3. **Core schema (`2xx_`):** create USER, FILE, ROOM, DEPLOYMENT, BUNDLE, USER_BUNDLE, DEVICE, and SYSTEM_LOG in dependency order. Reference the existing managed `auth.users` table; do not recreate or alter its identity type. Enable RLS and restrict client grants immediately so intermediate migrations do not expose tables before policies exist.
4. **Constraints (`3xx_`):** add foreign keys after their tables exist, including the circular USER/FILE references. Define unique user-bundle pairs, unique bundle deployment assignments, unique room coordinates, required text checks, file size checks, and JSON-object metadata checks. Use deferrable coordinate uniqueness where needed for atomic swaps.
5. **Indexes/read models (`4xx_`):** add case-insensitive unique indexes for names/serials, foreign-key indexes, and log pagination indexes. Add read models only where an agreed query requires them.
6. **Storage (`5xx_`, before `550_`):** create a private profile-picture bucket allowing JPEG, PNG, and WebP with a 20 * 1024 * 1024 byte limit. Keep FILE general-purpose for later bucket types; access policies follow in the RLS layer.
7. **Access predicates (`550_`):** define actor lookup through USER.auth_id, active-user checks, and agreed role checks before policies reference them. Keep privileged helpers outside exposed schemas or tightly restrict execution and set safe search paths.
8. **RLS (`6xx_`):** add approved table/storage policies and access grants using the predicates. Deny client writes to logs. Leave unapproved operations inaccessible until their role policies are defined and tested; never substitute unrestricted policies for missing decisions.
9. **Triggers (`7xx_`):** protect immutable identifiers, maintain bundle timestamps when properties or memberships change, and enforce exactly one bundle per surviving deployment at transaction commit. Check both deployment creation and bundle detachment/deletion paths. Create trigger helpers before the triggers that call them.
10. **Internal helpers (`8xx_`):** define private audit, validation, and shared-operation functions. Trigger functions remain in `7xx`; defer migration-time writes until their dependencies exist.
11. **RPC (`9xx_`):** implement bundle membership updates, deployment create/move/swap/removal, and bundle deletion with authorization, locks, appropriate logs, and rollback behavior. Explicitly restrict function execution; grant access only to approved entry points.

Once applied to a shared environment, never rename, reorder, or edit an existing migration. Subsequent migrations must have versions greater than the latest applied version, even when modifying an earlier category; retain category meaning in the description (for example, `915_constraints_device_serial.sql`). The category ranges organize the initial schema, while later versions preserve forward execution order.

## Seed strategy

- Use `supabase/seeds/001_rooms.sql` for deterministic room reference records. Configure `db.seed.sql_paths` to match; it currently points to `./seed.sql`.
- Make room inserts repeatable using stable IDs and deliberate conflict handling. Do not overwrite administrator changes accidentally.
- Enums are schema migrations, not seed rows. Roles do not need a ROLE table.
- Do not automatically convert feature-local UI fixtures into database seed data or move them into a shared frontend provider.
- Keep optional development samples separate from required reference seeds and out of production provisioning. Insert related records in dependency order, creating occupied deployments and their bundles in a single transaction.
- Provision the first IT or Executive account through a server-side Auth Admin bootstrap script with environment-supplied credentials and a business user ID. Create the public profile with that text ID and the generated Auth UUID in auth_id; do not commit a default password or handcraft managed Auth rows in seed SQL. Handle profile-creation failure with Auth account cleanup.
- Apply production reference records through an explicit reviewed seed/provisioning step; local reset seeds are not a production deployment strategy.

## Verification

On a disposable local database, apply migrations from empty state, run seeds, and repeat the reset. Never reset a shared or production database for validation.

Verify:

- Duplicate normalized names/serials, memberships, cell coordinates, and deployment assignments are rejected.
- USER.auth_id references Auth, duplicate Auth links and invalid references fail, and session authorization resolves the correct business user through auth_id.
- An orphan deployment cannot commit; create, detach, delete, move, and swap operations preserve the contract.
- Bundle deletion removes memberships, releases devices, and removes the deployment atomically.
- Concurrent assignments cannot claim the same device or bundle; a failed mutation leaves no partial records or success logs.
- Timestamps and all deployment event types behave correctly.
- Reference seeds can be rerun without duplicates.
- Unauthorized clients cannot read or mutate protected records; direct log writes are denied.
- Storage rejects unsupported picture types and files above the agreed limit.

Generate TypeScript database types after schema verification. Updating feature constants, forms, and providers belongs to the subsequent integration work.

## Completion criteria

Commit-ready migrations, deterministic reference seeds, local setup instructions, database constraint/transaction tests, and generated database types. Document unresolved permissions explicitly. Apply to a shared environment only after reviewing the migration diff and confirming its target.
