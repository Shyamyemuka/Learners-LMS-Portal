-- Update handle_new_user function to auto-assign master_admin role for ys304123@gmail.com
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role, is_approved)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    COALESCE((NEW.raw_user_meta_data->>'role')::app_role, 'student'),
    false
  );

  -- Check if email is the master admin email (case-insensitive)
  IF lower(NEW.email) = lower('ys304123@gmail.com') THEN
    -- Set primary role to teacher but grant master_admin privileges in user_roles
    UPDATE public.profiles SET is_approved = true, role = 'teacher', updated_at = now() WHERE id = NEW.id;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'master_admin') ON CONFLICT DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'teacher') ON CONFLICT DO NOTHING;
    DELETE FROM public.pending_approvals WHERE user_id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$;