-- Create core LMS tables for course management, enrollment tracking, and course materials storage

-- Create the Courses Table
CREATE TABLE public.courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER update_courses_updated_at
    BEFORE UPDATE ON public.courses
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- Create the Enrollments Table
CREATE TABLE public.enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    enrolled_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    UNIQUE(course_id, student_id)
);

ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;

-- Create the Course Materials Table
CREATE TABLE public.course_materials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    file_url TEXT NOT NULL,
    file_type TEXT NOT NULL,
    uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

ALTER TABLE public.course_materials ENABLE ROW LEVEL SECURITY;

-- RLS Policies for Courses Table

-- SELECT Policy - "Teachers can view their own courses"
CREATE POLICY "Teachers can view their own courses" ON public.courses
    FOR SELECT USING (teacher_id = auth.uid());

-- SELECT Policy - "Students can view all courses"
CREATE POLICY "Students can view all courses" ON public.courses
    FOR SELECT USING (has_role(auth.uid(), 'student'));

-- SELECT Policy - "Admins can view all courses"
CREATE POLICY "Admins can view all courses" ON public.courses
    FOR SELECT USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'master_admin'));

-- INSERT Policy - "Teachers can create courses"
CREATE POLICY "Teachers can create courses" ON public.courses
    FOR INSERT WITH CHECK (teacher_id = auth.uid() AND has_role(auth.uid(), 'teacher'));

-- UPDATE Policy - "Teachers can update their own courses"
CREATE POLICY "Teachers can update their own courses" ON public.courses
    FOR UPDATE USING (teacher_id = auth.uid());

-- DELETE Policy - "Teachers can delete their own courses"
CREATE POLICY "Teachers can delete their own courses" ON public.courses
    FOR DELETE USING (teacher_id = auth.uid());

-- RLS Policies for Enrollments Table

-- SELECT Policy - "Teachers can view enrollments for their courses"
CREATE POLICY "Teachers can view enrollments for their courses" ON public.enrollments
    FOR SELECT USING (course_id IN (SELECT id FROM public.courses WHERE teacher_id = auth.uid()));

-- SELECT Policy - "Students can view their own enrollments"
CREATE POLICY "Students can view their own enrollments" ON public.enrollments
    FOR SELECT USING (student_id = auth.uid());

-- SELECT Policy - "Admins can view all enrollments"
CREATE POLICY "Admins can view all enrollments" ON public.enrollments
    FOR SELECT USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'master_admin'));

-- INSERT Policy - "Students can enroll in courses"
CREATE POLICY "Students can enroll in courses" ON public.enrollments
    FOR INSERT WITH CHECK (student_id = auth.uid() AND has_role(auth.uid(), 'student'));

-- DELETE Policy - "Students can unenroll from courses"
CREATE POLICY "Students can unenroll from courses" ON public.enrollments
    FOR DELETE USING (student_id = auth.uid());

-- DELETE Policy - "Teachers can remove students from their courses"
CREATE POLICY "Teachers can remove students from their courses" ON public.enrollments
    FOR DELETE USING (course_id IN (SELECT id FROM public.courses WHERE teacher_id = auth.uid()));

-- RLS Policies for Course Materials Table

-- SELECT Policy - "Teachers can view materials for their courses"
CREATE POLICY "Teachers can view materials for their courses" ON public.course_materials
    FOR SELECT USING (course_id IN (SELECT id FROM public.courses WHERE teacher_id = auth.uid()));

-- SELECT Policy - "Enrolled students can view course materials"
CREATE POLICY "Enrolled students can view course materials" ON public.course_materials
    FOR SELECT USING (course_id IN (SELECT course_id FROM public.enrollments WHERE student_id = auth.uid()));

-- SELECT Policy - "Admins can view all materials"
CREATE POLICY "Admins can view all materials" ON public.course_materials
    FOR SELECT USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'master_admin'));

-- INSERT Policy - "Teachers can upload materials to their courses"
CREATE POLICY "Teachers can upload materials to their courses" ON public.course_materials
    FOR INSERT WITH CHECK (course_id IN (SELECT id FROM public.courses WHERE teacher_id = auth.uid()));

-- UPDATE Policy - "Teachers can update materials for their courses"
CREATE POLICY "Teachers can update materials for their courses" ON public.course_materials
    FOR UPDATE USING (course_id IN (SELECT id FROM public.courses WHERE teacher_id = auth.uid()));

-- DELETE Policy - "Teachers can delete materials from their courses"
CREATE POLICY "Teachers can delete materials from their courses" ON public.course_materials
    FOR DELETE USING (course_id IN (SELECT id FROM public.courses WHERE teacher_id = auth.uid()));