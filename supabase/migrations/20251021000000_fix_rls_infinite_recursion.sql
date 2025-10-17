-- Migration: Fix RLS infinite recursion by using SECURITY DEFINER helper functions
-- Timestamp: 2025-10-21 00:00:00

-- 1) Create helper: is_course_teacher(course_id UUID)
-- This function is STABLE and SECURITY DEFINER so it can safely query the
-- courses table without invoking row level security policies and thereby
-- avoid recursive policy evaluation.
CREATE OR REPLACE FUNCTION public.is_course_teacher(p_course_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.courses c
    WHERE c.id = p_course_id
      AND c.teacher_id = auth.uid()
  );
$$;

COMMENT ON FUNCTION public.is_course_teacher(uuid) IS
  'Returns true when the current authenticated user (auth.uid()) is the teacher for the provided course id.\n'
 || 'Implemented as SECURITY DEFINER to bypass RLS checks on courses and avoid infinite recursion in policies.';

-- 2) Create helper: is_assignment_teacher(assignment_id UUID)
-- Uses SECURITY DEFINER and joins assignments -> courses to determine ownership.
CREATE OR REPLACE FUNCTION public.is_assignment_teacher(p_assignment_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS(
    SELECT 1
    FROM public.assignments a
    JOIN public.courses c ON a.course_id = c.id
    WHERE a.id = p_assignment_id
      AND c.teacher_id = auth.uid()
  );
$$;

COMMENT ON FUNCTION public.is_assignment_teacher(uuid) IS
  'Returns true when the current authenticated user (auth.uid()) is the teacher for the course that owns the given assignment.\n'
 || 'Implemented as SECURITY DEFINER to bypass RLS checks and avoid recursion.';

-- 3) Create helper: is_discussion_teacher(discussion_id UUID)
CREATE OR REPLACE FUNCTION public.is_discussion_teacher(p_discussion_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS(
    SELECT 1
    FROM public.discussions d
    JOIN public.courses c ON d.course_id = c.id
    WHERE d.id = p_discussion_id
      AND c.teacher_id = auth.uid()
  );
$$;

COMMENT ON FUNCTION public.is_discussion_teacher(uuid) IS
  'Returns true when the current authenticated user (auth.uid()) is the teacher for the course that owns the given discussion.\n'
 || 'Implemented as SECURITY DEFINER to bypass RLS checks and avoid recursion.';

-- 4) Replace policies that previously used subqueries against public.courses
--    to instead call the helper functions which bypass RLS.

-- Enrollments policies
DROP POLICY IF EXISTS "Teachers can view enrollments for their courses" ON public.enrollments;
CREATE POLICY "Teachers can view enrollments for their courses" ON public.enrollments
  FOR SELECT USING (public.is_course_teacher(course_id));

DROP POLICY IF EXISTS "Teachers can remove students from their courses" ON public.enrollments;
CREATE POLICY "Teachers can remove students from their courses" ON public.enrollments
  FOR DELETE USING (public.is_course_teacher(course_id));

-- Course materials policies
DROP POLICY IF EXISTS "Teachers can view materials for their courses" ON public.course_materials;
CREATE POLICY "Teachers can view materials for their courses" ON public.course_materials
  FOR SELECT USING (public.is_course_teacher(course_id));

DROP POLICY IF EXISTS "Teachers can upload materials to their courses" ON public.course_materials;
CREATE POLICY "Teachers can upload materials to their courses" ON public.course_materials
  FOR INSERT WITH CHECK (public.is_course_teacher(course_id));

DROP POLICY IF EXISTS "Teachers can update materials for their courses" ON public.course_materials;
CREATE POLICY "Teachers can update materials for their courses" ON public.course_materials
  FOR UPDATE USING (public.is_course_teacher(course_id))
  WITH CHECK (public.is_course_teacher(course_id));

DROP POLICY IF EXISTS "Teachers can delete materials from their courses" ON public.course_materials;
CREATE POLICY "Teachers can delete materials from their courses" ON public.course_materials
  FOR DELETE USING (public.is_course_teacher(course_id));

-- Assignments policies
DROP POLICY IF EXISTS "Teachers can view assignments for their courses" ON public.assignments;
CREATE POLICY "Teachers can view assignments for their courses" ON public.assignments
  FOR SELECT USING (public.is_course_teacher(course_id));

DROP POLICY IF EXISTS "Teachers can create assignments for their courses" ON public.assignments;
CREATE POLICY "Teachers can create assignments for their courses" ON public.assignments
  FOR INSERT WITH CHECK (public.is_course_teacher(course_id));

DROP POLICY IF EXISTS "Teachers can update assignments for their courses" ON public.assignments;
CREATE POLICY "Teachers can update assignments for their courses" ON public.assignments
  FOR UPDATE USING (public.is_course_teacher(course_id));

DROP POLICY IF EXISTS "Teachers can delete assignments from their courses" ON public.assignments;
CREATE POLICY "Teachers can delete assignments from their courses" ON public.assignments
  FOR DELETE USING (public.is_course_teacher(course_id));

-- Submissions policies (use is_course_teacher via assignments)
DROP POLICY IF EXISTS "Teachers can view submissions for their course assignments" ON public.submissions;
CREATE POLICY "Teachers can view submissions for their course assignments" ON public.submissions
  FOR SELECT USING (
    public.is_assignment_teacher(assignment_id)
  );

DROP POLICY IF EXISTS "Teachers can update submission status" ON public.submissions;
CREATE POLICY "Teachers can update submission status" ON public.submissions
  FOR UPDATE USING (
    public.is_assignment_teacher(assignment_id)
  ) WITH CHECK (
    public.is_assignment_teacher(assignment_id)
  );

-- Grades policies (use is_assignment_teacher to check assignment -> course)
DROP POLICY IF EXISTS "Teachers can view grades for their course submissions" ON public.grades;
CREATE POLICY "Teachers can view grades for their course submissions" ON public.grades
  FOR SELECT USING (
    submission_id IN (
      SELECT id FROM public.submissions WHERE public.is_assignment_teacher(assignment_id)
    )
  );

DROP POLICY IF EXISTS "Teachers can create grades for their course submissions" ON public.grades;
CREATE POLICY "Teachers can create grades for their course submissions" ON public.grades
  FOR INSERT WITH CHECK (
    graded_by = auth.uid()
    AND submission_id IN (
      SELECT id FROM public.submissions WHERE public.is_assignment_teacher(assignment_id)
    )
  );

-- Discussions policies
DROP POLICY IF EXISTS "Teachers can view discussions for their courses" ON public.discussions;
CREATE POLICY "Teachers can view discussions for their courses" ON public.discussions
  FOR SELECT USING (public.is_course_teacher(course_id));

DROP POLICY IF EXISTS "Teachers can create discussions in their courses" ON public.discussions;
CREATE POLICY "Teachers can create discussions in their courses" ON public.discussions
  FOR INSERT WITH CHECK (user_id = auth.uid() AND public.is_course_teacher(course_id));

DROP POLICY IF EXISTS "Teachers can delete discussions in their courses" ON public.discussions;
CREATE POLICY "Teachers can delete discussions in their courses" ON public.discussions
  FOR DELETE USING (public.is_course_teacher(course_id));

-- Discussion replies policies
DROP POLICY IF EXISTS "Teachers can view replies for their course discussions" ON public.discussion_replies;
CREATE POLICY "Teachers can view replies for their course discussions" ON public.discussion_replies
  FOR SELECT USING (public.is_discussion_teacher(discussion_id));

DROP POLICY IF EXISTS "Teachers can reply to discussions in their courses" ON public.discussion_replies;
CREATE POLICY "Teachers can reply to discussions in their courses" ON public.discussion_replies
  FOR INSERT WITH CHECK (user_id = auth.uid() AND public.is_discussion_teacher(discussion_id));

DROP POLICY IF EXISTS "Teachers can delete replies in their course discussions" ON public.discussion_replies;
CREATE POLICY "Teachers can delete replies in their course discussions" ON public.discussion_replies
  FOR DELETE USING (public.is_discussion_teacher(discussion_id));

-- End migration
