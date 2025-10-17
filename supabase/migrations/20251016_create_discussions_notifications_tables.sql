-- Create discussion forum tables and notifications system for the LMS
-- to enable course-based discussions and user notifications

-- Create the discussions table
CREATE TABLE public.discussions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable row level security on the discussions table
ALTER TABLE public.discussions ENABLE ROW LEVEL SECURITY;

-- Create trigger for updating updated_at column
CREATE TRIGGER update_discussions_updated_at
    BEFORE UPDATE ON public.discussions
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- Create the discussion_replies table
CREATE TABLE public.discussion_replies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    discussion_id UUID NOT NULL REFERENCES public.discussions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable row level security on the discussion_replies table
ALTER TABLE public.discussion_replies ENABLE ROW LEVEL SECURITY;

-- Create the notifications table
CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable row level security on the notifications table
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies for discussions table

-- SELECT Policy - "Teachers can view discussions for their courses"
CREATE POLICY "Teachers can view discussions for their courses" ON public.discussions
    FOR SELECT USING (
        course_id IN (SELECT id FROM public.courses WHERE teacher_id = auth.uid())
    );

-- SELECT Policy - "Students can view discussions for enrolled courses"
CREATE POLICY "Students can view discussions for enrolled courses" ON public.discussions
    FOR SELECT USING (
        course_id IN (SELECT course_id FROM public.enrollments WHERE student_id = auth.uid())
    );

-- SELECT Policy - "Admins can view all discussions"
CREATE POLICY "Admins can view all discussions" ON public.discussions
    FOR SELECT USING (
        has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'master_admin')
    );

-- INSERT Policy - "Teachers can create discussions in their courses"
CREATE POLICY "Teachers can create discussions in their courses" ON public.discussions
    FOR INSERT WITH CHECK (
        user_id = auth.uid() AND
        course_id IN (SELECT id FROM public.courses WHERE teacher_id = auth.uid())
    );

-- INSERT Policy - "Students can create discussions in enrolled courses"
CREATE POLICY "Students can create discussions in enrolled courses" ON public.discussions
    FOR INSERT WITH CHECK (
        user_id = auth.uid() AND
        course_id IN (SELECT course_id FROM public.enrollments WHERE student_id = auth.uid())
    );

-- UPDATE Policy - "Users can update their own discussions"
CREATE POLICY "Users can update their own discussions" ON public.discussions
    FOR UPDATE USING (user_id = auth.uid());

-- DELETE Policy - "Users can delete their own discussions"
CREATE POLICY "Users can delete their own discussions" ON public.discussions
    FOR DELETE USING (user_id = auth.uid());

-- DELETE Policy - "Teachers can delete discussions in their courses"
CREATE POLICY "Teachers can delete discussions in their courses" ON public.discussions
    FOR DELETE USING (
        course_id IN (SELECT id FROM public.courses WHERE teacher_id = auth.uid())
    );

-- RLS Policies for discussion_replies table

-- SELECT Policy - "Teachers can view replies for their course discussions"
CREATE POLICY "Teachers can view replies for their course discussions" ON public.discussion_replies
    FOR SELECT USING (
        discussion_id IN (SELECT id FROM public.discussions WHERE course_id IN (SELECT id FROM public.courses WHERE teacher_id = auth.uid()))
    );

-- SELECT Policy - "Students can view replies for enrolled course discussions"
CREATE POLICY "Students can view replies for enrolled course discussions" ON public.discussion_replies
    FOR SELECT USING (
        discussion_id IN (SELECT id FROM public.discussions WHERE course_id IN (SELECT course_id FROM public.enrollments WHERE student_id = auth.uid()))
    );

-- SELECT Policy - "Admins can view all replies"
CREATE POLICY "Admins can view all replies" ON public.discussion_replies
    FOR SELECT USING (
        has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'master_admin')
    );

-- INSERT Policy - "Teachers can reply to discussions in their courses"
CREATE POLICY "Teachers can reply to discussions in their courses" ON public.discussion_replies
    FOR INSERT WITH CHECK (
        user_id = auth.uid() AND
        discussion_id IN (SELECT id FROM public.discussions WHERE course_id IN (SELECT id FROM public.courses WHERE teacher_id = auth.uid()))
    );

-- INSERT Policy - "Students can reply to discussions in enrolled courses"
CREATE POLICY "Students can reply to discussions in enrolled courses" ON public.discussion_replies
    FOR INSERT WITH CHECK (
        user_id = auth.uid() AND
        discussion_id IN (SELECT id FROM public.discussions WHERE course_id IN (SELECT course_id FROM public.enrollments WHERE student_id = auth.uid()))
    );

-- UPDATE Policy - "Users can update their own replies"
CREATE POLICY "Users can update their own replies" ON public.discussion_replies
    FOR UPDATE USING (user_id = auth.uid());

-- DELETE Policy - "Users can delete their own replies"
CREATE POLICY "Users can delete their own replies" ON public.discussion_replies
    FOR DELETE USING (user_id = auth.uid());

-- DELETE Policy - "Teachers can delete replies in their course discussions"
CREATE POLICY "Teachers can delete replies in their course discussions" ON public.discussion_replies
    FOR DELETE USING (
        discussion_id IN (SELECT id FROM public.discussions WHERE course_id IN (SELECT id FROM public.courses WHERE teacher_id = auth.uid()))
    );

-- RLS Policies for notifications table

-- SELECT Policy - "Users can view their own notifications"
CREATE POLICY "Users can view their own notifications" ON public.notifications
    FOR SELECT USING (user_id = auth.uid());

-- SELECT Policy - "Admins can view all notifications"
CREATE POLICY "Admins can view all notifications" ON public.notifications
    FOR SELECT USING (
        has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'master_admin')
    );

-- INSERT Policy - "System can create notifications for any user"
CREATE POLICY "System can create notifications for any user" ON public.notifications
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- UPDATE Policy - "Users can update their own notifications"
CREATE POLICY "Users can update their own notifications" ON public.notifications
    FOR UPDATE USING (user_id = auth.uid());

-- DELETE Policy - "Users can delete their own notifications"
CREATE POLICY "Users can delete their own notifications" ON public.notifications
    FOR DELETE USING (user_id = auth.uid());

-- Add database indexes for performance
CREATE INDEX idx_discussions_course_id ON public.discussions(course_id);
CREATE INDEX idx_discussions_user_id ON public.discussions(user_id);
CREATE INDEX idx_discussion_replies_discussion_id ON public.discussion_replies(discussion_id);
CREATE INDEX idx_discussion_replies_user_id ON public.discussion_replies(user_id);
CREATE INDEX idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX idx_notifications_is_read ON public.notifications(user_id, is_read);
CREATE INDEX idx_notifications_created_at ON public.notifications(user_id, created_at DESC);