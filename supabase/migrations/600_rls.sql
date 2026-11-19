-- Only self-profile reads are established here. Account administration uses
-- a trusted server checking private.can_manage_users(), not client table writes.
grant select on public."user" to authenticated;
create policy user_read_self on public."user" for select to authenticated
  using (id = (select private.actor_id()));
-- Other tables and storage objects remain inaccessible to clients until their
-- role/action and ownership policies are approved. Service credentials stay server-side.
