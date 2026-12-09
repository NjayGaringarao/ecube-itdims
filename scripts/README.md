# Scripts

This directory contains standalone command-line tools for development and operational tasks outside the web application. They are invoked directly and do not require the Next.js app or a running browser; a tool may require an explicitly documented external service, such as the local Supabase stack.

## Organization

Place related tools in a focused subdirectory. Maintenance commands for local backups, restore, initial administrator provisioning, and file cleanup live in [`maintenance/`](maintenance/). See its [README](maintenance/README.md) for responsibilities and contributor rules, and its [operations guide](maintenance/OPERATIONS.md) for command procedures.

## Contributor rules

- Keep script entry points independently runnable from the repository root.
- Document required configuration, external services, inputs, and side effects with the owning tool.
- Keep secrets and private input data out of source control, command-line arguments, and logs.
- Validate inputs and target environments before performing mutations. Keep destructive behavior explicit and narrowly scoped.
- Keep shared command helpers near the scripts that own them; do not couple CLI tools to web-app UI state.
