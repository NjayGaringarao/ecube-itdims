# Bootstrap data

Insert initial users, devices, bundles, and deployment placements into Supabase. Scripts validate input and preserve existing records rather than acting as update or synchronization tools. They do not export database data or generate the private JSON files.

## Prerequisites

- Node.js 20.12 or later and project dependencies installed with `npm ci` from the project root.
- A running Supabase project with reachable database APIs and Auth. For local development, start Docker and run `npx supabase start`.
- Current migrations applied through `924_rpc_bootstrap_deployment.sql`, including the latest audit helpers. Seed rooms before inserting deployment placements. Follow the [database setup](../../supabase/README.md) for migrations and seeds; no database reset is required by these scripts.
- A privileged Supabase secret key for the intended project. No existing administrator login or running Next.js server is needed.

Put connection settings in the **project root's** `.env.local`:

```dotenv
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_SECRET_KEY=your-server-only-secret-key
```

Use the hosted project URL when targeting a hosted deployment. `SUPABASE_PROJECT_URL` and `NEXT_PUBLIC_SUPABASE_URL` are accepted URL alternatives. Scripts load `.env.local`, then `.env` for missing values; terminal variables take precedence. Keep the secret key server-only and verify the target URL before execution.

## Prepare the JSON files

Create missing private inputs from the examples:

```powershell
foreach ($bootstrapInput in @('users', 'devices', 'bundles', 'deployment')) {
  if (!(Test-Path "scripts/bootstrap/$bootstrapInput.json")) {
    Copy-Item "scripts/bootstrap/$bootstrapInput.example.json" "scripts/bootstrap/$bootstrapInput.json"
  }
}
```

Copy only inputs that do not already exist. Real inputs are ignored by this directory's `.gitignore`; examples are committed. Keep passwords and real inventory data out of example files.

Fill them in this order:

| Input | Required content and relationships |
| --- | --- |
| `users.json` | `users` array with `id`, `name`, `username`, `password`, `role`, and `status`. Include an `ACTIVE` IT or Executive account for initial administration. Supply usernames without an email domain; provisioning appends `@gmail.com`. |
| `devices.json` | `devices` array with unique asset `id`, `type`, `condition`, and `status`. Brand, model, and serial number may be null or omitted. Supplied serials must be unique. Devices start unbundled. |
| `bundles.json` | `bundles` array with unique `name`, `user_ids`, and `device_ids`. Reference the IDs above; arrays may be empty. Each device can appear in only one bundle. Bundle IDs are generated. |
| `deployment.json` | `deployments` array with `room_name`, `bundle_name`, `name`, `coordinate_x`, `coordinate_y`, and `type`. Use existing room names and bundle names; lookup is case-insensitive. Coordinates are signed 32-bit integers. Each room/cell and bundle may appear only once. Types are `WORKSTATION` or `NETWORK`. |

Rooms are seeded reference data, not created by these scripts. Names make placement input reusable when bundle UUIDs change. The filename remains singular `deployment.json`, while its script is `deployments.mjs`.

## Recommended execution order

Run from the project root after applying migrations and room seeds:

```powershell
node scripts/bootstrap/users.mjs
node scripts/bootstrap/devices.mjs
node scripts/bootstrap/bundles.mjs
node scripts/bootstrap/deployments.mjs
```

Users and devices must exist before bundle assignment. Bundles and rooms must exist before deployment placement.

Offline input validation is available for devices, bundles, and deployments:

```powershell
node scripts/bootstrap/devices.mjs --validate-only
node scripts/bootstrap/bundles.mjs --validate-only
node scripts/bootstrap/deployments.mjs --validate-only
```

These checks do not verify live database availability or conflicts. Bundle validation also checks local user/device references when their input files exist. `users.mjs` provisions directly and has no validation-only mode.

Bundles and deployments accept an alternative input path, resolved from the terminal's current directory:

```powershell
node scripts/bootstrap/bundles.mjs --config=path/to/bundles.json --validate-only
node scripts/bootstrap/deployments.mjs --config=path/to/deployment.json --validate-only
```

## Reruns and failures

- Users skip existing matching ID/Auth identities without updating profiles or resetting passwords. Devices skip matching inventory while preserving assignments. Differing existing records are reported rather than overwritten.
- Bundles skip matching names and relationships, preserving timestamps and any deployment. Deployments skip identical placements and reject occupied cells or differently deployed bundles without moving them.
- Each bundle or placement is transactional; the whole batch is not. Earlier successes can remain after later failures. Auth account/profile creation spans separate operations and includes reconciliation handling.
- Inspect failed or uncertain results before a deliberate rerun. Scripts do not blindly retry uncertain writes. Reusing the same inputs lets their matching-record checks avoid duplicate insertion.
- Database changes generate audit events through triggers with system bootstrap attribution. No administrator credentials or actor IDs belong in the JSON files.

Schema changes and room seeds remain separate from bootstrap execution. Editing an input file does not update existing records, and changes made through the app do not automatically update these inputs.
