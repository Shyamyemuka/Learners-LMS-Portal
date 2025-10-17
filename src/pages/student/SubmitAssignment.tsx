import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  GraduationCap,
  ArrowLeft,
  FileText,
  Upload,
  CheckCircle,
  AlertCircle,
  Calendar,
  LogOut,
  User,
  BookOpen,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Database,
  Question,
  AssignmentQuestions,
  Answer,
  SubmissionAnswers,
  MultipleChoiceQuestion,
} from "@/integrations/supabase/types";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useProfile } from "@/hooks/useProfile";
import { getInitials } from "@/lib/string";

type AssignmentWithCourse =
  Database["public"]["Tables"]["assignments"]["Row"] & {
    course_title: string;
    course_id: string;
    teacher_name: string;
  };

type ExistingSubmission = {
  id: string;
  submission_url: string | null;
  submitted_at: string | null;
  status: string;
  grade_points: number | null;
  grade_feedback: string | null;
  answers: Json | null;
};

const SubmitAssignment = () => {
  const { id: assignmentId } = useParams<{ id: string }>();
  const [assignment, setAssignment] = useState<AssignmentWithCourse | null>(
    null
  );
  const [assignmentType, setAssignmentType] = useState<"traditional" | "quiz">(
    "traditional"
  );
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [existingSubmission, setExistingSubmission] =
    useState<ExistingSubmission | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { profile, isLoading: isLoadingProfile } = useProfile();

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      toast({
        title: "Logged out",
        description: "You have been successfully logged out",
      });
      navigate("/");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
      setIsLoggingOut(false);
    }
  };

  const fetchAssignmentDetails = async () => {
    if (!assignmentId) {
      toast({
        title: "Error",
        description: "Assignment ID is required",
        variant: "destructive",
      });
      navigate("/student/assignments");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) {
        toast({
          title: "Error",
          description: "You must be logged in to submit assignments",
          variant: "destructive",
        });
        setError("Authentication required");
        navigate("/auth/login");
        return;
      }

      const { data: assignmentData, error: assignmentError } = await supabase
        .from("assignments")
        .select("*")
        .eq("id", assignmentId)
        .single();

      if (assignmentError) {
        toast({
          title: "Error",
          description: assignmentError.message,
          variant: "destructive",
        });
        setError(assignmentError.message);
        navigate("/student/assignments");
        return;
      }

      const { data: courseData, error: courseError } = await supabase
        .from("courses")
        .select("id, title, teacher_id")
        .eq("id", assignmentData.course_id)
        .single();

      if (courseError) {
        toast({
          title: "Error",
          description: courseError.message,
          variant: "destructive",
        });
        setError(courseError.message);
        return;
      }

      const { data: teacherProfile, error: teacherError } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", courseData.teacher_id)
        .single();

      if (teacherError) {
        toast({
          title: "Error",
          description: teacherError.message,
          variant: "destructive",
        });
        setError(teacherError.message);
        return;
      }

      const { data: enrollmentData, error: enrollmentError } = await supabase
        .from("enrollments")
        .select("id")
        .eq("course_id", courseData.id)
        .eq("student_id", user.id)
        .maybeSingle();

      if (enrollmentError) {
        toast({
          title: "Error",
          description: enrollmentError.message,
          variant: "destructive",
        });
        setError(enrollmentError.message);
        return;
      }

      if (!enrollmentData) {
        toast({
          title: "Access Denied",
          description:
            "You must be enrolled in this course to submit assignments",
          variant: "destructive",
        });
        navigate(`/student/courses/${courseData.id}`);
        return;
      }

      const type = assignmentData.assignment_type as "traditional" | "quiz";
      setAssignmentType(type);

      if (type === "quiz" && assignmentData.questions) {
        const parsedQuestions = (
          assignmentData.questions as unknown as AssignmentQuestions
        ).questions;
        setQuestions(parsedQuestions || []);
        // Initialize answers state
        setAnswers(
          parsedQuestions.map((q) => ({
            questionId: q.id,
            answer: q.type === "multiple_choice" ? -1 : "",
          }))
        );
      }

      const assignmentWithCourse: AssignmentWithCourse = {
        ...assignmentData,
        course_title: courseData.title,
        course_id: courseData.id,
        teacher_name: teacherProfile.full_name,
      };

      setAssignment(assignmentWithCourse);

      const { data: submissionData, error: submissionError } = await supabase
        .from("submissions")
        .select("id, submission_url, submitted_at, status, answers")
        .eq("assignment_id", assignmentId)
        .eq("student_id", user.id)
        .maybeSingle();

      if (submissionError && submissionError.code !== "PGRST116") {
        toast({
          title: "Error",
          description: submissionError.message,
          variant: "destructive",
        });
        setError(submissionError.message);
        return;
      }

      if (submissionData) {
        let grade_points: number | null = null;
        let grade_feedback: string | null = null;

        const { data: gradeData, error: gradeError } = await supabase
          .from("grades")
          .select("points, feedback")
          .eq("submission_id", submissionData.id)
          .maybeSingle();

        if (!gradeError && gradeData) {
          grade_points = gradeData.points;
          grade_feedback = gradeData.feedback;
        }

        setExistingSubmission({
          ...submissionData,
          grade_points,
          grade_feedback,
        });

        if (type === "quiz" && submissionData.answers) {
          const parsedAnswers = (
            submissionData.answers as unknown as SubmissionAnswers
          ).answers;
          setAnswers(parsedAnswers);
        }
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const updateAnswer = (questionId: string, answer: string | number) => {
    setAnswers((prev) =>
      prev.map((a) => (a.questionId === questionId ? { ...a, answer } : a))
    );
  };

  const getAnswerForQuestion = (questionId: string) => {
    return answers.find((a) => a.questionId === questionId)?.answer;
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const maxSize = 10 * 1024 * 1024; // 10MB
    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
      "application/zip",
      "application/x-zip-compressed",
    ];

    if (file.size > maxSize) {
      toast({
        title: "File Too Large",
        description: "File size must be less than 10MB",
        variant: "destructive",
      });
      return;
    }

    if (!allowedTypes.includes(file.type)) {
      toast({
        title: "Invalid File Type",
        description: "Please upload PDF, DOC, DOCX, TXT, or ZIP files",
        variant: "destructive",
      });
      return;
    }

    setSelectedFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!assignment) return;

    // Check if assignment is overdue
    if (assignment.due_date && new Date(assignment.due_date) < new Date()) {
      // For now, allow late submissions but show warning
      toast({
        title: "Late Submission",
        description:
          "This assignment is past its due date. Late submissions may not be accepted.",
        variant: "destructive",
      });
      // If late submissions are not allowed, uncomment the following:
      // return;
    }

    if (assignmentType === "traditional") {
      await handleTraditionalSubmit();
    } else {
      await handleQuizSubmit();
    }
  };

  const handleQuizSubmit = async () => {
    if (!assignment) return;

    const isAllAnswered = answers.every((a) => {
      if (typeof a.answer === "string") return a.answer.trim() !== "";
      if (typeof a.answer === "number") return a.answer !== -1;
      return false;
    });

    if (!isAllAnswered) {
      toast({
        title: "Incomplete Quiz",
        description: "Please answer all questions before submitting.",
        variant: "destructive",
      });
      return;
    }

    if (!window.confirm("Are you sure you want to submit your answers?")) {
      return;
    }

    setUploading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      const submissionPayload: Omit<
        Database["public"]["Tables"]["submissions"]["Insert"],
        "id" | "submitted_at"
      > = {
        assignment_id: assignmentId!,
        student_id: user.id,
        answers: { answers } as unknown as SubmissionAnswers,
        submission_url: null,
        status: "submitted",
      };

      const { error } = await supabase
        .from("submissions")
        .upsert(submissionPayload, { onConflict: "assignment_id,student_id" });

      if (error) throw error;

      // Auto-grade MCQs
      const mcqQuestions = questions.filter(
        (q) => q.type === "multiple_choice"
      ) as MultipleChoiceQuestion[];
      const mcqAnswers = answers.filter((a) =>
        mcqQuestions.some((q) => q.id === a.questionId)
      );
      let autoGradedPoints = 0;
      let hasMcq = false;

      mcqAnswers.forEach((ans) => {
        const question = mcqQuestions.find((q) => q.id === ans.questionId);
        if (question && question.correctAnswer === ans.answer) {
          autoGradedPoints += question.points;
        }
        hasMcq = true;
      });

      const hasDescriptive = questions.some((q) => q.type === "descriptive");

      // If only MCQs, the grade can be finalized
      if (hasMcq && !hasDescriptive) {
        const { data: submission } = await supabase
          .from("submissions")
          .select("id")
          .eq("assignment_id", assignmentId!)
          .eq("student_id", user.id)
          .single();
        if (submission) {
          await supabase.from("grades").upsert(
            {
              submission_id: submission.id,
              points: autoGradedPoints,
              feedback: "Automatically graded.",
              graded_by: user.id, // System/user
            },
            { onConflict: "submission_id" }
          );
        }
      }

      toast({
        title: "Quiz Submitted",
        description: "Your answers have been submitted successfully.",
      });
      navigate("/student/assignments");
    } catch (err: any) {
      toast({
        title: "Submission Failed",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleTraditionalSubmit = async () => {
    if (!selectedFile) {
      toast({
        title: "No File Selected",
        description: "Please select a file to upload",
        variant: "destructive",
      });
      return;
    }
    if (!assignment) return;

    setUploading(true);
    setUploadProgress(0);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) {
        toast({
          title: "Error",
          description: "You must be logged in",
          variant: "destructive",
        });
        return;
      }

      const fileName = `${user.id}_${assignmentId}_${Date.now()}_${
        selectedFile.name
      }`;

      const { error: uploadError } = await supabase.storage
        .from("assignment-submissions")
        .upload(fileName, selectedFile, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        toast({
          title: "Upload Failed",
          description: uploadError.message,
          variant: "destructive",
        });
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage
        .from("assignment-submissions")
        .getPublicUrl(fileName);

      // Check if submission exists and update or insert accordingly
      let submissionError;
      if (existingSubmission) {
        // Update existing submission
        const { error } = await supabase
          .from("submissions")
          .update({
            submission_url: publicUrl,
            status: "submitted",
            answers: null,
          })
          .eq("assignment_id", assignmentId)
          .eq("student_id", user.id);
        submissionError = error;

        // Optionally delete previous file
        if (!error && existingSubmission.submission_url) {
          const oldFileName = existingSubmission.submission_url
            .split("/")
            .pop();
          if (oldFileName) {
            await supabase.storage
              .from("assignment-submissions")
              .remove([oldFileName]);
          }
        }
      } else {
        // Insert new submission
        const { error } = await supabase.from("submissions").upsert(
          {
            assignment_id: assignmentId,
            student_id: user.id,
            submission_url: publicUrl,
            status: "submitted",
            answers: null,
          },
          {
            onConflict: "assignment_id,student_id",
          }
        );
        submissionError = error;
      }

      if (submissionError) {
        await supabase.storage
          .from("assignment-submissions")
          .remove([fileName]);

        toast({
          title: "Submission Failed",
          description: submissionError.message,
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Assignment Submitted",
        description: "Your assignment has been submitted successfully",
      });

      navigate("/student/assignments");
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  useEffect(() => {
    fetchAssignmentDetails();
  }, [assignmentId, navigate, toast]);

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="border-b border-border bg-card/50 backdrop-blur-lg sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-7 w-7 text-primary" />
              <span className="text-xl font-bold bg-gradient-gold bg-clip-text text-transparent">
                Learners' LMS
              </span>
            </div>
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/student/dashboard")}>
                Dashboard
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/student/my-courses")}>
                My Courses
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/student/assignments")}>
                Assignments
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/student/courses")}>
                Browse Courses
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/student/assignments")}>
                Assignments
              </Button>
              <Button variant="ghost" size="sm">
                Grades
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                disabled={isLoggingOut}>
                {isLoggingOut ? "Logging out..." : "Logout"}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="h-10 w-10 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center cursor-pointer hover:border-primary/60 transition-colors !ring-offset-0"
                    aria-label="Open profile menu">
                    <span className="text-sm font-semibold text-primary">
                      {isLoadingProfile
                        ? "..."
                        : getInitials(profile?.full_name || "")}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>My Account</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="flex items-center gap-2">
                    <User className="h-4 w-4" />
                    Profile
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="flex items-center gap-2">
                    <LogOut className="h-4 w-4" />
                    {isLoggingOut ? "Logging out..." : "Logout"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </nav>

      <div className="container mx-auto px-4 py-8 space-y-8">
        {/* Loading State */}
        {loading && (
          <div className="space-y-6">
            <Skeleton className="h-8 w-1/2" />
            <Card className="p-6">
              <div className="space-y-4">
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-32 w-full" />
              </div>
            </Card>
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <Card className="p-12 text-center">
            <h2 className="text-2xl font-bold mb-2">
              Error Loading Assignment
            </h2>
            <p className="text-muted-foreground mb-6">{error}</p>
            <Button variant="hero" onClick={fetchAssignmentDetails}>
              Try Again
            </Button>
          </Card>
        )}

        {/* Assignment Information */}
        {!loading && !error && assignment && (
          <>
            {/* Back Button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/student/assignments")}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Assignments
            </Button>

            {/* Assignment Header */}
            <div className="space-y-4">
              <h1 className="text-4xl font-bold">{assignment.title}</h1>
              <div className="flex items-center gap-4 text-muted-foreground">
                <div className="flex items-center gap-1">
                  <BookOpen className="h-4 w-4" />
                  <span>{assignment.course_title}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  <span>
                    Due{" "}
                    {assignment.due_date
                      ? new Date(assignment.due_date).toLocaleDateString()
                      : "No due date"}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <FileText className="h-4 w-4" />
                  <span>{assignment.max_points} points</span>
                </div>
              </div>
              <p className="text-muted-foreground">
                Instructor: {assignment.teacher_name}
              </p>
            </div>

            {/* Assignment Description */}
            <Card className="p-6">
              <h2 className="text-xl font-semibold mb-4">
                Assignment Description
              </h2>
              <p className="text-muted-foreground">
                {assignment.description || "No description provided"}
              </p>
            </Card>

            {/* Existing Submission Notice */}
            {existingSubmission && (
              <Card className="p-6 border-yellow-200 bg-yellow-50">
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-yellow-600" />
                  Previous Submission
                </h2>
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <Badge
                      variant={
                        existingSubmission.grade_points !== null
                          ? "default"
                          : "secondary"
                      }>
                      {existingSubmission.grade_points !== null
                        ? "Graded"
                        : "Submitted"}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      Submitted on{" "}
                      {existingSubmission.submitted_at
                        ? new Date(
                            existingSubmission.submitted_at
                          ).toLocaleDateString()
                        : "Unknown date"}
                    </span>
                  </div>
                  {existingSubmission.grade_points !== null && (
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">
                        Grade: {existingSubmission.grade_points}/
                        {assignment.max_points} points
                      </span>
                      {existingSubmission.grade_feedback && (
                        <span className="text-sm text-muted-foreground">
                          ({existingSubmission.grade_feedback})
                        </span>
                      )}
                    </div>
                  )}
                  {existingSubmission.submission_url && (
                    <Button
                      variant="outline"
                      onClick={() =>
                        window.open(
                          existingSubmission.submission_url!,
                          "_blank"
                        )
                      }>
                      View Previous Submission
                    </Button>
                  )}
                </div>
                <p className="text-sm text-muted-foreground mt-4">
                  {existingSubmission.grade_points === null
                    ? "Submitting again will replace your previous submission."
                    : "This assignment has been graded. Resubmission is not allowed."}
                </p>
              </Card>
            )}

            {/* Conditional Submission UI */}
            {assignmentType === "traditional" ? (
              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4">
                  Submit Assignment
                </h2>
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="file">Upload Your Assignment</Label>
                    <Input
                      id="file"
                      type="file"
                      accept=".pdf,.doc,.docx,.txt,.zip"
                      onChange={handleFileSelect}
                      disabled={
                        uploading || existingSubmission?.grade_points !== null
                      }
                      required
                    />
                    {selectedFile && (
                      <p className="text-sm text-muted-foreground">
                        Selected: {selectedFile.name} (
                        {(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Accepted formats: PDF, DOC, DOCX, TXT, ZIP (Max 10MB)
                    </p>
                  </div>

                  {uploading && (
                    <div className="space-y-2">
                      <Progress value={uploadProgress} className="w-full" />
                      <p className="text-sm text-center text-muted-foreground">
                        Uploading...
                      </p>
                    </div>
                  )}

                  <div className="flex gap-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => navigate("/student/assignments")}
                      disabled={uploading}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="hero"
                      disabled={
                        uploading ||
                        !selectedFile ||
                        existingSubmission?.grade_points !== null
                      }>
                      {uploading
                        ? "Submitting..."
                        : existingSubmission
                        ? "Resubmit"
                        : "Submit Assignment"}
                    </Button>
                  </div>
                </form>
              </Card>
            ) : (
              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4">Quiz Questions</h2>
                <form onSubmit={handleSubmit} className="space-y-8">
                  {questions.map((q, index) => (
                    <Card key={q.id} className="p-4">
                      <div className="flex justify-between items-start">
                        <h3 className="font-semibold mb-2">
                          Question {index + 1}
                        </h3>
                        <Badge variant="outline">{q.points} points</Badge>
                      </div>
                      <p className="mb-4">{q.question}</p>

                      {q.type === "multiple_choice" ? (
                        <RadioGroup
                          value={getAnswerForQuestion(q.id)?.toString()}
                          onValueChange={(val) =>
                            updateAnswer(q.id, parseInt(val))
                          }
                          disabled={existingSubmission?.grade_points !== null}>
                          {q.options.map((opt, optIndex) => (
                            <div
                              key={optIndex}
                              className="flex items-center space-x-2">
                              <RadioGroupItem
                                value={optIndex.toString()}
                                id={`${q.id}-opt-${optIndex}`}
                              />
                              <Label htmlFor={`${q.id}-opt-${optIndex}`}>
                                {opt}
                              </Label>
                            </div>
                          ))}
                        </RadioGroup>
                      ) : (
                        <>
                          <Label>Your Answer</Label>
                          <Textarea
                            value={getAnswerForQuestion(q.id) as string}
                            onChange={(e) => updateAnswer(q.id, e.target.value)}
                            placeholder="Type your answer here..."
                            disabled={existingSubmission?.grade_points !== null}
                          />
                          <p className="text-sm text-muted-foreground mt-2">
                            Rubric: {q.rubric}
                          </p>
                        </>
                      )}
                    </Card>
                  ))}

                  <div className="flex gap-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => navigate("/student/assignments")}
                      disabled={uploading}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="hero"
                      disabled={
                        uploading || existingSubmission?.grade_points !== null
                      }>
                      {uploading ? "Submitting..." : "Submit Quiz"}
                    </Button>
                  </div>
                </form>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default SubmitAssignment;
