-- =============================================================
-- 002_rls.sql — Row Level Security policies
-- =============================================================

-- Helper: get current user's role
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- Helper: check if current user is a member of a project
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
  ) OR public.get_my_role() = 'Admin';
$$;

-- Helper: get client_id linked to current user (for client portal)
CREATE OR REPLACE FUNCTION public.get_my_client_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  -- Clients are matched by email stored in a dedicated column (future: clients.user_id)
  -- For now returns null unless extended
  SELECT NULL::uuid;
$$;

-- ---------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR get_my_role() IN ('Admin','Manager'));

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid());

CREATE POLICY "profiles_insert_self"
  ON public.profiles FOR INSERT
  WITH CHECK (id = auth.uid());

-- ---------------------------------------------------------------
-- clients
-- ---------------------------------------------------------------
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "clients_select_authenticated"
  ON public.clients FOR SELECT
  USING (auth.uid() IS NOT NULL AND get_my_role() IN ('Admin','Manager','Member'));

CREATE POLICY "clients_write_admin"
  ON public.clients FOR ALL
  USING (get_my_role() = 'Admin');

-- ---------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "projects_select_member_or_admin"
  ON public.projects FOR SELECT
  USING (
    get_my_role() = 'Admin'
    OR manager_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_id = projects.id AND user_id = auth.uid()
    )
  );

CREATE POLICY "projects_insert_admin_manager"
  ON public.projects FOR INSERT
  WITH CHECK (get_my_role() IN ('Admin','Manager'));

CREATE POLICY "projects_update_admin_manager"
  ON public.projects FOR UPDATE
  USING (get_my_role() = 'Admin' OR manager_id = auth.uid());

CREATE POLICY "projects_delete_admin"
  ON public.projects FOR DELETE
  USING (get_my_role() = 'Admin');

-- ---------------------------------------------------------------
-- project_members
-- ---------------------------------------------------------------
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pm_select_own_or_admin"
  ON public.project_members FOR SELECT
  USING (user_id = auth.uid() OR get_my_role() IN ('Admin','Manager'));

CREATE POLICY "pm_write_admin_manager"
  ON public.project_members FOR ALL
  USING (get_my_role() IN ('Admin','Manager'));

-- ---------------------------------------------------------------
-- tasks
-- ---------------------------------------------------------------
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tasks_select"
  ON public.tasks FOR SELECT
  USING (
    get_my_role() = 'Admin'
    OR assignee_id = auth.uid()
    OR (project_id IS NOT NULL AND is_project_member(project_id))
  );

CREATE POLICY "tasks_insert_member"
  ON public.tasks FOR INSERT
  WITH CHECK (
    get_my_role() IN ('Admin','Manager')
    OR (project_id IS NOT NULL AND is_project_member(project_id))
  );

CREATE POLICY "tasks_update"
  ON public.tasks FOR UPDATE
  USING (
    get_my_role() IN ('Admin','Manager')
    OR assignee_id = auth.uid()
    OR (project_id IS NOT NULL AND is_project_member(project_id))
  );

CREATE POLICY "tasks_delete_admin_manager"
  ON public.tasks FOR DELETE
  USING (get_my_role() IN ('Admin','Manager'));

-- ---------------------------------------------------------------
-- milestones
-- ---------------------------------------------------------------
ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "milestones_select"
  ON public.milestones FOR SELECT
  USING (is_project_member(project_id));

CREATE POLICY "milestones_write_admin_manager"
  ON public.milestones FOR ALL
  USING (get_my_role() IN ('Admin','Manager'));

-- ---------------------------------------------------------------
-- invoices
-- ---------------------------------------------------------------
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "invoices_select_internal"
  ON public.invoices FOR SELECT
  USING (
    get_my_role() IN ('Admin','Manager')
    OR is_project_member(project_id)
  );

CREATE POLICY "invoices_write_admin_manager"
  ON public.invoices FOR ALL
  USING (get_my_role() IN ('Admin','Manager'));

-- ---------------------------------------------------------------
-- documents
-- ---------------------------------------------------------------
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "documents_select"
  ON public.documents FOR SELECT
  USING (is_project_member(project_id));

CREATE POLICY "documents_write_admin_manager"
  ON public.documents FOR ALL
  USING (get_my_role() IN ('Admin','Manager'));

-- ---------------------------------------------------------------
-- change_requests
-- ---------------------------------------------------------------
ALTER TABLE public.change_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cr_select"
  ON public.change_requests FOR SELECT
  USING (is_project_member(project_id));

CREATE POLICY "cr_write_admin_manager"
  ON public.change_requests FOR ALL
  USING (get_my_role() IN ('Admin','Manager'));

-- ---------------------------------------------------------------
-- agreements
-- ---------------------------------------------------------------
ALTER TABLE public.agreements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "agreements_select"
  ON public.agreements FOR SELECT
  USING (is_project_member(project_id));

CREATE POLICY "agreements_write_admin"
  ON public.agreements FOR ALL
  USING (get_my_role() = 'Admin');

-- ---------------------------------------------------------------
-- invitations
-- ---------------------------------------------------------------
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "invitations_admin_only"
  ON public.invitations FOR ALL
  USING (get_my_role() = 'Admin');
