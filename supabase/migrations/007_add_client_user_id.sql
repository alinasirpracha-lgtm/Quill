-- Link clients table to auth.users for portal login
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- Index for fast lookups by user_id
CREATE INDEX IF NOT EXISTS idx_clients_user_id ON public.clients(user_id);

-- Allow clients to read their own client record
CREATE POLICY "clients_select_own_user"
  ON public.clients FOR SELECT
  USING (auth.uid() = user_id);
