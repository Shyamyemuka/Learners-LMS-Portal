-- Fix approval functions permissions: drop and recreate functions and grant EXECUTE to authenticated
-- This migration ensures that authenticated users can call the approval RPCs while the functions' internal
-- has_role() checks continue to enforce the proper role-based authorization.

-- Drop existing functions if present to ensure recreate is clean
-- Drop existing functions if present to ensure recreate is clean (schema-qualified)
DROP FUNCTION IF EXISTS public.approve_pending_user(UUID);
DROP FUNCTION IF EXISTS public.reject_pending_user(UUID);

-- Recreate approve_pending_user with SECURITY DEFINER and internal role checks
CREATE OR REPLACE FUNCTION approve_pending_user(p_user_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_caller_id UUID;
    v_caller_role TEXT;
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

    -- Caller identity is available in v_caller_id; role checks will use public.has_role()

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

        -- Enforce role-based approval restrictions
        IF v_requested_role = 'student' THEN
            -- Only teacher/admin/master_admin may approve student signups
            IF NOT (
                public.has_role(v_caller_id, 'teacher') OR
                public.has_role(v_caller_id, 'admin') OR
                public.has_role(v_caller_id, 'master_admin')
            ) THEN
                RETURN json_build_object('success', false, 'message', 'Insufficient permissions: Only teachers, admins, or master_admin can approve student signups');
            END IF;
        ELSE
            -- Non-student roles (e.g., teacher/admin) may only be approved by master_admin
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
            -- Rollback will happen automatically
            v_result := json_build_object('success', false, 'message', format('Error approving user: %s', SQLERRM));
    END;

    RETURN v_result;
END;
$$;

-- Recreate reject_pending_user with SECURITY DEFINER and internal role checks
CREATE OR REPLACE FUNCTION reject_pending_user(p_user_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_caller_id UUID;
    v_caller_role TEXT;
    v_requested_role TEXT;
    v_full_name TEXT;
    v_result JSON;
BEGIN
    -- Get caller identity
    v_caller_id := auth.uid();
    IF v_caller_id IS NULL THEN
        RETURN json_build_object('success', false, 'message', 'Unauthorized: No authenticated user');
    END IF;

    -- Caller identity is available in v_caller_id; role checks will use public.has_role()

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

        -- Enforce role-based approval restrictions (mirror approve logic)
        IF v_requested_role = 'student' THEN
            -- Only teacher/admin/master_admin may reject student signups
            IF NOT (
                public.has_role(v_caller_id, 'teacher') OR
                public.has_role(v_caller_id, 'admin') OR
                public.has_role(v_caller_id, 'master_admin')
            ) THEN
                RETURN json_build_object('success', false, 'message', 'Insufficient permissions: Only teachers, admins, or master_admin can reject student signups');
            END IF;
        ELSE
            -- Non-student roles may only be rejected by master_admin
            IF NOT public.has_role(v_caller_id, 'master_admin') THEN
                RETURN json_build_object('success', false, 'message', 'Insufficient permissions: Only master_admin can reject non-student roles');
            END IF;
        END IF;

        -- Log the rejection action
        INSERT INTO public.approval_logs (approved_by, approved_user_id, action, role)
        VALUES (v_caller_id, p_user_id, 'rejected', v_requested_role);

        -- Remove from pending approvals
        DELETE FROM public.pending_approvals WHERE user_id = p_user_id;

        -- Note: User deletion should be handled via server-side context using Supabase Admin API
        -- with service key, not from SECURITY DEFINER functions

        -- Return success
        v_result := json_build_object('success', true, 'message', format('User %s has been rejected. Account deletion requires server-side processing.', v_full_name));

    EXCEPTION
        WHEN OTHERS THEN
            -- Rollback will happen automatically
            v_result := json_build_object('success', false, 'message', format('Error rejecting user: %s', SQLERRM));
    END;

    RETURN v_result;
END;
$$;

-- Grant execute permissions to authenticated users so frontend RPC calls succeed
-- Grant execute permissions to authenticated users so frontend RPC calls succeed (schema-qualified)
GRANT EXECUTE ON FUNCTION public.approve_pending_user(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_pending_user(UUID) TO authenticated;

-- Ensure api_executor role exists before granting for backward compatibility
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'api_executor') THEN
        CREATE ROLE api_executor;
    END IF;
END$$;

GRANT EXECUTE ON FUNCTION public.approve_pending_user(UUID) TO api_executor;
GRANT EXECUTE ON FUNCTION public.reject_pending_user(UUID) TO api_executor;

-- Documentation comments
COMMENT ON FUNCTION approve_pending_user(UUID) IS 'Approves a pending user signup, updates their profile, assigns role, logs the action, and removes from pending approvals. SECURITY DEFINER. Grants to authenticated users.';
COMMENT ON FUNCTION reject_pending_user(UUID) IS 'Rejects a pending user signup, logs the action, removes from pending approvals, and requires server-side deletion for the account. SECURITY DEFINER. Grants to authenticated users.';
