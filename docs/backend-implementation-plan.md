# Backend Implementation Plan

Integrate one complete feature at a time, starting with authentication and users. Keep feature providers as the boundary between the UI and backend so existing decomposed components remain useful.

## Implementation order

0. **Finalize the database contract.** Confirm IDs, nullable relationships, enums, uniqueness, and deletion rules. Include unique user–bundle pairs, unique device serial numbers, and one bundle per deployment.
1. **Create versioned migrations and seeds.** Define tables, constraints, indexes, enums, and seeded rooms. Make schema changes reproducible rather than relying on manual dashboard edits.
2. **Implement authentication and authorization.** Follow the [authentication and authorization plan](BP02-authentication-and-authorization-plan.md) for login, logout, session handling, the current user, and server/RLS-enforced role permissions.
3. **Integrate users first.** Follow the [Users integration plan](BP03-users-integration-plan.md) for real listing, searching, creation, and updates. Run account creation and password administration on the server, keeping privileged credentials there. Derive usernames from Auth email rather than storing them in `public.user`.
4. **Integrate devices.** Implement validation, filters, pagination, and database error handling. Enforce unique IDs and serial numbers in the database and provide readable form errors.
5. **Integrate bundles and deployment together.** Use transactions for operations spanning bundle membership, device assignments, and deployment removal so failures cannot leave partially updated records.
6. **Connect Me and file storage.** Implement profile updates, password changes, and picture uploads using the general file model. Define replacement and deletion behavior for stored files.
7. **Connect system logs and the dashboard.** Generate logs server-side for successful changes. Connect dashboard queries once the underlying inventory data is reliable.

## Integration standards

- Keep each feature's provider and data access functions independent. Share Supabase clients without introducing a centralized frontend data provider.
- Explicitly refresh affected feature data after related mutations.
- Complete loading, empty, error, and pending states before moving to the next feature.
- Test permissions, failed requests, and conflicting updates alongside successful operations.

## First milestone

A user can log in, an authorized administrator can manage real users, and unauthorized requests are rejected even when made outside the UI.
