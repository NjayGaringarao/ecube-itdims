# Backend Implementation Plan

Integrate one complete feature at a time, starting with authentication and users. Keep feature providers as the boundary between the UI and backend so existing decomposed components remain useful.

Current progress: BP07 is complete and accepted. [BP08: System Logs integration](BP08-system-logs-integration-plan.md) is implemented and verified. [BP09: Dashboard integration](BP09-dashboard-integration-plan.md) is implemented and verified, with user acceptance separate. [BP10 Dashboard Deployment Map](BP10-dashboard-deployment-map-plan.md) and [BP11 Profile Picture Transport](BP11-profile-picture-transport-plan.md) are implemented.

The [UI/UX enhancement backlog](../uiux-enhancement-implementation-plans/uiux-enhancement-backlog.md) tracks borrowing and user profile pictures.

## Implementation order

0. **Finalize the database contract.** Confirm IDs, nullable relationships, enums, uniqueness, and deletion rules. Include unique user–bundle pairs, unique device serial numbers, and one bundle per deployment.
1. **Create versioned migrations and seeds.** Define tables, constraints, indexes, enums, and seeded rooms. Make schema changes reproducible rather than relying on manual dashboard edits.
2. **Implement authentication and authorization.** Follow the [authentication and authorization plan](BP02-authentication-and-authorization-plan.md) for login, logout, session handling, the current user, and server/RLS-enforced role permissions.
3. **Integrate users first.** Follow the [Users integration plan](BP03-users-integration-plan.md) for real listing, searching, creation, and updates. Run account creation and password administration on the server, keeping privileged credentials there. Derive usernames from Auth email rather than storing them in `public.user`.
4. **Move audit logging into database triggers.** Follow the [audit logging plan](BP04-audit-logging-plan.md). Start with public USER changes, preserve verified actor attribution and transactional logs, and remove duplicate explicit profile logging. Keep credential logging explicit initially because Auth updates occur separately. Establish this approach before integrating more management features.
5. **Integrate devices.** Follow the [Devices integration plan](BP05-devices-integration-plan.md) for persisted inventory, filtering/pagination, validation, concurrency checks, and trigger-based audit logging. Include `scripts/bootstrap/devices.mjs` for initial device inventory loading, alongside the existing user bootstrap tooling.
6. **Integrate bundles and deployment together.** Follow the [Bundles and Deployment integration plan](BP06-bundles-and-deployment-integration-plan.md). Use transactions for operations spanning bundle membership, device assignments, and deployment removal so failures cannot leave partially updated records.
7. **Integrate Files and connect Me (complete).** Follow the [Me and file storage integration plan](BP07-me-and-file-storage-integration-plan.md). Files owns uploads, validation, authorized reads, and cleanup; Me consumes those capabilities for profile pictures while owning profile/password edits and atomic picture linking.
8. **Connect system logs and the dashboard.** The [System Logs integration](BP08-system-logs-integration-plan.md) provides persisted reads and verified audit coverage. The [Dashboard integration](BP09-dashboard-integration-plan.md) provides manager inventory counts/search and session-scoped linked bundles for TL/Agent through separate role-specific views.

## Integration standards

- Keep each feature's provider and data access functions independent. Share Supabase clients without introducing a centralized frontend data provider.
- Explicitly refresh affected feature data after related mutations.
- Complete loading, empty, error, and pending states before moving to the next feature.
- Test permissions, failed requests, and conflicting updates alongside successful operations.
- Record audited public-table changes through database triggers in the same transaction. Supply verified actor context at trusted mutation boundaries; keep secrets out of audit metadata.

## First milestone

A user can log in, an authorized administrator can manage real users, and unauthorized requests are rejected even when made outside the UI.
