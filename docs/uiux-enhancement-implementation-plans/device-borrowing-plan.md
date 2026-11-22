# Device Borrowing Implementation Plan

Status — Implemented.

Build a separate **Borrow** page for active IT and Executive administrators. A borrow records a device’s temporary use by a receiving bundle while preserving its official allocation in `device.bundle_id`. Devices may come from another bundle or from unallocated inventory. A return ends the temporary use and retains the history. See the [backlog](uiux-enhancement-backlog.md#the-borrow-concept) and [database contract](../backend-implementation-plans/BP00-database-contract.md).

## Database design

- `public.borrow` stores one UUID per source and receiving bundle pair. Inventory is represented by a null source and participates in the same uniqueness rule. Source and receiving bundle references restrict deletion.
- `public.device_borrow` stores individual loan and return records under a pair. Each row has the device, creation and resolution timestamps, and the request UUID used for retrying batch creation. A partial unique index limits each device to one active loan. Device and pair references restrict deletion and retain history.
- Creation validates that all selected devices are available, are in inventory status, and match the reviewed source. The database adds all devices to the pair in one transaction. Returning a device resolves its record independently, leaving other devices in the pair active. Both operations use the existing inventory lock and database audit triggers.
- The original forward migration grouped existing records by source and receiving bundle, retaining IDs, timestamps, and audit events. The initial migrations now create the grouped schema directly. The grouped schema omits the legacy reason field.

## Reads and UI

- Use a dedicated `/borrows` route and navigation entry for IT and Executive. Keep the draft and mutations in the Borrow feature. Open **Create borrow** and choose an origin bundle or unallocated inventory first. Select one or more eligible devices from that origin, then choose a different receiving bundle. Changing the origin clears the device and receiving-bundle selections. Use shared pickers and form primitives. Preserve the draft on validation or stale-selection failure and refresh eligibility before retry. Show each active pair once with a **From** header, receiving bundle, and a grid of device tiles. Confirm the individual device before recording its return.
- Extend the membership-scoped personal bundle projection with separate arrays for **Devices**, **Borrow In**, and **Borrowed Out** under **Deployment Map** and **Bundle name**. Keep the map’s placement tied to the bundle’s deployment. Return empty arrays consistently and keep the existing bundle cursor and access checks. Render **Borrow In** and **Borrowed Out** independently only when their respective arrays contain active borrows. Omit both headings and sections when both arrays are empty.
- **Devices** shows officially allocated devices with no active borrow. **Borrow In** shows active borrows received by the bundle, including inventory devices. **Borrowed Out** shows active borrows sourced from the bundle and excludes those devices from **Devices**. A returned device reappears under its official bundle, or in available inventory if unallocated.
- Project only the dashboard fields needed to identify equipment and the counterpart bundle name as plain text without a link. Keep audit metadata in management views. Update manager device, bundle, and deployment views to distinguish official allocation from active use. Preserve selected official assignments when editing and explain why an active loan blocks changing them.
- Apply the same availability rule across inventory counts, available-device lists, and assignment pickers. Unallocated inventory is available only when it has no active borrow. A bundled device can be eligible for the Borrow picker without being eligible for a new official assignment.

## Implementation and verification

1. Update the database contract with the confirmed borrowing rules. Add migrations following repository ordering and the applicable migration-history policy. Verify database replay and regenerate database types through the local workflow.
2. Implement audited RPCs and inventory guards, then update management and personal bundle read projections and availability queries.
3. Build the Borrow page and connect the bundle dashboard sections. Refresh affected reads after confirmed creation or return.
4. Verify bundle-to-bundle and inventory-to-bundle flows, active and repeat returns, retry after an uncertain result, undeployed receiving bundles, and blocked deletion of devices and source or receiving bundles with active or resolved borrows. Check stale source changes, simultaneous creates, and borrow races with assignment, disposal, and deletion. Confirm denied writes for TL, Agent, inactive and anonymous sessions, membership isolation on reads, and audit rollback on failed writes.
5. Verify both source and receiving dashboards, the exclusion from **Devices**, and independent section visibility for bundles with incoming borrows, outgoing borrows, both, or neither. Confirm that the section disappears when its last active borrow is returned. Check inventory count/list consistency and the create and return flows at desktop and mobile widths.

## Verification results

The migration sequence replayed on disposable local Supabase. All eight rollback-only SQL suites passed, including borrowing authorization, availability, membership projections, retained history, and audit behavior. A concurrent create check left one active borrow on the device. Chrome verified manager creation and return, mobile dashboard visibility and removal of borrow sections, and redirect of an Agent who opened the Borrow page.
