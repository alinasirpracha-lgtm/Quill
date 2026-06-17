-- =============================================================
-- 003_triggers.sql — Auto-profile creation + updated_at
-- =============================================================

-- updated_at utility
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Auto-create profile row when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, initials, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    UPPER(LEFT(COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email), 1)),
    COALESCE(NEW.raw_user_meta_data->>'role', 'Member')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Accept invitation on sign-up: set role from invitation token
CREATE OR REPLACE FUNCTION public.handle_invitation_accept()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invite public.invitations%ROWTYPE;
  v_email  text;
BEGIN
  SELECT email INTO v_email FROM auth.users WHERE id = NEW.id;

  SELECT * INTO v_invite
  FROM public.invitations
  WHERE email = v_email
    AND accepted_at IS NULL
    AND expires_at > now()
  LIMIT 1;

  IF FOUND THEN
    UPDATE public.profiles SET role = v_invite.role WHERE id = NEW.id;
    UPDATE public.invitations SET accepted_at = now() WHERE id = v_invite.id;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_user_invitation_accept
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_invitation_accept();
