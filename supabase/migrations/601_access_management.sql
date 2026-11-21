-- Forward migration: confirmed IT/Executive management and self-profile access.
create policy user_manager_read on public."user" for
select
  to authenticated using (
    (
      select
        private.can_manage_users()
    )
  );

-- Credential/account administration remains server-only. Do not grant direct
-- role/status updates under a self-profile policy.
grant
update
  (name, picture_file_id) on public."user" to authenticated;

create policy user_update_profile on public."user" for
update
  to authenticated using (
    id = (
      select
        private.actor_id()
    )
    or (
      select
        private.can_manage_users()
    )
  ) with check (
    (
      id = (
        select
          private.actor_id()
      )
      or (
        select
          private.can_manage_users()
      )
    )
    and (
      picture_file_id is null
      or exists (
        select
          1
        from
          public.file f
        where
          f.id = picture_file_id
          and f.bucket = 'profile-pictures'
          and (
            f.uploaded_by = (
              select
                private.actor_id()
            )
            or (
              select
                private.can_manage_users()
            )
          )
      )
    )
  );

do $$ declare target text;

begin foreach target in array array ['room','deployment','bundle','user_bundle','device','file','system_log'] loop execute format(
  'grant select on public.%I to authenticated',
  target
);

execute format(
  'create policy manager_read on public.%I for select to authenticated using ((select private.can_manage_users()))',
  target
);

end loop;

-- Transactional bundle/deployment writes stay behind authorized server RPCs.
-- Reference rooms and logs have no client mutation grants.
end $$;

-- A current profile picture belongs to its profile owner, including delegated uploads.
create policy file_read_own on public.file for select to authenticated using (
  (bucket <> 'profile-pictures' and uploaded_by = (select private.actor_id()))
  or (
    bucket = 'profile-pictures'
    and exists (
      select 1 from public."user" profile
      where profile.auth_id = (select auth.uid())
        and profile.status = 'ACTIVE'
        and profile.picture_file_id = file.id
        and split_part(file.path, '/', 1) = profile.auth_id::text
    )
  )
);

grant
insert
  on public.file to authenticated;

create policy file_insert_own on public.file for
insert
  to authenticated with check (
    uploaded_by = (
      select
        private.actor_id()
    )
    and bucket = 'profile-pictures'
    and (storage.foldername(path)) [1] = (
      select
        auth.uid()
    ) :: text
    and size_bytes <= 20971520
    and mime_type in ('image/jpeg', 'image/png', 'image/webp')
    and exists (
      select
        1
      from
        storage.objects o
      where
        o.bucket_id = bucket
        and o.name = path
    )
  );

create policy picture_read_own on storage.objects for
select
  to authenticated using (
    bucket_id = 'profile-pictures'
    and (
      select
        private.actor_id()
    ) is not null
    and (
      (storage.foldername(name)) [1] = (
        select
          auth.uid()
      ) :: text
      or (
        select
          private.can_manage_users()
      )
    )
  );

create policy picture_insert_own on storage.objects for
insert
  to authenticated with check (
    bucket_id = 'profile-pictures'
    and (
      select
        private.actor_id()
    ) is not null
    and (storage.foldername(name)) [1] = (
      select
        auth.uid()
    ) :: text
  );

-- Replace with new object keys. Cleanup/deletion is server-only and must check references.
-- Device mutations use authorized RPC entry points, never direct client writes.
revoke
insert
,
update
,
  delete on public.device
from
  anon,
  authenticated;

-- Allow management reads and require trusted RPCs for mutation.
revoke all on public.device_borrow from public, anon, authenticated, service_role;
grant select on public.device_borrow to authenticated, service_role;
create policy device_borrow_manager_read on public.device_borrow for select to authenticated
  using ((select private.can_manage_users()));

revoke all on public.borrow from public, anon, authenticated, service_role;
grant select on public.borrow to authenticated, service_role;
create policy borrow_manager_read on public.borrow for select to authenticated
  using ((select private.can_manage_users()));
