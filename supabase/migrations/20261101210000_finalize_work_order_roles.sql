-- CivicGuard: finalize Work Orders role model.

BEGIN;

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS profiles_role_check;

-- Convert legacy test accounts to their final roles.
UPDATE public.profiles AS p
SET role = CASE
    WHEN u.email = 'authority-demo@civicguard.test'
        THEN 'department_manager'
    WHEN p.department_id IS NULL
        THEN 'citizen'
    ELSE 'employee'
END
FROM auth.users AS u
WHERE p.id = u.id
  AND p.role = 'authority';

ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check
    CHECK (role IN ('citizen', 'admin', 'employee', 'department_manager'));

ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS profiles_work_order_role_requires_department;

ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_work_order_role_requires_department
    CHECK (
        role <> 'department_manager'
        OR department_id IS NOT NULL
    );

COMMIT;
