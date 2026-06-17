-- =============================================================
-- 004_storage.sql — Storage buckets + policies
-- =============================================================

-- Buckets
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('documents', 'documents', false),
  ('invoices',  'invoices',  false),
  ('avatars',   'avatars',   true)
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------
-- avatars bucket — public read, owners write
-- ---------------------------------------------------------------
CREATE POLICY "avatars_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

CREATE POLICY "avatars_owner_upload"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "avatars_owner_update"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "avatars_owner_delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- ---------------------------------------------------------------
-- documents bucket — project members read, managers/admins write
-- Path convention: {project_id}/{filename}
-- ---------------------------------------------------------------
CREATE POLICY "documents_select_project_member"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'documents'
    AND auth.uid() IS NOT NULL
    AND public.is_project_member((storage.foldername(name))[1]::uuid)
  );

CREATE POLICY "documents_insert_manager_admin"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'documents'
    AND public.get_my_role() IN ('Admin','Manager')
  );

CREATE POLICY "documents_delete_manager_admin"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'documents'
    AND public.get_my_role() IN ('Admin','Manager')
  );

-- ---------------------------------------------------------------
-- invoices bucket — authenticated internal users only
-- Path convention: {project_id}/{invoice_id}.pdf
-- ---------------------------------------------------------------
CREATE POLICY "invoices_select_authenticated"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'invoices'
    AND auth.uid() IS NOT NULL
    AND public.get_my_role() IN ('Admin','Manager','Member')
  );

CREATE POLICY "invoices_insert_manager_admin"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'invoices'
    AND public.get_my_role() IN ('Admin','Manager')
  );

CREATE POLICY "invoices_delete_admin"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'invoices'
    AND public.get_my_role() = 'Admin'
  );
