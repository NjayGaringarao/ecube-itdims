<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Feature architecture

These standards are intended for reuse across projects. Keep business rules, role permissions, entity fields, and other application-specific decisions in the project's database contract, feature documentation, or implementation plans. Apply framework- and database-specific sections only when that technology is in use.

- Each feature owns its data, state, drafts, and actions. Introducing centralized state or cross-feature persistence requires an explicit architecture decision from the user.
- Keep inline mock data inside the owning feature provider. Do not introduce mock-only providers or name production components after a temporary implementation phase.
- Decompose by responsibility, following the user's decomposition labels and comments. Similar features can share conventions without having identical structures.
- Management components compose the UI. Separate the feature context, provider, and consumer hook; use them to avoid threading workspace state and actions through component props.
- Keep drafts separate from saved records. Drafts must survive switching between desktop panels and mobile dialogs; clear them when editing ends or its target changes.
- Shared components must remain independent of feature contexts. Shared pickers accept data and callbacks.
- Reuse existing primitives before adding components or wrappers. Prefer direct composition when a wrapper adds no meaningful responsibility.

## UI conventions

- Follow the project's existing layout and UI primitives, including established sizing, spacing, and interaction patterns.
- Supported filter values belong in feature-local constants and must not depend on which records are loaded. Derive options from the domain contract rather than the current result set.
- Keep responsive field grids consistent across view, create, and edit modes and their related lists.
- View mode displays relationships without add/remove controls. Editing controls belong in create/edit modes.
- Place reusable rendering and utilities in a shared location when multiple features need them, without coupling them to a feature context.
- Separate forms when they represent independent operations. Track unsaved changes and enable submission only when the relevant validation succeeds.

## Domain and data modeling

- Follow the latest approved database contract and ERD, including cardinality, optional relationships, and agreed scope. Do not introduce additional entities without agreement.
- Keep domain identifiers separate from display labels. Follow the project's enum naming convention and centralize shared validation expressions.
- Relationship properties may simplify UI consumption without changing the underlying database relationships.
- Avoid duplicating derived data without an explicit reason. Define the source of truth for identity and authentication data.
- Specify identifier ownership, generation, and mutability in the domain contract rather than assuming every entity follows the same rule.
- Define required fields, nullability, blank-value normalization, and uniqueness explicitly. Keep forms, imports, application types, and database constraints consistent with that contract.

## Backend boundaries and auditing

- Enforce authorization and integrity in the backend as well as validating in the UI.
- Derive the actor from a verified session and enforce the project's access rules at the backend. UI visibility alone is not authorization.
- Enforce invariants in the database or transaction boundary so they also hold under concurrent writes and alternative callers.
- Prefer database triggers for record-change auditing so logging does not depend on individual application actions. Record external-service events explicitly after the external operation succeeds.
- Database audit writes must be transactional, ignore no-op changes, and exclude passwords and other secrets. Use the authentication system's credential APIs rather than storing passwords in application records.
- Keep actor attribution and operation IDs justified and confined to the layers that need them; do not expose internal bookkeeping as domain fields.

## SQL organization

| Prefix | Responsibility |
| --- | --- |
| `000_` | Extensions |
| `1xx_` | Enums |
| `2xx_` | Core tables |
| `3xx_` | Constraints |
| `4xx_` | Indexes/read models |
| `5xx_` before `550_` | Storage |
| `550_` through `559_` | Policy access predicates/assertions |
| `6xx_` | RLS/access |
| `7xx_` | Trigger functions and bindings |
| `8xx_` | Internal database helpers |
| `9xx_` | Public RPCs called by applications/scripts |

- Separate public and private table definitions. Split constraints by entity using `3xx_constraint_<entity>.sql`.
- Give each public RPC its own migration. Split independent internal helpers into separate migrations. Internal helpers belong in `private`; external RPCs belong in `public`.
- Keep trigger functions and their bindings together by responsibility. Keep function permissions with their owning definition where appropriate.
- Add a top-of-file comment describing each RPC or trigger and its purpose.
- Use names that describe responsibility and avoid redundant qualifiers. Renames must update migration filenames, SQL function names, callers, tests, and documentation together.
- During initial schema development, modify the original migrations instead of adding corrective amendments. After shared deployment, append migrations rather than rewriting applied history. Do not reset a database or reconcile its history without authorization.
- Keep migration versions unique and dependencies valid. Avoid migration-time data writes until required helpers are installed.

## Scripts, documentation, and scope

- Operational scripts belong in `scripts/`. Commit example configuration and ignore real configuration containing credentials or private input data. Never print secrets while inspecting these files.
- Bootstrap scripts should have an explicit trusted execution boundary and should not require a pre-existing application account when their purpose is initial provisioning. Keep privileged credentials out of client code.
- Keep feature READMEs concise and focused on stable responsibilities, capabilities, decomposition rules, and data flow rather than details that frequently change.
- Write implementation plans into `docs/`, repair links when documents are renamed, and keep deferred UI work in a separate backlog.
- Preserve user edits and staging. Follow established patterns without imposing a new architecture or expanding the agreed scope.
