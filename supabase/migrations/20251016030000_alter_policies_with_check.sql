-- Alter UPDATE policies to include WITH CHECK clause to prevent ownership reassignment

-- Alter policy for public.courses
ALTER POLICY "Teachers can update their own courses" ON public.courses
    USING (teacher_id = auth.uid())
    WITH CHECK (teacher_id = auth.uid());

-- Alter policy for public.course_materials
ALTER POLICY "Teachers can update materials for their courses" ON public.course_materials
    USING (course_id IN (SELECT id FROM public.courses WHERE teacher_id = auth.uid()))
    WITH CHECK (course_id IN (SELECT id FROM public.courses WHERE teacher_id = auth.uid()));