-- Finish a claimed object deletion or release failed work for a later retry.
create function public.finish_file_cleanup(p_id uuid,p_token uuid,p_deleted boolean) returns void language plpgsql security definer set search_path='' as $$
declare task private.file_lifecycle;
begin
 if p_deleted is null then raise exception 'Cleanup result required' using errcode='22023'; end if;
 select * into task from private.file_lifecycle where id=p_id and state='deleting' and claim_token=p_token for update;
 if not found then raise exception 'Cleanup claim expired' using errcode='40001'; end if;
 if not p_deleted then update private.file_lifecycle set state='cleanup',available_at=now()+interval '5 minutes',claim_token=null,claimed_until=null where id=p_id;return; end if;
 if task.file_id is not null and private.file_has_references(task.file_id) then raise exception 'File is referenced' using errcode='23514'; end if;
 delete from public.file where id=task.file_id;
 delete from private.file_lifecycle where id=p_id;
end $$;
revoke all on function public.finish_file_cleanup(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.finish_file_cleanup(uuid,uuid,boolean) to service_role;
