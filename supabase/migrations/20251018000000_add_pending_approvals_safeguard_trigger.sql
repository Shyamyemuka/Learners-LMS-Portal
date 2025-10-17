-- Create a function to clean up pending_approvals for master_admin using user_roles
CREATE OR REPLACE FUNCTION public.cleanup_master_admin_approval()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- If the user has master_admin role in user_roles, delete the pending_approvals entry
    IF public.has_role(NEW.user_id, 'master_admin') THEN
        DELETE FROM public.pending_approvals WHERE user_id = NEW.user_id;
    END IF;

    RETURN NEW;
END;
$$;

-- Create a trigger that runs after a row is inserted into pending_approvals
CREATE TRIGGER on_pending_approval_insert_cleanup_master_admin
  AFTER INSERT ON public.pending_approvals
  FOR EACH ROW EXECUTE FUNCTION public.cleanup_master_admin_approval();