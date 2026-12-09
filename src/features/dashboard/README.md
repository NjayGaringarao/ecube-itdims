# Dashboard

## Feature Description

Provides a persisted dashboard appropriate to the signed-in user's role.

## Capabilities

- IT/Executive: available-inventory counts for every device type and searchable, paginated device dialogs.
- All roles: read-only linked bundles, assigned devices, and deployment locations, including shared and undeployed bundles. Device tiles open a read-only detail dialog with remarks. Each deployed bundle shows the room grid and outlines its placement. On mobile, tapping the preview expands the interactive map below the app header.

## Decomposition Rules

- Both dashboards render `MyBundles` under `UserDashboardProvider`. The server page mounts the inventory provider only for `admin-dashboard`.
- Providers own saved reads, query/selection/pagination state, request coordination, and notifications. Feature-local hooks handle bounded pages and counts.
- Components consume their view's feature hook; other features retain independent state and persistence ownership.

## Data Flow

Verified actor -> role-specific view -> authorized action/RPC -> saved provider state -> cards/lists.

Administrative availability is counted in the database. Personal membership is resolved from the current session inside SQL. Entry/focus refreshes reconcile saved data; changed queries and identities invalidate obsolete responses.

## Constraints

- Availability requires no bundle link and inventory status; disposal records are excluded.
- Card counts and dialog lists must use the same availability rule.
- Supported types come from domain constants, not from loaded records. Failed counts never become zero counts.
- Personal bundle reads require membership. Room maps expose same-room occupancy, deployment types, and the display names of workspaces, bundles, and linked members after checking membership in the selected bundle. Raw management-table access and writes stay denied to TL/Agent.
- Errors use the shared Toast. Loaded-page counts are not presented as database totals. Dashboard reads generate no audit events.

See [BP09](../../../docs/BP09-dashboard-integration-plan.md) and [BP10](../../../docs/BP10-dashboard-deployment-map-plan.md) for access and verification details.
