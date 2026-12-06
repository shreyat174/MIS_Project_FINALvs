-- DRAFT ONLY: project-based internal Teams conversations.
-- Do not apply until the migration and its RLS behavior have been reviewed.

begin;

create table public.projects (
  -- Keep the UUID string-compatible with discussions.id and project_id.
  id text primary key default (gen_random_uuid()::text),
  name text not null check (length(btrim(name)) > 0),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.project_members (
  project_id text not null references public.projects(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  added_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (project_id, profile_id)
);

create table public.discussion_members (
  discussion_id text not null references public.discussions(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  added_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (discussion_id, profile_id)
);

alter table public.discussions
  add column project_id text,
  add column purpose text,
  add column created_by uuid;

alter table public.discussions
  alter column dealer_id drop not null,
  add constraint discussions_project_id_fkey
    foreign key (project_id) references public.projects(id) on delete restrict,
  add constraint discussions_created_by_fkey
    foreign key (created_by) references public.profiles(id) on delete restrict;

alter table public.discussions
  drop constraint discussions_scope_check,
  add constraint discussions_scope_check
    check (scope = any (array['Dealer'::text, 'Order'::text, 'Project'::text])),
  add constraint discussions_project_fields_check
    check (
      (
        scope = 'Project'
        and project_id is not null
        and dealer_id is null
        and order_id is null
        and created_by is not null
        and purpose is not null
        and length(btrim(purpose)) > 0
      )
      or (
        scope in ('Dealer', 'Order')
        and project_id is null
        and dealer_id is not null
      )
    );

create index project_members_profile_project_idx
  on public.project_members (profile_id, project_id);

create index discussions_project_created_idx
  on public.discussions (project_id, created_at desc);

create index discussion_members_profile_discussion_idx
  on public.discussion_members (profile_id, discussion_id);

create index messages_discussion_created_idx
  on public.messages (discussion_id, created_at, id);

create or replace function public.teams_is_project_member(
  p_project_id text,
  p_profile_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.project_members as pm
    join public.profiles as p on p.id = pm.profile_id
    where pm.project_id = p_project_id
      and pm.profile_id = p_profile_id
      and p.is_active is true
      and p.role = 'employee'
  );
$$;

create or replace function public.teams_can_access_project(p_project_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_internal_user()
    and (
      public.is_admin_user()
      or (
        public.current_user_role() = 'employee'
        and public.teams_is_project_member(p_project_id, (select auth.uid()))
      )
    );
$$;

create or replace function public.teams_can_access_discussion(p_discussion_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_internal_user()
    and (
      public.is_admin_user()
      or exists (
        select 1
        from public.discussions as d
        where d.id = p_discussion_id
          and d.scope = 'Project'
          and d.project_id is not null
          and public.current_user_role() = 'employee'
          and public.teams_is_project_member(d.project_id, (select auth.uid()))
          and exists (
            select 1
            from public.discussion_members as dm
            where dm.discussion_id = d.id
              and dm.profile_id = (select auth.uid())
          )
      )
    );
$$;

create or replace function public.teams_can_manage_discussion_members(
  p_discussion_id text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
select public.is_internal_user()
  and exists (
    select 1
    from public.discussions as d
    where d.id = p_discussion_id
      and d.scope = 'Project'
      and d.project_id is not null
      and (
        public.is_admin_user()
        or (
          public.current_user_role() = 'employee'
          and d.created_by = (select auth.uid())
          and public.teams_is_project_member(d.project_id, (select auth.uid()))
        )
      )
  );
$$;

create or replace function public.teams_can_add_discussion_member(
  p_discussion_id text,
  p_profile_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.teams_can_manage_discussion_members(p_discussion_id)
    and exists (
      select 1
      from public.discussions as d
      join public.profiles as p on p.id = p_profile_id
      where d.id = p_discussion_id
        and d.scope = 'Project'
        and d.project_id is not null
        and p.is_active is true
        and (
          p.role = 'admin'
          or (
            p.role = 'employee'
            and public.teams_is_project_member(d.project_id, p.id)
          )
        )
    );
$$;

create or replace function public.teams_get_project_eligible_members(
  p_project_id text
)
returns table (profile_id uuid, full_name text, role text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_internal_user()
     or not public.teams_can_access_project(p_project_id)
     or not exists (
       select 1
       from public.projects as pr
       where pr.id = p_project_id
     )
  then
    raise exception 'Project member list is not available to this user.'
      using errcode = '42501';
  end if;

  return query
    select p.id, p.full_name, p.role
    from public.profiles as p
    where p.is_active is true
      and (
        p.role = 'admin'
        or (
          p.role = 'employee'
          and public.teams_is_project_member(p_project_id, p.id)
        )
      )
    order by p.full_name, p.id;
end;
$$;

create or replace function public.teams_set_message_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author_name text;
begin
  if not public.is_internal_user()
     or new.sender_id is distinct from (select auth.uid())
  then
    raise exception 'The message sender must be the authenticated internal user.'
      using errcode = '42501';
  end if;

  select coalesce(nullif(btrim(p.full_name), ''), p.email)
    into v_author_name
  from public.profiles as p
  where p.id = (select auth.uid())
    and p.is_active is true
    and p.role in ('employee', 'admin');

  if v_author_name is null then
    raise exception 'An active internal profile is required to send messages.'
      using errcode = '42501';
  end if;

  new.author_name := v_author_name;
  return new;
end;
$$;

create or replace function public.teams_add_discussion_creator_as_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.discussion_members (discussion_id, profile_id, added_by)
  values (new.id, new.created_by, new.created_by)
  on conflict (discussion_id, profile_id) do nothing;

  return new;
end;
$$;

alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.discussion_members enable row level security;
alter table public.discussions enable row level security;
alter table public.messages enable row level security;

drop policy if exists discussions_internal_all on public.discussions;
drop policy if exists messages_internal_all on public.messages;

create policy projects_select_member_or_admin
on public.projects for select to authenticated
using ((select public.teams_can_access_project(id)));

create policy projects_admin_insert
on public.projects for insert to authenticated
with check (
  (select public.is_admin_user())
  and created_by = (select auth.uid())
);

create policy projects_admin_rename
on public.projects for update to authenticated
using ((select public.is_admin_user()))
with check ((select public.is_admin_user()));

create policy project_members_select_project_access
on public.project_members for select to authenticated
using ((select public.teams_can_access_project(project_id)));

create policy project_members_admin_insert
on public.project_members for insert to authenticated
with check (
  (select public.is_admin_user())
  and added_by = (select auth.uid())
  and exists (
    select 1
    from public.profiles as p
    where p.id = profile_id
      and p.role = 'employee'
      and p.is_active is true
  )
);

create policy project_members_admin_delete
on public.project_members for delete to authenticated
using ((select public.is_admin_user()));

create policy discussions_select_member_or_admin
on public.discussions for select to authenticated
using ((select public.teams_can_access_discussion(id)));

create policy discussions_insert_project_conversation
on public.discussions for insert to authenticated
with check (
  (select public.is_internal_user())
  and scope = 'Project'
  and project_id is not null
  and created_by = (select auth.uid())
  and purpose is not null
  and length(btrim(purpose)) > 0
  and (select public.teams_can_access_project(project_id))
);

create policy discussions_update_creator_or_admin
on public.discussions for update to authenticated
using (
  (select public.is_admin_user())
  or (
    created_by = (select auth.uid())
    and (select public.teams_can_access_discussion(id))
  )
)
with check (
  (select public.is_admin_user())
  or (
    created_by = (select auth.uid())
    and (select public.teams_can_access_discussion(id))
  )
);

create policy discussion_members_select_accessible
on public.discussion_members for select to authenticated
using (
  (select public.teams_can_access_discussion(discussion_id))
  or (select public.teams_can_manage_discussion_members(discussion_id))
);

create policy discussion_members_insert_creator_or_admin
on public.discussion_members for insert to authenticated
with check (
  added_by = (select auth.uid())
  and (select public.teams_can_add_discussion_member(discussion_id, profile_id))
);

create policy discussion_members_delete_creator_or_admin
on public.discussion_members for delete to authenticated
using (
  (select public.is_admin_user())
  or (
    (select public.teams_can_manage_discussion_members(discussion_id))
    and profile_id <> (select auth.uid())
  )
);

create policy messages_select_member_or_admin
on public.messages for select to authenticated
using ((select public.teams_can_access_discussion(discussion_id)));

create policy messages_insert_member_as_sender
on public.messages for insert to authenticated
with check (
  (select public.is_internal_user())
  and sender_id = (select auth.uid())
  and (select public.teams_can_access_discussion(discussion_id))
);

create trigger discussions_add_creator_membership
after insert on public.discussions
for each row
when (new.scope = 'Project' and new.project_id is not null)
execute function public.teams_add_discussion_creator_as_member();

create trigger messages_set_authenticated_identity
before insert on public.messages
for each row
execute function public.teams_set_message_identity();

revoke all on public.projects, public.project_members, public.discussion_members
  from public, anon, authenticated;
grant select on public.projects to authenticated;
grant insert (name, created_by) on public.projects to authenticated;
grant update (name) on public.projects to authenticated;
grant select, delete on public.project_members to authenticated;
grant insert (project_id, profile_id, added_by)
  on public.project_members to authenticated;
grant select, delete on public.discussion_members to authenticated;
grant insert (discussion_id, profile_id, added_by)
  on public.discussion_members to authenticated;

revoke all on public.discussions, public.messages from public, anon, authenticated;
grant select on public.discussions to authenticated;
grant insert (id, scope, dealer_id, order_id, title, project_id, purpose, created_by)
  on public.discussions to authenticated;
grant update (title, purpose) on public.discussions to authenticated;
grant select on public.messages to authenticated;
-- The frontend must omit author_name; the trigger derives it from the active profile.
grant insert (id, discussion_id, sender_id, message)
  on public.messages to authenticated;

revoke all on function public.teams_is_project_member(text, uuid)
  from public, anon, authenticated;
revoke all on function public.teams_can_access_project(text)
  from public, anon;
revoke all on function public.teams_can_access_discussion(text)
  from public, anon;
revoke all on function public.teams_can_manage_discussion_members(text)
  from public, anon;
revoke all on function public.teams_can_add_discussion_member(text, uuid)
  from public, anon;
revoke all on function public.teams_get_project_eligible_members(text)
  from public, anon;
revoke all on function public.teams_set_message_identity()
  from public, anon;
revoke all on function public.teams_add_discussion_creator_as_member()
  from public, anon;

grant execute on function public.teams_can_access_project(text) to authenticated;
grant execute on function public.teams_can_access_discussion(text) to authenticated;
grant execute on function public.teams_can_manage_discussion_members(text) to authenticated;
grant execute on function public.teams_can_add_discussion_member(text, uuid) to authenticated;
grant execute on function public.teams_get_project_eligible_members(text) to authenticated;
grant execute on function public.teams_set_message_identity() to authenticated;
grant execute on function public.teams_add_discussion_creator_as_member() to authenticated;

commit;
