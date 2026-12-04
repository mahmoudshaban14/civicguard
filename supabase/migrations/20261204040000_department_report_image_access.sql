BEGIN;

CREATE OR REPLACE FUNCTION public.can_read_department_report_image(
    object_name text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles AS p
        JOIN public.reports AS r
          ON r.assigned_department_id = p.department_id
        WHERE p.id = (SELECT auth.uid())
          AND p.role IN ('employee', 'department_manager')
          AND p.is_active IS TRUE
          AND r.image_path = object_name
    );
$$;

REVOKE ALL ON FUNCTION public.can_read_department_report_image(text)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.can_read_department_report_image(text)
TO authenticated;

DROP POLICY IF EXISTS "department staff read assigned report images"
ON storage.objects;

CREATE POLICY "department staff read assigned report images"
ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'report-images'
    AND public.can_read_department_report_image(name)
);

COMMIT;
