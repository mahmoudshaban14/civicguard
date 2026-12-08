-- CivicGuard: department managers can see the active employees of their own department.
--
-- Why: the Work Orders page loads employees for assignment by reading public.profiles
-- with the manager's own session. RLS allowed only "read own profile" (and admins),
-- so a department manager got an empty list.
--
-- What this adds:
--   1. public.current_manager_department_id(): the department of the signed-in user,
--      only if that user is an ACTIVE department_manager; otherwise NULL.
--      SECURITY DEFINER (like public.is_admin()) so the policy does not read profiles
--      under RLS. Reading profiles directly inside a profiles policy recurses
--      ("infinite recursion detected in policy for relation profiles") and would
--      break every read of profiles for every signed-in user.
--   2. Policy "department managers read own department employees" on public.profiles:
--      an active manager can SELECT the rows of ACTIVE employees in their own department.
--
-- Not changed: admin policies, "read own profile", update rights, other tables, other roles.
-- Note: RLS works per row. For those employee rows a manager can read every column that
-- the authenticated role may select (including national_id and phone_number).

create or replace function public.current_manager_department_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.department_id
  from public.profiles p
  where p.id = auth.uid()
    and p.role = 'department_manager'
    and p.is_active = true
$$;

-- Same rule as is_admin(): signed-in users only (RLS policies call it)
revoke execute on function public.current_manager_department_id() from public, anon;
grant execute on function public.current_manager_department_id() to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'department managers read own department employees'
  ) then
    create policy "department managers read own department employees"
      on public.profiles
      for select
      to authenticated
      using (
        role = 'employee'
        and is_active = true
        and department_id is not null
        and department_id = (select public.current_manager_department_id())
      );
  end if;
end $$;
