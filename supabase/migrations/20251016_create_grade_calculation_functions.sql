-- Create grade calculation functions for the LMS
-- This migration adds PostgreSQL functions to compute student-level and course-level grade statistics

-- Function to calculate course-wide grade statistics
-- Returns student-level aggregates for a specific course
CREATE OR REPLACE FUNCTION public.calculate_course_grades(p_course_id UUID)
RETURNS TABLE(
  student_id UUID,
  student_name TEXT,
  student_email TEXT,
  total_points_earned NUMERIC,
  total_points_possible INTEGER,
  average_percentage NUMERIC,
  graded_count INTEGER,
  pending_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_teacher_id UUID;
BEGIN
  -- Verify caller is the course teacher or admin
  SELECT teacher_id INTO v_teacher_id
  FROM public.courses
  WHERE id = p_course_id;

  IF v_teacher_id IS NULL THEN
    RAISE EXCEPTION 'Course not found';
  END IF;

  IF auth.uid() != v_teacher_id AND NOT public.has_role(auth.uid(), 'admin') AND NOT public.has_role(auth.uid(), 'master_admin') THEN
    RAISE EXCEPTION 'Unauthorized: Only course teachers or admins can view grade statistics';
  END IF;

  -- Return aggregated grade data for all enrolled students
  RETURN QUERY
  SELECT
    e.student_id,
    p.full_name AS student_name,
    p.email AS student_email,
    COALESCE(SUM(g.points), 0) AS total_points_earned,
    COALESCE(SUM(a.max_points) FILTER (WHERE g.points IS NOT NULL), 0) AS total_points_possible,
    CASE
      WHEN COALESCE(SUM(a.max_points) FILTER (WHERE g.points IS NOT NULL), 0) > 0
      THEN (COALESCE(SUM(g.points), 0) / COALESCE(SUM(a.max_points) FILTER (WHERE g.points IS NOT NULL), 0)::NUMERIC) * 100
      ELSE 0
    END AS average_percentage,
    COUNT(DISTINCT g.id)::INTEGER AS graded_count,
    (COUNT(DISTINCT a.id) - COUNT(DISTINCT g.id))::INTEGER AS pending_count
  FROM public.enrollments e
  JOIN public.profiles p ON p.id = e.student_id
  LEFT JOIN public.assignments a ON a.course_id = e.course_id
  LEFT JOIN public.submissions s ON s.assignment_id = a.id AND s.student_id = e.student_id
  LEFT JOIN public.grades g ON g.submission_id = s.id
  WHERE e.course_id = p_course_id
  GROUP BY e.student_id, p.full_name, p.email
  ORDER BY p.full_name;
END;
$$;

-- Function to calculate overall GPA for a student across all courses
-- Returns overall GPA statistics
CREATE OR REPLACE FUNCTION public.calculate_student_gpa(p_student_id UUID)
RETURNS TABLE(
  overall_gpa NUMERIC,
  total_courses INTEGER,
  total_graded INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
BEGIN
  -- Verify caller is the student themselves or a teacher/admin
  IF v_user_id != p_student_id AND NOT public.has_role(v_user_id, 'admin') AND NOT public.has_role(v_user_id, 'master_admin') THEN
    -- Check if caller is a teacher of any of the student's courses
    IF NOT EXISTS (
      SELECT 1 FROM public.enrollments e
      JOIN public.courses c ON c.id = e.course_id
      WHERE e.student_id = p_student_id AND c.teacher_id = v_user_id
    ) THEN
      RAISE EXCEPTION 'Unauthorized: Can only view your own GPA or students in your courses';
    END IF;
  END IF;

  -- Return overall GPA calculation
  RETURN QUERY
  SELECT
    CASE
      WHEN COALESCE(SUM(a.max_points) FILTER (WHERE g.points IS NOT NULL), 0) > 0
      THEN (COALESCE(SUM(g.points), 0) / COALESCE(SUM(a.max_points) FILTER (WHERE g.points IS NOT NULL), 0)::NUMERIC) * 100
      ELSE 0
    END AS overall_gpa,
    COUNT(DISTINCT e.course_id)::INTEGER AS total_courses,
    COUNT(g.id)::INTEGER AS total_graded
  FROM public.enrollments e
  LEFT JOIN public.assignments a ON a.course_id = e.course_id
  LEFT JOIN public.submissions s ON s.assignment_id = a.id AND s.student_id = e.student_id
  LEFT JOIN public.grades g ON g.submission_id = s.id
  WHERE e.student_id = p_student_id;
END;
$$;