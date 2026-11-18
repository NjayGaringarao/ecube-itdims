-- Claim unreferenced expired uploads or old files, preventing new references until cleanup completes.
create function public.claim_file_cleanup(p_owner text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare task private.file_lifecycle; result jsonb:='[]'::jsonb; token uuid;
begin
 for task in select * from private.file_lifecycle where (p_owner is null or owner_id=p_owner)
 and ((state in ('upload','cleanup') and available_at<=now()) or (state='deleting' and claimed_until<now())) order by available_at for update skip locked limit 10 loop
  if task.file_id is not null and private.file_has_references(task.file_id) then
   update private.file_lifecycle set state='linked',claim_token=null,claimed_until=null where id=task.id;
   continue;
  end if;
  token:=gen_random_uuid();
  update private.file_lifecycle set state='deleting',claim_token=token,claimed_until=now()+interval '5 minutes' where id=task.id;
  result:=result||jsonb_build_array(jsonb_build_object('id',task.id,'bucket',task.bucket,'path',task.path,'token',token));
 end loop;
 return result;
end $$;
revoke all on function public.claim_file_cleanup(text) from public,anon,authenticated;
grant execute on function public.claim_file_cleanup(text) to service_role;
