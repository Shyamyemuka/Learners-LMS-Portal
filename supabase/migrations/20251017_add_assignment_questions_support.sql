-- Migration to add support for quiz-style assignments with structured questions

-- Add assignment_type and questions columns to the assignments table
ALTER TABLE public.assignments
ADD COLUMN assignment_type TEXT NOT NULL DEFAULT 'traditional' CHECK (assignment_type IN ('traditional', 'quiz')),
ADD COLUMN questions JSONB DEFAULT NULL;

-- Add a comment explaining the JSON structure for the questions field
COMMENT ON COLUMN public.assignments.questions IS 
'Questions JSON structure:
{
  "questions": [
    {
      "id": "q1",
      "type": "multiple_choice",
      "question": "Question text",
      "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
      "correctAnswer": 1,
      "points": 10
    },
    {
      "id": "q2",
      "type": "descriptive",
      "question": "Essay question text",
      "rubric": "Grading criteria...",
      "points": 20
    }
  ]
}';

-- Add answers column to the submissions table and adjust constraints
ALTER TABLE public.submissions
ADD COLUMN answers JSONB DEFAULT NULL;

-- Modify the submission_url to allow NULLs for quiz submissions
ALTER TABLE public.submissions
ALTER COLUMN submission_url DROP NOT NULL;

-- Add a check constraint to ensure either submission_url or answers is provided
ALTER TABLE public.submissions
ADD CONSTRAINT submission_content_check CHECK (submission_url IS NOT NULL OR answers IS NOT NULL);

-- Add a comment explaining the JSON structure for the answers field
COMMENT ON COLUMN public.submissions.answers IS 
'Answers JSON structure:
{
  "answers": [
    {
      "questionId": "q1",
      "answer": 1
    },
    {
      "questionId": "q2",
      "answer": "Student''s essay response..."
    }
  ]
}';

-- Add indexes for the new JSONB columns
CREATE INDEX idx_assignments_questions ON public.assignments USING GIN (questions);
CREATE INDEX idx_submissions_answers ON public.submissions USING GIN (answers);

-- Update RLS policy for student submissions to allow inserting with answers
DROP POLICY "Students can submit to assignments in enrolled courses" ON public.submissions;
CREATE POLICY "Students can submit to assignments in enrolled courses" ON public.submissions
    FOR INSERT WITH CHECK (
        student_id = auth.uid() AND
        assignment_id IN (
            SELECT id FROM public.assignments WHERE course_id IN (
                SELECT course_id FROM public.enrollments WHERE student_id = auth.uid()
            )
        )
    );