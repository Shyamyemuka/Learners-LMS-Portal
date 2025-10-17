-- Create assignment management tables for the LMS
-- This migration creates tables for assignments, student submissions, and teacher grading functionality

-- Create assignments table
CREATE TABLE public.assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    due_date TIMESTAMP WITH TIME ZONE,
    max_points INTEGER NOT NULL CHECK (max_points > 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on assignments table
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;

-- Create submissions table
CREATE TABLE public.submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    submission_url TEXT NOT NULL,
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('pending', 'submitted', 'graded')),
    UNIQUE(assignment_id, student_id)
);

-- Enable RLS on submissions table
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;

-- Create grades table
CREATE TABLE public.grades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID NOT NULL UNIQUE REFERENCES public.submissions(id) ON DELETE CASCADE,
    points NUMERIC(5,2) NOT NULL,
    feedback TEXT,
    graded_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    graded_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
);

-- Enable RLS on grades table
ALTER TABLE public.grades ENABLE ROW LEVEL SECURITY;

-- RLS Policies for assignments table

-- SELECT: Teachers can view assignments for their courses
CREATE POLICY "Teachers can view assignments for their courses" ON public.assignments
    FOR SELECT USING (
        course_id IN (
            SELECT id FROM public.courses WHERE teacher_id = auth.uid()
        )
    );

-- SELECT: Students can view assignments for enrolled courses
CREATE POLICY "Students can view assignments for enrolled courses" ON public.assignments
    FOR SELECT USING (
        course_id IN (
            SELECT course_id FROM public.enrollments WHERE student_id = auth.uid()
        )
    );

-- SELECT: Admins can view all assignments
CREATE POLICY "Admins can view all assignments" ON public.assignments
    FOR SELECT USING (
        has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'master_admin')
    );

-- INSERT: Teachers can create assignments for their courses
CREATE POLICY "Teachers can create assignments for their courses" ON public.assignments
    FOR INSERT WITH CHECK (
        course_id IN (
            SELECT id FROM public.courses WHERE teacher_id = auth.uid()
        )
    );

-- UPDATE: Teachers can update assignments for their courses
CREATE POLICY "Teachers can update assignments for their courses" ON public.assignments
    FOR UPDATE USING (
        course_id IN (
            SELECT id FROM public.courses WHERE teacher_id = auth.uid()
        )
    );

-- DELETE: Teachers can delete assignments from their courses
CREATE POLICY "Teachers can delete assignments from their courses" ON public.assignments
    FOR DELETE USING (
        course_id IN (
            SELECT id FROM public.courses WHERE teacher_id = auth.uid()
        )
    );

-- RLS Policies for submissions table

-- SELECT: Teachers can view submissions for their course assignments
CREATE POLICY "Teachers can view submissions for their course assignments" ON public.submissions
    FOR SELECT USING (
        assignment_id IN (
            SELECT id FROM public.assignments WHERE course_id IN (
                SELECT id FROM public.courses WHERE teacher_id = auth.uid()
            )
        )
    );

-- SELECT: Students can view their own submissions
CREATE POLICY "Students can view their own submissions" ON public.submissions
    FOR SELECT USING (student_id = auth.uid());

-- SELECT: Admins can view all submissions
CREATE POLICY "Admins can view all submissions" ON public.submissions
    FOR SELECT USING (
        has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'master_admin')
    );

-- INSERT: Students can submit to assignments in enrolled courses
CREATE POLICY "Students can submit to assignments in enrolled courses" ON public.submissions
    FOR INSERT WITH CHECK (
        student_id = auth.uid() AND
        assignment_id IN (
            SELECT id FROM public.assignments WHERE course_id IN (
                SELECT course_id FROM public.enrollments WHERE student_id = auth.uid()
            )
        )
    );

-- UPDATE: Students can update their own submissions before grading
CREATE POLICY "Students can update their own submissions" ON public.submissions
    FOR UPDATE USING (
        student_id = auth.uid() AND
        id NOT IN (SELECT submission_id FROM public.grades)
    );

-- UPDATE: Teachers can update submission status with restrictions
CREATE POLICY "Teachers can update submission status" ON public.submissions
    FOR UPDATE USING (
        assignment_id IN (
            SELECT id FROM public.assignments WHERE course_id IN (
                SELECT id FROM public.courses WHERE teacher_id = auth.uid()
            )
        )
    )
    WITH CHECK (
        assignment_id IN (
            SELECT id FROM public.assignments WHERE course_id IN (
                SELECT id FROM public.courses WHERE teacher_id = auth.uid()
            )
        )
    );

-- Function to enforce teacher update restrictions on submissions
CREATE OR REPLACE FUNCTION public.enforce_teacher_update_submission_status()
RETURNS TRIGGER AS $$
BEGIN
    -- Check if the actor is a teacher
    IF NOT public.has_role(auth.uid(), 'teacher') THEN
        RETURN NEW;
    END IF;

    -- Ensure only status column can be changed
    IF OLD.assignment_id != NEW.assignment_id OR
       OLD.student_id != NEW.student_id OR
       OLD.submission_url != NEW.submission_url OR
       OLD.submitted_at != NEW.submitted_at THEN
        RAISE EXCEPTION 'Teachers can only update the status column';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to enforce teacher update restrictions
CREATE TRIGGER trigger_enforce_teacher_update_submission_status
    BEFORE UPDATE ON public.submissions
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_teacher_update_submission_status();

-- DELETE: Students can delete their own ungraded submissions
CREATE POLICY "Students can delete their own ungraded submissions" ON public.submissions
    FOR DELETE USING (
        student_id = auth.uid() AND
        id NOT IN (SELECT submission_id FROM public.grades)
    );

-- RLS Policies for grades table

-- SELECT: Teachers can view grades for their course submissions
CREATE POLICY "Teachers can view grades for their course submissions" ON public.grades
    FOR SELECT USING (
        submission_id IN (
            SELECT id FROM public.submissions WHERE assignment_id IN (
                SELECT id FROM public.assignments WHERE course_id IN (
                    SELECT id FROM public.courses WHERE teacher_id = auth.uid()
                )
            )
        )
    );

-- SELECT: Students can view their own grades
CREATE POLICY "Students can view their own grades" ON public.grades
    FOR SELECT USING (
        submission_id IN (
            SELECT id FROM public.submissions WHERE student_id = auth.uid()
        )
    );

-- SELECT: Admins can view all grades
CREATE POLICY "Admins can view all grades" ON public.grades
    FOR SELECT USING (
        has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'master_admin')
    );

-- INSERT: Teachers can create grades for their course submissions
CREATE POLICY "Teachers can create grades for their course submissions" ON public.grades
    FOR INSERT WITH CHECK (
        graded_by = auth.uid() AND
        submission_id IN (
            SELECT id FROM public.submissions WHERE assignment_id IN (
                SELECT id FROM public.assignments WHERE course_id IN (
                    SELECT id FROM public.courses WHERE teacher_id = auth.uid()
                )
            )
        )
    );

-- UPDATE: Teachers can update grades they created
CREATE POLICY "Teachers can update grades they created" ON public.grades
    FOR UPDATE USING (graded_by = auth.uid());

-- DELETE: Teachers can delete grades they created
CREATE POLICY "Teachers can delete grades they created" ON public.grades
    FOR DELETE USING (graded_by = auth.uid());

-- Function to update submission status when a grade is inserted
CREATE OR REPLACE FUNCTION update_submission_status_on_grade()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE public.submissions
    SET status = 'graded'
    WHERE id = NEW.submission_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update submission status to 'graded' when a grade is inserted
CREATE TRIGGER trigger_update_submission_status_on_grade
    AFTER INSERT ON public.grades
    FOR EACH ROW
    EXECUTE FUNCTION update_submission_status_on_grade();

-- Function to prevent grade points exceeding assignment max_points
CREATE OR REPLACE FUNCTION public.enforce_grade_points_limit()
RETURNS TRIGGER AS $$
DECLARE
    max_points_val INTEGER;
BEGIN
    -- Get the max_points from the related assignment
    SELECT a.max_points INTO max_points_val
    FROM public.assignments a
    JOIN public.submissions s ON s.assignment_id = a.id
    WHERE s.id = NEW.submission_id;

    -- Check if points exceed max_points
    IF NEW.points > max_points_val THEN
        RAISE EXCEPTION 'Grade points (%) cannot exceed assignment max_points (%)', NEW.points, max_points_val;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to enforce grade points limit
CREATE TRIGGER trigger_enforce_grade_points_limit
    BEFORE INSERT OR UPDATE ON public.grades
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_grade_points_limit();

-- Add indexes on foreign keys for better query performance
CREATE INDEX idx_assignments_course_id ON public.assignments(course_id);
CREATE INDEX idx_submissions_assignment_id ON public.submissions(assignment_id);
CREATE INDEX idx_submissions_student_id ON public.submissions(student_id);
CREATE INDEX idx_grades_submission_id ON public.grades(submission_id);
CREATE INDEX idx_grades_graded_by ON public.grades(graded_by);