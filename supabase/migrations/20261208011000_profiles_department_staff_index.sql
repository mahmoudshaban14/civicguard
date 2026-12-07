-- CivicGuard: index for listing a department's active employees.
-- Used by the backend (service role) when a department manager picks an
-- employee for a work order. Read access is unchanged: RLS still lets users
-- read only their own profile, and admins read all.

create index if not exists profiles_department_role_active_idx
    on public.profiles (department_id, role)
    where is_active;