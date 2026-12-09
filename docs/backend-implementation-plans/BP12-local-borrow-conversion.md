# BP12: Local Borrow Conversion and Reconciliation

This runbook is for a local database that already applied the grouped `public.borrow` and retained `public.device_borrow` migrations. It is not a migration and must not run automatically. The fresh-replay schema is folded into the original migrations; applying those changed files does not convert an existing database or rerun already-recorded versions.

Do not reset, truncate, or delete the local database. Stop application writes and make an independently stored, verified PostgreSQL dump before proceeding:

```sh
pg_dump --format=custom --file=ecube-itdims-before-bp12.dump "$DATABASE_URL"
pg_restore --list ecube-itdims-before-bp12.dump
```

Use the local database URL only. Do not print or commit connection strings or the dump. If any preflight query below returns a row, stop and resolve it explicitly before conversion.

## Preflight

Count the old rows and inspect the stored grouping:

```sql
select
  pair.source_bundle_id,
  pair.receiving_bundle_id,
  count(*) filter (where loan.resolved_at is null) as active_rows,
  count(*) filter (where loan.resolved_at is not null) as resolved_rows
from public.device_borrow loan
join public.borrow pair on pair.id = loan.borrow_id
group by pair.source_bundle_id, pair.receiving_bundle_id
order by pair.source_bundle_id nulls first, pair.receiving_bundle_id;
```

Every active row must have exactly one matching creation event. Preserve its row ID, request ID, device ID, and `created_at` unchanged:

```sql
select loan.id, loan.request_id, loan.device_id, loan.created_at, pair.id as pair_id
from public.device_borrow loan
join public.borrow pair on pair.id = loan.borrow_id
left join lateral (
  select count(*) as event_count
  from public.system_log event
  where event.type = 'BORROW_CREATED'
    and event.metadata->>'borrow_id' = loan.id::text
    and event.metadata->>'bundle_pair_id' = pair.id::text
    and event.metadata->>'device_id' = loan.device_id
    and event.metadata->>'operation_id' = loan.request_id::text
    and (event.metadata->>'created_at')::timestamptz = loan.created_at
    and event.metadata ? 'source_bundle'
    and event.metadata ? 'receiving_bundle'
) created on true
where loan.resolved_at is null
  and created.event_count <> 1;
```

Every resolved row must have exactly one corresponding return event with the event-time bundle snapshots and original loan timestamp. Do not discard any row reported here. Investigate it and obtain explicit repair instructions; do not generate a replacement audit event as part of this conversion.

```sql
select loan.id, loan.resolved_at, loan.device_id, pair.id as pair_id
from public.device_borrow loan
join public.borrow pair on pair.id = loan.borrow_id
left join lateral (
  select count(*) as event_count
  from public.system_log event
  where event.type = 'BORROW_RESOLVED'
    and event.metadata->>'borrow_id' = loan.id::text
    and event.metadata->>'bundle_pair_id' = pair.id::text
    and event.metadata->>'device_id' = loan.device_id
    and (event.metadata->>'created_at')::timestamptz = loan.created_at
    and (event.metadata->>'resolved_at')::timestamptz = loan.resolved_at
    and event.metadata ? 'actor_id'
    and event.metadata ? 'actor_name'
    and event.metadata ? 'source_bundle'
    and event.metadata ? 'receiving_bundle'
) returned on true
where loan.resolved_at is not null
  and returned.event_count <> 1;
```

Check active-device uniqueness and foreign-key participants:

```sql
select device_id, count(*)
from public.device_borrow
where resolved_at is null
group by device_id
having count(*) > 1;

select loan.id
from public.device_borrow loan
join public.borrow pair on pair.id = loan.borrow_id
left join public.device device on device.id = loan.device_id
left join public.bundle receiving on receiving.id = pair.receiving_bundle_id
left join public.bundle source on source.id = pair.source_bundle_id
where device.id is null
   or receiving.id is null
   or (pair.source_bundle_id is not null and source.id is null)
   or (pair.source_bundle_id is not null
       and pair.source_bundle_id = pair.receiving_bundle_id);
```

Also save the total active-row count, the per-pair counts above, and the set of active `(id, request_id, device_id, created_at)` values for post-conversion comparison.

## Conversion order

Perform the conversion during a maintenance window, in one reviewed transaction, against the schema version confirmed by preflight:

1. Copy `source_bundle_id` and `receiving_bundle_id` from each existing pair onto every device row. Do not change active row IDs, request IDs, device IDs, or creation timestamps.
2. Recheck that every copied pair matches its prior pair and that the number of active rows and per-pair counts are unchanged.
3. Only after the resolved-event query returns no rows, remove old resolved rows. Drop or replace the old `device_borrow` guard and audit trigger before this cleanup so the conversion does not fabricate duplicate return events. Keep the existing inventory lock until new triggers are installed.
4. Remove the old pair foreign key and resolved-time constraint; drop the resolved rows' history fields and old pair-based indexes. Add direct device, source-bundle, and receiving-bundle references, the nullable-source/distinct-receiver check, the unique active device constraint, and the request/device uniqueness constraint.
5. Install the active-only guard and insert/delete audit trigger from [714_trigger_device_borrow_audit.sql](../../supabase/migrations/714_trigger_device_borrow_audit.sql). Reinstall the updated availability, dashboard, workspace, and borrow RPC definitions from their canonical migrations. The delete audit trigger must be active before normal return operations resume.
6. Remove `borrow_manager_read` and the `public.borrow` table only after all active rows have direct bundle references and all checks pass. The append-only `system_log` rows remain unchanged.

The canonical files are not a forward migration for this existing database. Do not run `supabase db reset`, do not run `supabase migration repair`, and do not assume `supabase migration up` will replace already-applied definitions. Apply the reviewed conversion and changed function/policy definitions using a separately approved local procedure; keep the existing migration history intact. The retained `309_constraint_borrow.sql` version is an intentional no-op for compatibility with local histories that already recorded that version.

## Post-conversion checks

Confirm all of the following before enabling writes:

- `public.borrow` and `public.device_borrow.resolved_at` are absent.
- Each active row has its old ID, request ID, device ID, timestamp, and copied source/receiving IDs.
- The active row count and per-pair device counts match the saved pre-conversion values.
- No device has more than one active row.
- `BORROW_CREATED` event count and payloads are unchanged; no conversion-time borrow events were emitted.
- Every removed resolved row was covered by one verified `BORROW_RESOLVED` event; return-event counts and payloads are unchanged.
- Active device and bundle references block deletion; after a return, the device and either bundle may be hard-deleted without a borrow foreign-key failure.
- Availability, inventory counts, dashboard Borrow In/Out, bundle workspace, Borrow aggregation, create retries, and returns all use the active-only schema.

Keep the pre-conversion dump until the application and all post-conversion checks have been verified.
