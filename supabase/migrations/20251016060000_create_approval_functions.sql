-- Create approval functions for handling user approval and rejection operations
-- These functions use SECURITY DEFINER to bypass RLS policies and ensure proper permissions

-- Function to approve a pending user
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

    -- Get caller's role
    SELECT role INTO v_caller_role FROM public.profiles WHERE id = v_caller_id;
    IF v_caller_role IS NULL THEN
        RETURN json_build_object('success', false, 'message', 'Unauthorized: User profile not found');
    END IF;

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
        IF v_requested_role != 'student' AND v_caller_role != 'master_admin' THEN
            RETURN json_build_object('success', false, 'message', 'Insufficient permissions: Only master_admin can approve non-student roles');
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

-- Function to reject a pending user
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

    -- Get caller's role
    SELECT role INTO v_caller_role FROM public.profiles WHERE id = v_caller_id;
    IF v_caller_role IS NULL THEN
        RETURN json_build_object('success', false, 'message', 'Unauthorized: User profile not found');
    END IF;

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

        -- Enforce role-based approval restrictions (same as approve for consistency)
        IF v_requested_role != 'student' AND v_caller_role != 'master_admin' THEN
            RETURN json_build_object('success', false, 'message', 'Insufficient permissions: Only master_admin can reject non-student roles');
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

-- Create dedicated role for approval functions
CREATE ROLE api_executor;

-- Grant execute permissions to the dedicated role
GRANT EXECUTE ON FUNCTION approve_pending_user(UUID) TO api_executor;
GRANT EXECUTE ON FUNCTION reject_pending_user(UUID) TO api_executor;

-- Note: Map allowed users to api_executor role via RLS or explicit grants
-- This should be done separately based on your user management strategy

-- Comments for documentation
COMMENT ON FUNCTION approve_pending_user(UUID, UUID) IS 'Approves a pending user signup, updates their profile, assigns role, logs the action, and removes from pending approvals. Requires SECURITY DEFINER to bypass RLS policies.';
COMMENT ON FUNCTION reject_pending_user(UUID, UUID) IS 'Rejects a pending user signup, logs the action, removes from pending approvals, and deletes the user account. Requires SECURITY DEFINER to bypass RLS policies.';