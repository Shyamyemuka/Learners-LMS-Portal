-- Harden the INSERT policy for notifications to restrict creation to privileged roles only
-- This prevents any authenticated user from creating notifications for arbitrary user_ids

-- Drop the permissive INSERT policy
DROP POLICY IF EXISTS "System can create notifications for any user" ON public.notifications;

-- Create a restricted INSERT policy for privileged roles
CREATE POLICY "Privileged roles can create notifications" ON public.notifications
    FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'master_admin') OR has_role(auth.uid(), 'teacher'));