# Maintenance tools

This directory contains standalone command-line tools for local application maintenance. They run outside the web application and do not require a running Next.js server.

- `backup.mjs` and `restore.mjs` create and restore application reconstruction packages.
- `provision-admin.mjs` creates the first administrator when no application account exists.
- `cleanup_files.mjs` processes protected file-cleanup work.

Run commands from the repository root. Database operations require the local Supabase stack; backup validation with `--validate-only` does not load environment files or contact Supabase. See [OPERATIONS.md](OPERATIONS.md) for command usage and operational requirements.

## Contributor rules

- Keep entry points focused and independently runnable.
- Validate inputs and confirm the target environment before mutations. Do not reset or broadly delete/overwrite database state.
- Keep real configuration, credentials, backup archives, and private input data out of source control and logs; commit examples only.
- Keep command-specific options, operational steps, and changing behavior in `OPERATIONS.md`, not this directory overview.
