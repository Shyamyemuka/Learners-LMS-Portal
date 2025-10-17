-- Initialize master admin user with email ys304123@gmail.com
-- This migration automatically approves the user and assigns master_admin role
-- It is idempotent and handles cases where the user doesn't exist yet

DO $$
DECLARE
    user_id UUID;
BEGIN
    -- Query for the user by email
    SELECT id INTO user_id FROM auth.users WHERE email = 'ys304123@gmail.com';

    -- If user exists, update approval status and assign role
    IF user_id IS NOT NULL THEN
        -- Set is_approved to true and bump updated_at in profiles table
        UPDATE public.profiles SET is_approved = true, updated_at = now() WHERE id = user_id;

        -- Set primary role to teacher while preserving master_admin privileges in user_roles
        UPDATE public.profiles SET role = 'teacher', updated_at = now() WHERE id = user_id;

        -- Insert master_admin role into public.user_roles table (preserve existing behavior)
        INSERT INTO public.user_roles (user_id, role) VALUES (user_id, 'master_admin')
        ON CONFLICT (user_id, role) DO NOTHING;

        -- Also ensure the teacher role exists in public.user_roles for this user
        INSERT INTO public.user_roles (user_id, role) VALUES (user_id, 'teacher')
        ON CONFLICT (user_id, role) DO NOTHING;

    -- Clean up any pending approvals for the master admin (qualify column to avoid tautology)
    DELETE FROM public.pending_approvals pa WHERE pa.user_id = user_id;
    END IF;
END $$;