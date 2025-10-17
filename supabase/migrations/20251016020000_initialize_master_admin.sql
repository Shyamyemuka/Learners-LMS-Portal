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
        -- Set is_approved to true in profiles table
        UPDATE profiles SET is_approved = true WHERE id = user_id;

        -- Set role to master_admin for consistency of primary role
        UPDATE public.profiles SET role = 'master_admin' WHERE id = user_id;

        -- Insert master_admin role into user_roles table
        -- ON CONFLICT prevents duplicate entries
        INSERT INTO user_roles (user_id, role) VALUES (user_id, 'master_admin')
        ON CONFLICT (user_id, role) DO NOTHING;
    END IF;
END $$;