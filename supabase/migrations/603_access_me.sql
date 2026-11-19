-- Self-profile and file metadata writes must pass trusted validation/finalization.
revoke update(name,picture_file_id) on public."user" from authenticated;
revoke insert on public.file from authenticated;
-- Uploads use server-issued, immutable signed upload authorizations.
drop policy if exists picture_insert_own on storage.objects;
