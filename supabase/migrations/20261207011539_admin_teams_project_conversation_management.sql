begin;

-- A project owns its project conversations; their memberships and messages
-- already cascade from the conversation row.
alter table public.discussions
  drop constraint if exists discussions_project_id_fkey,
  add constraint discussions_project_id_fkey
    foreign key (project_id) references public.projects(id) on delete cascade;

create policy projects_admin_delete
on public.projects for delete to authenticated
using ((select public.is_admin_user()));

create policy discussions_admin_delete
on public.discussions for delete to authenticated
using (
  (select public.is_admin_user())
  and scope = 'Project'
);

-- Keep the existing creator/admin policy, but restrict project conversation
-- title and purpose updates to admins. Non-project discussions retain their
-- existing update behavior.
create policy discussions_project_rename_admin_only
on public.discussions as restrictive for update to authenticated
using (
  scope <> 'Project'
  or (select public.is_admin_user())
)
with check (
  scope <> 'Project'
  or (select public.is_admin_user())
);

grant delete on public.projects, public.discussions to authenticated;

commit;
