# Devices

Devices uses persisted Supabase inventory for manager-only listing, search, detail reads, creation, editing, and deletion. The feature provider owns UI state and calls feature-local server actions; Bundles, Deployment, and Dashboard retain their independent providers.

- Active IT/Executive access is verified for every action. Reads also use manager-scoped RLS; mutations use service-only RPCs that recheck the verified manager.
- Search covers ID, type, brand, model, and serial number across the dataset. Filters and immutable-ID cursors return 25 records per page; the UI reports loaded counts.
- `/devices?selected_id=<id>` opens and highlights that device in view mode, loading it by ID regardless of current filters or pagination.
- Export groups every device matching the active filters into Deployed, Unutilized, For Disposal, and Disposed CSV columns without depending on loaded pages.
- Asset IDs are supplied at creation and remain immutable. Serial uniqueness is case-insensitive. New devices are unassigned; detail edits preserve current assignments.
- Updates/deletes lock the device and compare its original fields and assignment. Conflicts preserve drafts or deletion confirmation and require refreshed details before retrying. Reloading details replaces the draft with current saved values.
- Availability means unbundled versus bundled, independent of inventory/disposal status. Disposal does not detach a device. Deletion preserves its bundle and deployment.
- Device insert/update/status/delete events originate from database triggers. Audit failures roll back writes; no-op updates emit nothing. Shared protected attribution keeps existing Users behavior.
- Mutation results, field errors, recovery requirements, and pending status come from focused `useSaveDevice` and `useDeleteDevice` hooks. They share a small `useDeviceAction` lifecycle built on `useActionState`; the provider handles selection, drafts, refreshes, and success notices. Form submissions use React actions; imperative delete confirmation dispatches within a transition. New editing sessions and confirmed refreshes clear previous action errors.
- Drafts survive responsive layout changes. Loading, read errors, pending writes, empty results, pagination, and uncertain mutation results have explicit UI states.

Brand, model, serial number, and remarks are optional; blank values are stored as null. Remarks support multiline text up to 1,000 characters. Device ID remains required and unique. See [database setup](../../../supabase/README.md) for schema and verification commands.

Export classification uses status before official assignment: For Disposal and Disposed statuses take precedence; remaining inventory devices are Deployed when `bundle_id` is present and Unutilized when it is null. Temporary borrowing affects the availability filter but does not change the official export category.
