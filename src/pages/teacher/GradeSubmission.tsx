import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  GraduationCap,
  ArrowLeft,
  FileText,
  Download,
  CheckCircle,
  Calendar,
  User as UserIcon,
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
  SubmissionAnswers,
  Answer,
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

interface SubmissionWithDetails {
  id: string;
  assignment_id: string;
  student_id: string;
  submission_url: string | null;
  submitted_at: string | null;
  status: string;
  student_name: string;
  student_email: string;
  assignment_title: string;
  assignment_max_points: number;
  course_title: string;
  course_id: string;
  assignment_type: "traditional" | "quiz";
  questions: Question[] | null;
  answers: Answer[] | null;
}

interface ExistingGrade {
  id: string;
  points: number;
  feedback: string | null;
  graded_at: string | null;
}

const GradeSubmission = () => {
  const [formData, setFormData] = useState({
    points: "",
    feedback: "",
  });
  const [descriptiveGrades, setDescriptiveGrades] = useState<
    Record<string, number>
  >({});
  const [autoGradedPoints, setAutoGradedPoints] = useState(0);
  const [submission, setSubmission] = useState<SubmissionWithDetails | null>(
    null
  );
  const [existingGrade, setExistingGrade] = useState<ExistingGrade | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { assignmentId, submissionId } = useParams<{
    assignmentId: string;
    submissionId: string;
  }>();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { profile } = useProfile();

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

  const fetchSubmissionDetails = async () => {
    if (!assignmentId || !submissionId) {
      toast({
        title: "Error",
        description: "Assignment ID and Submission ID are required",
        variant: "destructive",
      });
      navigate("/teacher/assignments");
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
          description: "You must be logged in to grade submissions",
          variant: "destructive",
        });
        navigate("/auth/login");
        return;
      }

      // Fetch submission details
      const { data: submissionData, error: submissionError } = await supabase
        .from("submissions")
        .select("*")
        .eq("id", submissionId)
        .single();

      if (submissionError) {
        toast({
          title: "Error",
          description: submissionError.message,
          variant: "destructive",
        });
        navigate("/teacher/assignments");
        return;
      }

      // Verify submission belongs to the specified assignment
      if (submissionData.assignment_id !== assignmentId) {
        toast({
          title: "Error",
          description: "Submission does not belong to this assignment",
          variant: "destructive",
        });
        navigate("/teacher/assignments");
        return;
      }

      // Fetch assignment details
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
        return;
      }

      // Fetch course details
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

      // Verify ownership
      if (courseData.teacher_id !== user.id) {
        toast({
          title: "Unauthorized",
          description: "You can only grade submissions for your own courses",
          variant: "destructive",
        });
        navigate("/teacher/courses");
        return;
      }

      const assignmentType = assignmentData.assignment_type as
        | "traditional"
        | "quiz";
      let questions: Question[] | null = null;
      let studentAnswers: Answer[] | null = null;

      if (assignmentType === "quiz") {
        if (assignmentData.questions) {
          questions = (
            assignmentData.questions as unknown as AssignmentQuestions
          ).questions;
        }
        if (submissionData.answers) {
          studentAnswers = (
            submissionData.answers as unknown as SubmissionAnswers
          ).answers;
        }

        // Calculate auto-graded points
        let mcqPoints = 0;
        questions?.forEach((q) => {
          if (q.type === "multiple_choice") {
            const answer = studentAnswers?.find((a) => a.questionId === q.id);
            if (answer && answer.answer === q.correctAnswer) {
              mcqPoints += q.points;
            }
          }
        });
        setAutoGradedPoints(mcqPoints);
      }

      // Fetch student profile
      const { data: studentProfile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, email")
        .eq("id", submissionData.student_id)
        .single();

      if (profileError) {
        toast({
          title: "Error",
          description: "Failed to load student profile",
          variant: "destructive",
        });
        setError("Failed to load student profile");
        return;
      }

      const submissionWithDetails: SubmissionWithDetails = {
        id: submissionData.id,
        assignment_id: submissionData.assignment_id,
        student_id: submissionData.student_id,
        submission_url: submissionData.submission_url,
        submitted_at: submissionData.submitted_at,
        status: submissionData.status,
        student_name: studentProfile.full_name,
        student_email: studentProfile.email,
        assignment_title: assignmentData.title,
        assignment_max_points: assignmentData.max_points,
        course_title: courseData.title,
        course_id: courseData.id,
        assignment_type: assignmentType,
        questions: questions,
        answers: studentAnswers,
      };

      setSubmission(submissionWithDetails);

      // Check for existing grade
      const { data: gradeData, error: gradeError } = await supabase
        .from("grades")
        .select("id, points, feedback, graded_at")
        .eq("submission_id", submissionId)
        .maybeSingle();

      if (gradeError) {
        toast({
          title: "Error",
          description: "Failed to check existing grade",
          variant: "destructive",
        });
        setError("Failed to check existing grade");
        return;
      }

      if (gradeData) {
        setExistingGrade(gradeData);
        setFormData({
          points: gradeData.points.toString(),
          feedback: gradeData.feedback || "",
        });

        if (assignmentType === "quiz" && questions) {
          const initialDescGrades: Record<string, number> = {};
          const descriptiveQuestions = questions.filter(
            (q) => q.type === "descriptive"
          );
          const manualPoints = gradeData.points - mcqPoints;
          // This is a simplification. A more robust solution would store point breakdown.
          // For now, we can pre-fill if there's only one descriptive question.
          if (descriptiveQuestions.length === 1) {
            initialDescGrades[descriptiveQuestions[0].id] =
              manualPoints > 0 ? manualPoints : 0;
          }
          setDescriptiveGrades(initialDescGrades);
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

  useEffect(() => {
    fetchSubmissionDetails();
  }, [assignmentId, submissionId, navigate, toast]);

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleDescriptiveGradeChange = (questionId: string, value: string) => {
    const points = parseInt(value, 10);
    if (!isNaN(points)) {
      setDescriptiveGrades((prev) => ({ ...prev, [questionId]: points }));
    } else if (value === "") {
      setDescriptiveGrades((prev) => ({ ...prev, [questionId]: 0 }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      submission?.assignment_type === "traditional" &&
      !formData.points.trim()
    ) {
      toast({
        title: "Validation Error",
        description: "Points are required",
        variant: "destructive",
      });
      return;
    }

    let totalPoints = 0;
    if (submission?.assignment_type === "quiz") {
      const manualPoints = Object.values(descriptiveGrades).reduce(
        (sum, p) => sum + p,
        0
      );
      totalPoints = autoGradedPoints + manualPoints;

      // Validate all descriptive questions are graded
      const descriptiveQuestions =
        submission.questions?.filter((q) => q.type === "descriptive") || [];
      if (
        Object.keys(descriptiveGrades).length !== descriptiveQuestions.length
      ) {
        toast({
          title: "Validation Error",
          description: "Please grade all descriptive questions.",
          variant: "destructive",
        });
        return;
      }
    } else {
      totalPoints = parseFloat(formData.points);
    }
    const points = totalPoints;

    if (isNaN(points) || points < 0) {
      toast({
        title: "Validation Error",
        description: "Points must be a valid positive number",
        variant: "destructive",
      });
      return;
    }

    if (submission && points > submission.assignment_max_points) {
      toast({
        title: "Validation Error",
        description: `Points cannot exceed ${submission.assignment_max_points}`,
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) {
        toast({
          title: "Error",
          description: "You must be logged in to grade submissions",
          variant: "destructive",
        });
        navigate("/auth/login");
        return;
      }

      if (existingGrade) {
        // Update existing grade
        const { error: updateError } = await supabase
          .from("grades")
          .update({
            points: totalPoints,
            feedback: formData.feedback.trim() || null,
          })
          .eq("id", existingGrade.id);

        if (updateError) {
          toast({
            title: "Error",
            description: updateError.message,
            variant: "destructive",
          });
          return;
        }

        toast({
          title: "Grade Updated",
          description: "The grade has been updated successfully",
        });

        // Create notification for the student
        try {
          await supabase.from("notifications").insert({
            user_id: submission.student_id,
            type: "grade",
            title: "Grade Updated",
            message: `Your assignment "${submission.assignment_title}" has been graded. You received ${points}/${submission.assignment_max_points} points.`,
          });
        } catch (notificationError) {
          // Silently handle notification errors - don't block grade update
          console.warn("Failed to create notification:", notificationError);
        }
      } else {
        // Insert new grade
        const { error: insertError } = await supabase.from("grades").insert({
          submission_id: submissionId!,
          points: totalPoints,
          feedback: formData.feedback.trim() || null,
          graded_by: user.id,
        });

        if (insertError) {
          toast({
            title: "Error",
            description: insertError.message,
            variant: "destructive",
          });
          return;
        }

        toast({
          title: "Grade Submitted",
          description: "The submission has been graded successfully",
        });

        // Create notification for the student
        try {
          await supabase.from("notifications").insert({
            user_id: submission.student_id,
            type: "grade",
            title: "Assignment Graded",
            message: `Your assignment "${submission.assignment_title}" has been graded. You received ${points}/${submission.assignment_max_points} points.`,
          });
        } catch (notificationError) {
          // Silently handle notification errors - don't block grade submission
          console.warn("Failed to create notification:", notificationError);
        }
      }

      navigate(`/teacher/assignments/${assignmentId}`);
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const totalQuizPoints = useMemo(() => {
    if (submission?.assignment_type !== "quiz") return 0;
    const manualPoints = Object.values(descriptiveGrades).reduce(
      (sum, p) => sum + p,
      0
    );
    return autoGradedPoints + manualPoints;
  }, [submission, descriptiveGrades, autoGradedPoints]);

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
                onClick={() => navigate("/teacher/dashboard")}>
                Dashboard
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/teacher/courses")}>
                My Courses
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/teacher/assignments")}>
                Assignments
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/teacher/students")}>
                Students
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/teacher/analytics")}>
                Analytics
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
                      {getInitials(profile?.full_name || "")}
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
            <Skeleton className="h-12 w-1/3" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-8 w-1/4" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-32 w-full" />
              ))}
            </div>
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <Card className="p-8 text-center">
            <h2 className="text-2xl font-bold mb-2">Error</h2>
            <p className="text-muted-foreground">{error}</p>
          </Card>
        )}

        {/* Main Content */}
        {!loading && !error && submission && (
          <>
            {/* Back Button */}
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                onClick={() =>
                  navigate(`/teacher/assignments/${assignmentId}`)
                }>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Assignment
              </Button>
            </div>

            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>{submission.course_title}</span>
              <span>/</span>
              <span>{submission.assignment_title}</span>
              <span>/</span>
              <span>Grade Submission</span>
            </div>

            {/* Student Information */}
            <Card className="p-6">
              <div className="flex items-center gap-4 mb-4">
                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-lg font-semibold text-primary">
                    {submission.student_name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold">
                    {submission.student_name}
                  </h3>
                  <p className="text-sm text-muted-foreground flex items-center gap-2">
                    <UserIcon className="h-4 w-4" />
                    {submission.student_email}
                  </p>
                  <p className="text-sm text-muted-foreground flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Submitted{" "}
                    {submission.submitted_at
                      ? new Date(submission.submitted_at).toLocaleDateString()
                      : "Unknown"}
                  </p>
                </div>
                {submission.submission_url && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      window.open(submission.submission_url, "_blank")
                    }>
                    <Download className="h-4 w-4 mr-2" />
                    Download Submission
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-muted-foreground" />
                  <span>{submission.assignment_title}</span>
                </div>
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span>Max Points: {submission.assignment_max_points}</span>
                </div>
                {existingGrade && (
                  <Badge variant="default">
                    Previously Graded: {existingGrade.points}/
                    {submission.assignment_max_points} points
                  </Badge>
                )}
              </div>
            </Card>

            {submission.assignment_type === "traditional" ? (
              <Card className="p-6">
                <h2 className="text-xl font-bold mb-6">Grade Submission</h2>
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="points">Points Earned</Label>
                    <Input
                      id="points"
                      type="number"
                      min="0"
                      max={submission.assignment_max_points}
                      step="0.01"
                      placeholder={`e.g., ${submission.assignment_max_points}`}
                      value={formData.points}
                      onChange={(e) => handleChange("points", e.target.value)}
                      required
                      className="bg-input border-border"
                    />
                    <p className="text-sm text-muted-foreground">
                      Out of {submission.assignment_max_points} points
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="feedback">
                      Feedback{" "}
                      <span className="text-muted-foreground">(optional)</span>
                    </Label>
                    <Textarea
                      id="feedback"
                      placeholder="Provide feedback to the student..."
                      value={formData.feedback}
                      onChange={(e) => handleChange("feedback", e.target.value)}
                      className="bg-input border-border min-h-32"
                    />
                  </div>
                  <div className="flex gap-4 pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        navigate(`/teacher/assignments/${assignmentId}`)
                      }
                      disabled={submitting}
                      className="flex-1">
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="hero"
                      disabled={submitting}
                      className="flex-1">
                      {submitting
                        ? existingGrade
                          ? "Updating..."
                          : "Submitting..."
                        : existingGrade
                        ? "Update Grade"
                        : "Submit Grade"}
                    </Button>
                  </div>
                </form>
              </Card>
            ) : (
              <div className="space-y-6">
                {/* Auto-graded section */}
                <Card>
                  <CardHeader>
                    <CardTitle>Auto-Graded Questions (MCQ)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {submission.questions
                        ?.filter((q) => q.type === "multiple_choice")
                        .map((q, index) => {
                          const mcq = q as MultipleChoiceQuestion;
                          const studentAnswer = submission.answers?.find(
                            (a) => a.questionId === q.id
                          );
                          const isCorrect =
                            studentAnswer?.answer === mcq.correctAnswer;
                          return (
                            <div key={q.id} className="p-4 border rounded-md">
                              <p className="font-semibold">
                                {index + 1}. {q.question}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                Student's answer:{" "}
                                {mcq.options[studentAnswer?.answer as number] ||
                                  "Not answered"}
                              </p>
                              <p
                                className={`text-sm font-medium ${
                                  isCorrect ? "text-green-600" : "text-red-600"
                                }`}>
                                Correct answer: {mcq.options[mcq.correctAnswer]}
                              </p>
                              <Badge
                                variant={isCorrect ? "default" : "destructive"}>
                                {isCorrect
                                  ? `+${q.points} points`
                                  : "+0 points"}
                              </Badge>
                            </div>
                          );
                        })}
                    </div>
                    <Separator className="my-4" />
                    <div className="text-right font-bold">
                      Auto-Graded Subtotal: {autoGradedPoints} /{" "}
                      {submission.questions
                        ?.filter((q) => q.type === "multiple_choice")
                        .reduce((sum, q) => sum + q.points, 0)}{" "}
                      points
                    </div>
                  </CardContent>
                </Card>

                {/* Manual grading section */}
                {submission.questions?.some(
                  (q) => q.type === "descriptive"
                ) && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Manual Grading (Descriptive)</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Accordion type="multiple" className="w-full">
                        {submission.questions
                          ?.filter((q) => q.type === "descriptive")
                          .map((q, index) => {
                            const studentAnswer = submission.answers?.find(
                              (a) => a.questionId === q.id
                            );
                            return (
                              <AccordionItem key={q.id} value={q.id}>
                                <AccordionTrigger>
                                  Question {index + 1}: {q.question}
                                </AccordionTrigger>
                                <AccordionContent className="space-y-4">
                                  <div className="p-4 bg-muted rounded-md">
                                    <p className="font-semibold">
                                      Student's Answer:
                                    </p>
                                    <p className="text-muted-foreground whitespace-pre-wrap">
                                      {(studentAnswer?.answer as string) ||
                                        "Not answered"}
                                    </p>
                                  </div>
                                  <div className="p-4 border-l-4 border-primary/50 bg-primary/10 rounded-md">
                                    <p className="font-semibold">Rubric:</p>
                                    <p className="text-sm text-muted-foreground">
                                      {q.rubric}
                                    </p>
                                  </div>
                                  <div className="space-y-2">
                                    <Label htmlFor={`points-${q.id}`}>
                                      Points
                                    </Label>
                                    <Input
                                      id={`points-${q.id}`}
                                      type="number"
                                      min="0"
                                      max={q.points}
                                      value={descriptiveGrades[q.id] ?? ""}
                                      onChange={(e) =>
                                        handleDescriptiveGradeChange(
                                          q.id,
                                          e.target.value
                                        )
                                      }
                                      placeholder={`0 - ${q.points}`}
                                    />
                                  </div>
                                </AccordionContent>
                              </AccordionItem>
                            );
                          })}
                      </Accordion>
                    </CardContent>
                  </Card>
                )}

                {/* Final Grade Form */}
                <Card className="p-6">
                  <h2 className="text-xl font-bold mb-6">Final Grade</h2>
                  <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="space-y-2">
                      <Label>Total Points</Label>
                      <Input
                        type="number"
                        value={totalQuizPoints}
                        readOnly
                        disabled
                        className="text-2xl font-bold h-12"
                      />
                      <p className="text-sm text-muted-foreground">
                        Out of {submission.assignment_max_points} points
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="feedback">
                        Overall Feedback{" "}
                        <span className="text-muted-foreground">
                          (optional)
                        </span>
                      </Label>
                      <Textarea
                        id="feedback"
                        placeholder="Provide overall feedback..."
                        value={formData.feedback}
                        onChange={(e) =>
                          handleChange("feedback", e.target.value)
                        }
                        className="bg-input border-border min-h-24"
                      />
                    </div>
                    <div className="flex gap-4 pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          navigate(`/teacher/assignments/${assignmentId}`)
                        }
                        disabled={submitting}
                        className="flex-1">
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        variant="hero"
                        disabled={submitting}
                        className="flex-1">
                        {submitting
                          ? existingGrade
                            ? "Updating..."
                            : "Submitting..."
                          : existingGrade
                          ? "Update Grade"
                          : "Submit Grade"}
                      </Button>
                    </div>
                  </form>
                </Card>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default GradeSubmission;
