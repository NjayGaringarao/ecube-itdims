-- Return safe user profiles and Auth-derived usernames to active managers, with search, filters, and cursor pagination.
create function public.list_managed_users(
  p_query text default '',
  p_role public.role_enum default null,
  p_status public.user_status_enum default null,
  p_after text default null,
  p_limit integer default 25,
  p_id text default null
) returns table(
  id text,
  name text,
  username text,
  role public.role_enum,
  status public.user_status_enum
) language plpgsql stable security definer
set
  search_path = '' as $$ begin if not private.can_manage_users() then raise exception 'Management access required' using errcode = '42501';

end if;

if exists(
  select
    1
  from
    public."user" u
    left join auth.users a on a.id = u.auth_id
  where
    a.email is null
    or a.email not like '%@gmail.com'
) then raise exception 'User identity data requires administrative repair';

end if;

return query
select
  u.id,
  u.name,
  split_part(a.email, '@', 1),
  u.role,
  u.status
from
  public."user" u
  join auth.users a on a.id = u.auth_id
where
  (
    p_id is null
    or u.id = p_id
  )
  and (
    p_after is null
    or u.id > p_after
  )
  and (
    p_role is null
    or u.role = p_role
  )
  and (
    p_status is null
    or u.status = p_status
  )
  and (
    strpos(lower(u.name), lower(coalesce(p_query, ''))) > 0
    or strpos(
      lower(split_part(a.email, '@', 1)),
      lower(coalesce(p_query, ''))
    ) > 0
  )
order by
  u.id
limit
  greatest(1, least(coalesce(p_limit, 25), 101));

end $$;

revoke all on function public.list_managed_users(
  text,
  public.role_enum,
  public.user_status_enum,
  text,
  integer,
  text
)
from
  public,
  anon;

grant execute on function public.list_managed_users(
  text,
  public.role_enum,
  public.user_status_enum,
  text,
  integer,
  text
) to authenticated;