-- The Auth trigger creates a basic profile, then invite-user upserts its MIS
-- role and dealer link using the server-only service_role client.
do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_tables
    where schemaname = 'public'
      and tablename = 'profiles'
      and rowsecurity = true
  ) then
    raise exception 'Refusing to grant profile access: row-level security is not enabled on public.profiles.';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'profiles_select_self_or_admin'
      and cmd = 'SELECT'
      and roles @> array['authenticated']::name[]
  ) then
    raise exception 'Refusing to grant profile access: the expected profile read policy is missing.';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_roles
    where rolname = 'service_role'
      and rolbypassrls = true
  ) then
    raise exception 'Refusing to grant profile access: service_role is not configured to bypass row-level security.';
  end if;
end;
$$;

-- This server-only role needs these privileges for the Auth-trigger profile
-- upsert. No table privileges or INSERT policy are added for browser users.
grant select, insert, update on table public.profiles to service_role;
