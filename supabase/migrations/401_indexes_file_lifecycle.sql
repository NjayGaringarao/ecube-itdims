-- Bound cleanup scans and serialize active self-service credential changes per account.
create index file_lifecycle_pending on private.file_lifecycle(state,available_at);
create unique index me_credentials_pending on private.me_credentials(actor_id) where state in ('pending','uncertain');
