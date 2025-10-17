-- Add indexes on FK and filter columns to support RLS subqueries and joins

-- Index on public.courses(teacher_id)
CREATE INDEX idx_courses_teacher_id ON public.courses(teacher_id);

-- Index on public.enrollments(course_id)
CREATE INDEX idx_enrollments_course_id ON public.enrollments(course_id);

-- Index on public.enrollments(student_id)
CREATE INDEX idx_enrollments_student_id ON public.enrollments(student_id);

-- Index on public.course_materials(course_id)
CREATE INDEX idx_course_materials_course_id ON public.course_materials(course_id);