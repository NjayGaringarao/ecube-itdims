# eCube ITDIMS

IT Device Inventory Management System for eCube Solutions. Provides administration workspaces for users, devices, and bundles of assigned equipment.

## Current Scope

The application is a UI prototype. Feature providers keep inline sample data and in-memory state; changes reset when the workspace remounts or the page reloads. Users, Devices, and Bundles have independent preview records.

Supabase configuration is included for future integration. Authentication, persistent CRUD, database constraints, role seeding, and audit logging are not connected. The sign-in screen and authenticated route group do not enforce access control yet. Location is deferred.

## Getting Started

Requires Node.js 20.9 or later and npm.

```sh
npm install
npm run dev
```

Open http://localhost:3000. Preview workspaces are available directly at `/users`, `/devices`, and `/bundles`; `/home` is a placeholder.

No Supabase service or environment variables are required for the current UI preview. Keep local credentials in `.env.local`, which is ignored by Git.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run lint` | Run ESLint |
| `npx tsc --noEmit` | Check TypeScript |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |

## Features

- **Users:** search and role filters, profile details, and account creation/editing forms.
- **Devices:** inventory search, type filters, identity and serial validation, condition/status editing, and confirmed deletion.
- **Bundles:** unique named groups with optional users and devices, searchable assignment pickers, timestamps, and confirmed deletion.

Users may belong to multiple bundles through `USER_BUNDLE` records. Each device has an optional `bundle_id` and belongs to at most one bundle. Removing a bundle releases its device links and removes user assignments without deleting those users or devices.

## Structure

```text
src/
  app/                  Routes, application shell, and global styles
  components/
    layout/             Responsive management panels and dialogs
    ui/                 Shared visual primitives
  features/
    users/              User workspace
    devices/            Device workspace
    bundles/            Bundle workspace and relationship management
    shared/             Shared pickers, hooks, and device icons
  utils/                General utilities
supabase/               Backend development configuration
```

Each feature separates presentation components, context/provider state, and domain types. Providers own workspace actions and drafts so unsaved edits survive switching between desktop panels and mobile dialogs. Shared pickers accept data and callbacks rather than depending on a feature context.

Read the feature guides for responsibilities and constraints: [Users](src/features/users/README.md), [Devices](src/features/devices/README.md), and [Bundles](src/features/bundles/README.md).

## Development Guidelines

- Keep preview fixtures inline within their feature providers until backend integration.
- Keep drafts separate from saved records; clear them when editing ends or its target changes.
- Decompose by responsibility rather than file length.
- Validate in the UI, and enforce authorization and integrity at the backend when connected.
- Never expose existing passwords or store passwords in profile records.
- Follow [AGENTS.md](AGENTS.md) and consult the installed Next.js documentation before changing framework-dependent code.

Built with Next.js App Router, React, TypeScript, Tailwind CSS, Radix UI, and Lucide icons.
