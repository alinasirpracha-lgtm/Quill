-- =============================================================
-- 009_fixes.sql — Bug fixes
-- =============================================================

-- ---------------------------------------------------------------
-- 1. Fix change_requests.status CHECK constraint
--    App uses: Draft, Submitted, Approved, Rejected, Implemented
--    Old constraint only allowed: Pending, Approved, Rejected
-- ---------------------------------------------------------------
ALTER TABLE public.change_requests
  DROP CONSTRAINT IF EXISTS change_requests_status_check;

ALTER TABLE public.change_requests
  ADD CONSTRAINT change_requests_status_check
  CHECK (status IN ('Draft','Submitted','Approved','Rejected','Implemented','Pending'));

-- ---------------------------------------------------------------
-- 2. Fix projects.status CHECK constraint — add 'Cancelled'
-- ---------------------------------------------------------------
ALTER TABLE public.projects
  DROP CONSTRAINT IF EXISTS projects_status_check;

ALTER TABLE public.projects
  ADD CONSTRAINT projects_status_check
  CHECK (status IN ('Active','On Hold','Completed','Cancelled'));

-- ---------------------------------------------------------------
-- 3. Fix documents.type CHECK constraint — add 'Brief'
-- ---------------------------------------------------------------
ALTER TABLE public.documents
  DROP CONSTRAINT IF EXISTS documents_type_check;

ALTER TABLE public.documents
  ADD CONSTRAINT documents_type_check
  CHECK (type IN ('Contract','SOW','Design','Spec','Notes','Brief'));

-- ---------------------------------------------------------------
-- 4. Fix get_my_client_id() — return actual client id for portal
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_client_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT id FROM public.clients WHERE user_id = auth.uid() LIMIT 1;
$$;

-- ---------------------------------------------------------------
-- 5. Fix is_project_member() — include client portal access
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_project_member(p_project_id uuid)
RETURNS bool
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.project_members
    WHERE project_id = p_project_id AND user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.projects
    WHERE id = p_project_id AND manager_id = auth.uid()
  ) OR public.get_my_role() = 'Admin'
  OR EXISTS (
    SELECT 1 FROM public.clients c
    JOIN public.projects p ON p.client_id = c.id
    WHERE p.id = p_project_id AND c.user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------
-- 6. Fix projects SELECT policy — add Client portal clause
-- ---------------------------------------------------------------
DROP POLICY IF EXISTS "projects_select_member_or_admin" ON public.projects;

CREATE POLICY "projects_select_member_or_admin"
  ON public.projects FOR SELECT
  USING (
    get_my_role() = 'Admin'
    OR manager_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_id = projects.id AND user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.clients
      WHERE id = projects.client_id AND user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------
-- 7. Fix invoices SELECT policy — add Client portal clause
-- ---------------------------------------------------------------
DROP POLICY IF EXISTS "invoices_select_internal" ON public.invoices;

CREATE POLICY "invoices_select_internal"
  ON public.invoices FOR SELECT
  USING (
    get_my_role() IN ('Admin','Manager')
    OR is_project_member(project_id)
    OR EXISTS (
      SELECT 1 FROM public.projects p
      JOIN public.clients c ON c.id = p.client_id
      WHERE p.id = project_id AND c.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------
-- 8. Ensure authenticated role has grants on all tables
--    (is_project_member now includes client check, milestones/docs
--     already use is_project_member so they inherit the fix)
-- ---------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO authenticated, anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clients TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.milestones TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoices TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.documents TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.change_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agreements TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.invitations TO authenticated;

GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.is_project_member(uuid) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_my_client_id() TO authenticated, anon;
