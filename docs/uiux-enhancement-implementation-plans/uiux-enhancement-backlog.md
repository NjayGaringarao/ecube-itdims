# UI/UX Enhancement Backlog

## The Borrow Concept

Borrowing represents a device temporarily used in a bundle other than its official allocation. For example, Bundle B borrows Bundle A's headset while its own is being replaced. The headset remains officially allocated to A until it is returned. Unallocated inventory devices may also be borrowed into a bundle and returned to inventory afterward.

The feature should support these general expectations:

- Administrators (IT/Executive) can create and resolve borrows through `createBorrow` and `resolveBorrow`.
- Creating a borrow identifies the device, its source, the receiving bundle, and the reason for temporary use.
- Resolving a borrow confirms its return and retains the borrowing history.
- A device can have only one active borrow and must not appear available for another assignment while borrowed.
- Borrowing preserves the device's official allocation and remains distinct from its condition and inventory/disposal status.
- Device, bundle, and deployment views should distinguish official allocation from current use, making borrowed-in and lent-out equipment easy to identify.
- Related assignment and inventory actions should account for active borrows to avoid conflicting records.
- Every borrow action is logged through a database trigger, with administrator attribution handled by the audit log.

The data model, detailed workflow, UI placement, and integration sequence will be defined when this feature is ready for planning, based on the app's state at that time.

## User Profile Pictures

The [User Profile Pictures plan](users-profile-pictures-plan.md) covers list thumbnails, full pictures in View, and administrator replacement in Edit.
