# App Shell

## Feature Description

Provides the application frame and navigation, with a feature boundary for authentication and role-aware access.

## Capabilities

- Present application identity and route navigation.
- Indicate the active workspace and adapt navigation to available screen space.
- Authenticate username/password sessions and perform actual logout.
- Resolve the active actor server-side and enforce IT/Executive management access; TL/Agent access Dashboard and My Profile.

## Decomposition Rules

- The shell composes branding, navigation, workspace content, and account controls.
- Keep session and role logic within this feature as authentication is integrated.
- Keep visual primitives in shared UI; workspace behavior belongs to its own feature.

## Data Flow

Route and session information -> available navigation and account actions -> application shell -> workspace.

Cookie-aware Supabase server client -> verified Auth identity -> public profile via auth_id -> request-scoped actor -> ActorProvider and page guards. Navigation uses actor context for presentation; each protected page resolves access on the server.

## Constraints

- Navigation visibility does not replace authorization at route and data boundaries.
- Authentication actions must update the actual session; navigation alone is not logout.
- Workspace providers retain ownership of their feature state.
