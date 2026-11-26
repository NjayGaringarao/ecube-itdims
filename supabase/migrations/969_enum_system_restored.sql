-- Identify a complete application reconstruction as one system event.
alter type public.system_log_type_enum add value 'SYSTEM_RESTORED';
