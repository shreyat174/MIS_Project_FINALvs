-- Restore the table-level permission needed to create dealer rows.
-- The existing RLS policy continues to limit inserts to active MIS admins.
do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_tables
    where schemaname = 'public'
      and tablename = 'dealers'
      and rowsecurity = true
  ) then
    raise exception 'Refusing to grant dealer inserts: row-level security is not enabled on public.dealers.';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'dealers'
      and policyname = 'dealers_admin_insert'
      and cmd = 'INSERT'
      and roles @> array['authenticated']::name[]
      and with_check ilike '%is_admin_user%'
  ) then
    raise exception 'Refusing to grant dealer inserts: the expected admin-only dealers_admin_insert policy is missing.';
  end if;
end;
$$;

grant insert on table public.dealers to authenticated;
