# Supabase

This directory contains the Supabase project configuration, ordered SQL migrations, and seed data. Migrations define database structure and behavior; application-specific contracts and implementation details belong in `docs/`.

## Local development

From the repository root, start the local stack and apply pending migrations:

```sh
npx supabase start
npx supabase migration up --local
```

`supabase db reset --local` deletes local database state. Use it only when the database is disposable. Never reset a shared database or reconcile migration history without explicit authorization.

## Migration naming

Use each numeric version once. Prefixes identify the migration's responsibility:

| Prefix        | Responsibility                                |
| ------------- | --------------------------------------------- |
| `000_`        | Required extensions                           |
| `1xx_`        | Enums                                         |
| `2xx_`        | Core schema                                   |
| `3xx_`        | Constraints                                   |
| `4xx_`        | Indexes and read models                       |
| `500_`-`549_` | Storage                                       |
| `550_`-`559_` | Policy predicates and assertions              |
| `6xx_`        | RLS and access                                |
| `7xx_`        | Trigger functions and bindings                |
| `8xx_`        | Internal database helpers                     |
| `9xx_`        | Public RPCs called by applications or scripts |

Name files for their responsibility, such as `308_constraint_device_borrow.sql` or `937_rpc_create_borrow.sql`. Keep public and private table definitions separate, split constraints by entity, give each public RPC its own migration, and keep a trigger function with its binding. Keep permissions with the object they protect. Add a brief top-of-file purpose comment to each RPC and trigger.

Keep migration contents within their prefix's responsibility: core table migrations define tables, while RLS and grants belong in `6xx`.

## Development Mode

This repository is in active schema-development mode. When changing a capability already defined by a canonical migration, edit that migration directly; do not add a corrective or replacement migration just to amend it. New migrations are for genuinely new capabilities and must use the prefix for their responsibility. If a migration is shared with or applied to a deployed environment, preserve it and use the post-deployment forward-migration rule above instead. Never reset a database or reconcile migration history without explicit authorization.

## Final Note

Keep this README focused on directory purpose and lasting contributor rules. Put domain contracts, feature behavior, operational procedures, and implementation history in their appropriate documentation.
