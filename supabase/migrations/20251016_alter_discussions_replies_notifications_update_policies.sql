-- Add WITH CHECK clauses to UPDATE policies for discussions, discussion_replies, and notifications
-- to prevent ownership transfer or scope escalation during updates

-- Drop and recreate UPDATE policy for discussions
DROP POLICY IF EXISTS "Users can update their own discussions" ON public.discussions;
CREATE POLICY "Users can update their own discussions" ON public.discussions
    FOR UPDATE USING (user_id = auth.uid() OR public.is_course_teacher(course_id))
    WITH CHECK (user_id = auth.uid() OR public.is_course_teacher(course_id) OR course_id IN (SELECT course_id FROM public.enrollments WHERE student_id = auth.uid()));

-- Drop and recreate UPDATE policy for discussion_replies
DROP POLICY IF EXISTS "Users can update their own replies" ON public.discussion_replies;
CREATE POLICY "Users can update their own replies" ON public.discussion_replies
    FOR UPDATE USING (user_id = auth.uid() OR public.is_discussion_teacher(discussion_id))
    WITH CHECK (user_id = auth.uid() OR public.is_discussion_teacher(discussion_id) OR discussion_id IN (SELECT id FROM public.discussions WHERE course_id IN (SELECT course_id FROM public.enrollments WHERE student_id = auth.uid())));

-- Drop and recreate UPDATE policy for notifications
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
CREATE POLICY "Users can update their own notifications" ON public.notifications
    FOR UPDATE USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());