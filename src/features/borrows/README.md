# Borrows

## Feature Description

Tracks temporary device use by a receiving bundle while preserving each device’s official allocation.

## Capabilities

- Search active borrows grouped by origin and receiving bundle.
- Create a borrow for one or more devices from the same origin bundle or unallocated inventory.
- Confirm individual device returns and retain borrowing history.

## Decomposition Rules

- Management composes the searchable list and create dialog. The list owns return confirmation, and each list item renders the devices for one bundle pair.
- The provider owns the active-borrow list, creation draft, and mutation state. Feature components consume them through the feature hook.
- Loading, creation, and return each have a dedicated server action.
- Shared pickers receive eligible records and selection callbacks.

## Data Flow

The page loads active borrows through `search_active_borrow`. Both bundle pickers use `search_bundles` on open and when the query changes. The form uses `list_borrowable_devices` after an origin is selected. Create and return actions call transactional RPCs, then refresh the active-borrow list. The Dashboard reads active incoming and outgoing loans through its membership-scoped bundle projection.

## Constraints

- Active IT and Executive administrators can manage borrows.
- Each device can have one active borrow. Each creation request uses a single origin and a different receiving bundle.
- Returning a device resolves its loan independently. The group stays visible while it has active devices.
- Database triggers audit creation and return. Records referenced by borrow history are protected from hard deletion.

See the [Borrow Deployment Maps plan](../../../docs/feature-extension-implementation-plans/borrow-deployment-map-plan.md) for the planned read-only map behavior and implementation scope.
