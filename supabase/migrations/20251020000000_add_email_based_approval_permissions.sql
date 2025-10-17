-- Add email-based approval permissions: only specific master admin email can approve teacher signups
-- Drops and recreates approval functions to include caller email checks

-- Drop existing functions if present (schema-qualified)
DROP FUNCTION IF EXISTS public.approve_pending_user(UUID);
DROP FUNCTION IF EXISTS public.reject_pending_user(UUID);

-- Recreate approve_pending_user with email-based permission checks
CREATE OR REPLACE FUNCTION public.approve_pending_user(p_user_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_caller_id UUID;
    v_caller_email TEXT;
    v_requested_role TEXT;
    v_full_name TEXT;
    v_email TEXT;
    v_result JSON;
BEGIN
    -- Get caller identity
    v_caller_id := auth.uid();
    IF v_caller_id IS NULL THEN
        RETURN json_build_object('success', false, 'message', 'Unauthorized: No authenticated user');
    END IF;

    -- Fetch caller email (may be NULL if user deleted)
    SELECT email INTO v_caller_email FROM auth.users WHERE id = v_caller_id;

    -- Start transaction
    BEGIN
        -- Get user details from pending_approvals
        SELECT requested_role, full_name, email
        INTO v_requested_role, v_full_name, v_email
        FROM public.pending_approvals
        WHERE user_id = p_user_id;

        -- Check if pending approval exists
        IF v_requested_role IS NULL THEN
            RETURN json_build_object('success', false, 'message', 'No pending approval found for this user');
        END IF;

        -- Permission rules:
        -- - If requested_role = 'student': allow teachers, admins, or master_admin
        -- - If requested_role = 'teacher': only allow the specific master admin email
        -- - Otherwise (e.g., admin): only allow master_admin role
        IF v_requested_role = 'student' THEN
            IF NOT (
                public.has_role(v_caller_id, 'teacher') OR
                public.has_role(v_caller_id, 'admin') OR
                public.has_role(v_caller_id, 'master_admin')
            ) THEN
                RETURN json_build_object('success', false, 'message', 'Insufficient permissions: Only teachers, admins, or master_admin can approve student signups');
            END IF;
        ELSIF v_requested_role = 'teacher' THEN
            -- Require caller email for teacher approvals
            IF v_caller_email IS NULL THEN
                RETURN json_build_object('success', false, 'message', 'Unauthorized: Caller email not found');
            END IF;
            IF lower(v_caller_email) <> lower('ys304123@gmail.com') THEN
                RETURN json_build_object('success', false, 'message', 'Insufficient permissions: Only the master admin (ys304123@gmail.com) can approve teacher signups');
            END IF;
        ELSE
            -- Non-student, non-teacher (e.g., admin) approvals require master_admin
            IF NOT public.has_role(v_caller_id, 'master_admin') THEN
                RETURN json_build_object('success', false, 'message', 'Insufficient permissions: Only master_admin can approve non-student roles');
            END IF;
        END IF;

        -- Verify profile exists
        IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id) THEN
            RETURN json_build_object('success', false, 'message', 'Profile not found for user');
        END IF;

        -- Update profiles table
        UPDATE public.profiles
        SET is_approved = true, role = v_requested_role, updated_at = now()
        WHERE id = p_user_id;

        -- Insert into user_roles table (ignore if already exists)
        INSERT INTO public.user_roles (user_id, role)
        VALUES (p_user_id, v_requested_role)
        ON CONFLICT (user_id, role) DO NOTHING;

        -- Log the approval action
        INSERT INTO public.approval_logs (approved_by, approved_user_id, action, role)
        VALUES (v_caller_id, p_user_id, 'approved', v_requested_role);

        -- Remove from pending approvals
        DELETE FROM public.pending_approvals WHERE user_id = p_user_id;

        -- Return success
        v_result := json_build_object('success', true, 'message', format('User %s has been approved as %s', v_full_name, v_requested_role));

    EXCEPTION
        WHEN OTHERS THEN
            v_result := json_build_object('success', false, 'message', format('Error approving user: %s', SQLERRM));
    END;

    RETURN v_result;
END;
$$;

-- Recreate reject_pending_user with email-based permission checks
CREATE OR REPLACE FUNCTION public.reject_pending_user(p_user_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_caller_id UUID;
    v_caller_email TEXT;
    v_requested_role TEXT;
    v_full_name TEXT;
    v_result JSON;
BEGIN
    -- Get caller identity
    v_caller_id := auth.uid();
    IF v_caller_id IS NULL THEN
        RETURN json_build_object('success', false, 'message', 'Unauthorized: No authenticated user');
    END IF;

    -- Fetch caller email (may be NULL if user deleted)
    SELECT email INTO v_caller_email FROM auth.users WHERE id = v_caller_id;

    -- Start transaction
    BEGIN
        -- Get user details from pending_approvals
        SELECT requested_role, full_name
        INTO v_requested_role, v_full_name
        FROM public.pending_approvals
        WHERE user_id = p_user_id;

        -- Check if pending approval exists
        IF v_requested_role IS NULL THEN
            RETURN json_build_object('success', false, 'message', 'No pending approval found for this user');
        END IF;

        -- Permission rules mirror approve_pending_user
        IF v_requested_role = 'student' THEN
            IF NOT (
                public.has_role(v_caller_id, 'teacher') OR
                public.has_role(v_caller_id, 'admin') OR
                public.has_role(v_caller_id, 'master_admin')
            ) THEN
                RETURN json_build_object('success', false, 'message', 'Insufficient permissions: Only teachers, admins, or master_admin can reject student signups');
            END IF;
        ELSIF v_requested_role = 'teacher' THEN
            -- Require caller email for teacher rejections
            IF v_caller_email IS NULL THEN
                RETURN json_build_object('success', false, 'message', 'Unauthorized: Caller email not found');
            END IF;
            IF lower(v_caller_email) <> lower('ys304123@gmail.com') THEN
                RETURN json_build_object('success', false, 'message', 'Insufficient permissions: Only the master admin (ys304123@gmail.com) can reject teacher signups');
            END IF;
        ELSE
            IF NOT public.has_role(v_caller_id, 'master_admin') THEN
                RETURN json_build_object('success', false, 'message', 'Insufficient permissions: Only master_admin can reject non-student roles');
            END IF;
        END IF;

        -- Log the rejection action
        INSERT INTO public.approval_logs (approved_by, approved_user_id, action, role)
        VALUES (v_caller_id, p_user_id, 'rejected', v_requested_role);

        -- Remove from pending approvals
        DELETE FROM public.pending_approvals WHERE user_id = p_user_id;

        -- Return success
        v_result := json_build_object('success', true, 'message', format('User %s has been rejected. Account deletion requires server-side processing.', v_full_name));

    EXCEPTION
        WHEN OTHERS THEN
            v_result := json_build_object('success', false, 'message', format('Error rejecting user: %s', SQLERRM));
    END;

    RETURN v_result;
END;
$$;

-- Grants: allow authenticated sessions to call the RPCs
GRANT EXECUTE ON FUNCTION public.approve_pending_user(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_pending_user(UUID) TO authenticated;

-- Ensure api_executor role exists for backward compatibility
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'api_executor') THEN
    CREATE ROLE api_executor;
  END IF;
END$$;

GRANT EXECUTE ON FUNCTION public.approve_pending_user(UUID) TO api_executor;
GRANT EXECUTE ON FUNCTION public.reject_pending_user(UUID) TO api_executor;

-- Documentation
COMMENT ON FUNCTION public.approve_pending_user(UUID) IS 'Approves a pending user signup. Uses email-based checks: only ys304123@gmail.com can approve teacher signups. SECURITY DEFINER.';
COMMENT ON FUNCTION public.reject_pending_user(UUID) IS 'Rejects a pending user signup. Uses email-based checks: only ys304123@gmail.com can reject teacher signups. SECURITY DEFINER.';
