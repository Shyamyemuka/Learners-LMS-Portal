-- Add composite indexes for chronological per-parent lists on discussions and replies
-- These indexes optimize queries that list discussions by course ordered by created_at desc
-- and replies by discussion ordered by created_at desc

-- Add composite index for discussions by course and created_at
CREATE INDEX IF NOT EXISTS idx_discussions_course_created_at ON public.discussions(course_id, created_at DESC);

-- Add composite index for discussion_replies by discussion and created_at
CREATE INDEX IF NOT EXISTS idx_discussion_replies_disc_created_at ON public.discussion_replies(discussion_id, created_at DESC);