-- Commit this enum addition before installing device audit functions.
alter type public.system_log_type_enum add value if not exists 'DEVICE_DELETED';
