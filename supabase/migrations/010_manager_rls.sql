-- =============================================================
-- 010_manager_rls.sql — Fix Manager project access
-- Manager is an internal role with same data visibility as Admin
-- but restricted Team management actions (enforced in frontend).
-- =============================================================

-- Fix projects SELECT — Manager sees all projects (matches frontend isAdmin logic)
DROP POLICY IF EXISTS "projects_select_member_or_admin" ON public.projects;
CREATE POLICY "projects_select_member_or_admin"
  ON public.projects FOR SELECT
  USING (
    get_my_role() IN ('Admin','Manager')
    OR EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_id = projects.id AND user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.clients
      WHERE id = projects.client_id AND user_id = auth.uid()
    )
  );

-- Fix is_project_member() — Manager role gets full access to all project data
-- This ensures tasks/milestones/docs/CRs/agreements are accessible to Manager
CREATE OR REPLACE FUNCTION public.is_project_member(p_project_id uuid)
RETURNS bool
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT get_my_role() IN ('Admin','Manager')
  OR EXISTS (
    SELECT 1 FROM public.project_members
    WHERE project_id = p_project_id AND user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.projects
    WHERE id = p_project_id AND manager_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.clients c
    JOIN public.projects p ON p.client_id = c.id
    WHERE p.id = p_project_id AND c.user_id = auth.uid()
  );
$$;
