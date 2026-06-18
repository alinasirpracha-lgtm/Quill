-- =============================================================
-- 006_add_client_email_phone.sql — Add email & phone to clients
-- =============================================================

ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT '';

-- Allow Managers to write clients too (not just Admin)
DROP POLICY IF EXISTS "clients_write_admin" ON public.clients;

CREATE POLICY "clients_write_admin_manager"
  ON public.clients FOR ALL
  USING (get_my_role() IN ('Admin','Manager'));
