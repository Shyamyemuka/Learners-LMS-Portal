import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  GraduationCap,
  ArrowLeft,
  Users,
  Calendar,
  FileText,
  Edit,
  Trash2,
  Download,
  CheckCircle,
  Clock,
  XCircle,
  LogOut,
  User,
  BookOpen,
  FileDown,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Database,
  Question,
  AssignmentQuestions,
  Answer,
} from "@/integrations/supabase/types";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

type AssignmentWithCourse = Database['public']['Tables']['assignments']['Row'] & {
  course_title: string;
  course_id: string;
};

interface SubmissionWithStudent {
  id: string;
  assignment_id: string;
  student_id: string;
  submission_url: string | null;
  submitted_at: string | null;
  status: string;
  student_name: string;
  student_email: string;
  grade_points: number | null;
  grade_feedback: string | null;
  answers: Answer[] | null;
}

const AssignmentDetail = () => {
  const [assignment, setAssignment] = useState<AssignmentWithCourse | null>(null);
  const [assignmentType, setAssignmentType] = useState<'traditional' | 'quiz'>('traditional');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionWithStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'graded' | 'pending'>('all');
  const navigate = useNavigate();
  const { toast } = useToast();
  const { id: assignmentId } = useParams<{ id: string }>();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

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

  const handleEditAssignment = () => {
    if (!assignmentId) return;
    navigate(`/teacher/assignments/${assignmentId}/edit`);
  };

  const handleDeleteAssignment = async () => {
    if (!assignment) return;

    const confirmed = window.confirm("Are you sure you want to delete this assignment? This action cannot be undone.");
    if (!confirmed) return;

    try {
      const { error } = await supabase
        .from('assignments')
        .delete()
        .eq('id', assignmentId);

      if (error) throw error;

      toast({
        title: "Assignment deleted",
        description: "The assignment has been successfully deleted",
      });
      navigate(`/teacher/courses/${assignment.course_id}`);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const fetchAssignmentDetails = async () => {
    if (!assignmentId) {
      toast({
        title: "Error",
        description: "Assignment ID is required",
        variant: "destructive",
      });
      navigate('/teacher/assignments');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        toast({
          title: "Error",
          description: "You must be logged in to view assignment details",
          variant: "destructive",
        });
        setError("Authentication required");
        navigate("/auth/login");
        return;
      }

      // Fetch assignment details
      const { data: assignmentData, error: assignmentError } = await supabase
        .from('assignments')
        .select('*')
        .eq('id', assignmentId)
        .single();

      if (assignmentError) {
        toast({
          title: "Error",
          description: assignmentError.message,
          variant: "destructive",
        });
        setError(assignmentError.message);
        navigate('/teacher/assignments');
        return;
      }

      // Fetch course details to get course title
      const { data: courseData, error: courseError } = await supabase
        .from('courses')
        .select('id, title, teacher_id')
        .eq('id', assignmentData.course_id)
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
          description: "You can only view assignments for your own courses",
          variant: "destructive",
        });
        navigate('/teacher/courses');
        return;
      }

      const assignmentWithCourse: AssignmentWithCourse = {
        ...assignmentData,
        course_title: courseData.title,
        course_id: courseData.id,
      };

      const type = assignmentData.assignment_type as 'traditional' | 'quiz';
      setAssignmentType(type);
      if (type === 'quiz' && assignmentData.questions) {
        const parsedQuestions = (assignmentData.questions as unknown as AssignmentQuestions).questions;
        setQuestions(parsedQuestions || []);
      }

      setAssignment(assignmentWithCourse);

      // Fetch submissions with student profiles and grades
      let submissionsData: any[] | null = null;
      let submissionsError: any = null;

      try {
        const result = await supabase
          .from('submissions')
          .select(`
            id,
            assignment_id,
            student_id,
            submission_url,
            submitted_at,
            status,
            answers,
            profiles!submissions_student_id_fkey (
              full_name,
              email
            )
          `)
          .eq('assignment_id', assignmentId)
          .order('submitted_at', { ascending: false });

        submissionsData = result.data;
        submissionsError = result.error;
      } catch (err) {
        submissionsError = err;
      }

      if (submissionsError || !submissionsData) {
        // Fallback: fetch submissions separately, then fetch profiles
        try {
          const { data: fallbackSubmissions, error: fallbackSubmissionsError } = await supabase
            .from('submissions')
            .select('id, assignment_id, student_id, submission_url, submitted_at, status, answers')
            .eq('assignment_id', assignmentId)
            .order('submitted_at', { ascending: false });

          if (fallbackSubmissionsError) {
            toast({
              title: "Error",
              description: "Failed to load submissions",
              variant: "destructive",
            });
            return;
          }

          if (fallbackSubmissions && fallbackSubmissions.length > 0) {
            const studentIds = fallbackSubmissions.map(s => s.student_id);
            const { data: profilesData, error: profilesError } = await supabase
              .from('profiles')
              .select('id, full_name, email')
              .in('id', studentIds);

            if (profilesError) {
              toast({
                title: "Error",
                description: "Failed to load student profiles",
                variant: "destructive",
              });
              return;
            }

            // Get all grades in a single query
            const submissionIds = fallbackSubmissions.map(s => s.id);
            const { data: gradesData } = await supabase
              .from('grades')
              .select('submission_id, points, feedback')
              .in('submission_id', submissionIds);

            const gradesMap = (gradesData || []).reduce((acc, grade) => {
              acc[grade.submission_id] = grade;
              return acc;
            }, {} as Record<string, { points: number; feedback: string | null }>);

            // Merge submissions with profiles and grades
            const transformedSubmissions: SubmissionWithStudent[] = fallbackSubmissions.map(submission => {
              const profile = profilesData?.find(p => p.id === submission.student_id);
              const gradeData = gradesMap[submission.id];

              return {
                id: submission.id,
                assignment_id: submission.assignment_id,
                student_id: submission.student_id,
                submission_url: submission.submission_url,
                submitted_at: submission.submitted_at,
                status: submission.status,
                answers: submission.answers ? (submission.answers as unknown as { answers: Answer[] }).answers : null,
                student_name: profile?.full_name || 'Unknown Student',
                student_email: profile?.email || 'No email',
                grade_points: gradeData?.points || null,
                grade_feedback: gradeData?.feedback || null,
              };
            });

            setSubmissions(transformedSubmissions);
          } else {
            setSubmissions([]);
          }
        } catch (fallbackErr: any) {
          toast({
            title: "Error",
            description: "Failed to load submissions",
            variant: "destructive",
          });
        }
      } else {
        // Get all grades in a single query
        const submissionIds = submissionsData.map((s: any) => s.id);
        const { data: gradesData } = await supabase
          .from('grades')
          .select('submission_id, points, feedback')
          .in('submission_id', submissionIds);

        const gradesMap = (gradesData || []).reduce((acc, grade) => {
          acc[grade.submission_id] = grade;
          return acc;
        }, {} as Record<string, { points: number; feedback: string | null }>);

        // Transform data from successful join query and merge grades
        const transformedSubmissions: SubmissionWithStudent[] = submissionsData.map((submission: any) => {
          const gradeData = gradesMap[submission.id];

          return {
            id: submission.id,
            assignment_id: submission.assignment_id,
            student_id: submission.student_id,
            submission_url: submission.submission_url,
            submitted_at: submission.submitted_at,
            status: submission.status,
            answers: submission.answers ? (submission.answers as unknown as { answers: Answer[] }).answers : null,
            student_name: submission.profiles?.full_name || 'Unknown Student',
            student_email: submission.profiles?.email || 'No email',
            grade_points: gradeData?.points || null,
            grade_feedback: gradeData?.feedback || null,
          };
        });

        setSubmissions(transformedSubmissions);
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
    fetchAssignmentDetails();
  }, [assignmentId]);

  const gradedSubmissions = submissions.filter(s => s.grade_points !== null).length;
  const totalSubmissions = submissions.length;
  const progressPercentage = totalSubmissions > 0 ? (gradedSubmissions / totalSubmissions) * 100 : 0;

  const getGradeDistributionData = () => {
    if (!assignment || gradedSubmissions === 0) return [];

    const maxPoints = assignment.max_points;
    const counts = [0, 0, 0, 0, 0]; // Initialize counts for 5 bins

    submissions
      .filter(s => s.grade_points !== null)
      .forEach(s => {
        const pct = (s.grade_points! / maxPoints) * 100;
        const idx = Math.min(4, Math.floor(pct / 20));
        counts[idx]++;
      });

    const labels = ["0–20%", "21–40%", "41–60%", "61–80%", "81–100%"];
    return labels.map((range, index) => ({ range, count: counts[index] }));
  };

  const csvEscape = (value: any) => {
    if (value === null || value === undefined) return 'N/A';
    const stringValue = String(value);
    // Wrap in quotes and escape internal quotes by doubling them
    return `"${stringValue.replace(/"/g, '""')}"`;
  };

  const getAutoGradedScore = (submission: SubmissionWithStudent) => {
    if (assignmentType !== 'quiz' || !submission.answers) return null;
    const mcqQuestions = questions.filter(q => q.type === 'multiple_choice');
    const score = mcqQuestions.reduce((acc, q) => {
      const studentAnswer = submission.answers?.find(a => a.questionId === q.id);
      return (studentAnswer?.answer === (q as any).correctAnswer) ? acc + q.points : acc;
    }, 0);
    return score;
  };

  const handleExportGrades = () => {
    if (!assignment || submissions.length === 0) return;

    const filteredSubmissions = submissions.filter(submission => {
      if (activeTab === 'graded') return submission.grade_points !== null;
      if (activeTab === 'pending') return submission.grade_points === null;
      return true;
    });

    const isQuiz = assignmentType === 'quiz';
    const quizHeaders = isQuiz ? questions.map((q, i) => `Q${i + 1} Score`).join(',') : '';
    const csvHeader = `Student Name,Email,Submission Date,Status,Points,Feedback${isQuiz ? `,Auto-Graded,${quizHeaders}` : ''}`;

    const csvRows = filteredSubmissions.map(submission => {
      const status = submission.grade_points !== null ? 'Graded' : 'Pending';
      const points = submission.grade_points !== null ? submission.grade_points.toString() : 'N/A';
      const feedback = csvEscape(submission.grade_feedback);
      const submissionDate = submission.submitted_at ? new Date(submission.submitted_at).toLocaleDateString() : 'N/A';

      let row = `${csvEscape(submission.student_name)},${csvEscape(submission.student_email)},${csvEscape(submissionDate)},${csvEscape(status)},${csvEscape(points)},${feedback}`;

      if (isQuiz) {
        const autoScore = getAutoGradedScore(submission);
        row += `,${csvEscape(autoScore)}`;
      }

      return row;
    });

    const csvContent = [csvHeader, ...csvRows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `assignment-${assignment.title.replace(/\s+/g, '-')}-grades-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: "Grades exported successfully",
      description: "The CSV file has been downloaded",
    });
  };

  const renderSubmissionsList = (filteredSubmissions: SubmissionWithStudent[]) => {
    if (filteredSubmissions.length === 0) {
      return (
        <Card className="p-12 text-center">
          <Users className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-xl font-bold mb-2">No submissions found</h3>
          <p className="text-muted-foreground">
            {activeTab === 'graded' ? 'No graded submissions yet' : activeTab === 'pending' ? 'No pending submissions' : 'No submissions yet'}
          </p>
        </Card>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredSubmissions.map((submission) => (
          <Card key={submission.id} className="p-6 hover:border-primary/40 transition-all">
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-lg font-semibold text-primary">
                    {submission.student_name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold">{submission.student_name}</h3>
                  <p className="text-sm text-muted-foreground">{submission.student_email}</p>
                </div>
                <Badge variant={submission.grade_points !== null ? "default" : "secondary"}>
                  {submission.grade_points !== null ? (
                    <>
                      <CheckCircle className="h-3 w-3 mr-1" />
                      Graded
                    </>
                  ) : (
                    <>
                      <Clock className="h-3 w-3 mr-1" />
                      Pending
                    </>
                  )}
                </Badge>
              </div>

              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>
                  Submitted {submission.submitted_at ? new Date(submission.submitted_at).toLocaleDateString() : 'Unknown'}
                </span>
              </div>

              {submission.grade_points !== null && (
                <div className="bg-muted/50 p-3 rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Grade:</span>
                    <span className="font-bold text-primary">
                      {submission.grade_points}/{assignment.max_points} points
                    </span>
                  </div>
                  {submission.grade_feedback && (
                    <p className="text-sm text-muted-foreground mt-2">
                      {submission.grade_feedback}
                    </p>
                  )}
                </div>
              )}

              <div className="flex gap-2">
                {submission.submission_url && (
                  <Button variant="outline" size="sm" onClick={() => window.open(submission.submission_url, '_blank')}>
                    <Download className="h-4 w-4 mr-2" />
                    Download
                  </Button>
                )}
                {submission.grade_points === null ? (
                  <Button variant="hero" size="sm" onClick={() => navigate(`/teacher/assignments/${assignmentId}/submissions/${submission.id}/grade`)}>
                    Grade Now
                  </Button>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => navigate(`/teacher/assignments/${assignmentId}/submissions/${submission.id}/grade`)}>
                    View Grade
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    );
  };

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
              <Button variant="ghost" size="sm" onClick={() => navigate('/teacher/dashboard')}>
                Dashboard
              </Button>
              <Button variant="ghost" size="sm" onClick={() => navigate('/teacher/courses')}>
                My Courses
              </Button>
              <Button variant="ghost" size="sm" onClick={() => navigate('/teacher/assignments')}>
                Assignments
              </Button>
              <Button variant="ghost" size="sm" onClick={() => navigate('/teacher/students')}>
                Students
              </Button>
              <Button variant="ghost" size="sm" onClick={() => navigate('/teacher/analytics')}>
                Analytics
              </Button>
              <Button variant="ghost" size="sm" onClick={handleLogout} disabled={isLoggingOut}>
                {isLoggingOut ? "Logging out..." : "Logout"}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="h-10 w-10 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center cursor-pointer hover:border-primary/60 transition-colors !ring-offset-0"
                    aria-label="Open profile menu"
                  >
                    <span className="text-sm font-semibold text-primary">JS</span>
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
                  <DropdownMenuItem onClick={handleLogout} disabled={isLoggingOut} className="flex items-center gap-2">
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

        {/* Assignment Information */}
        {!loading && !error && assignment && (
          <>
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <Button variant="ghost" onClick={() => navigate(`/teacher/courses/${assignment.course_id}`)}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Course
                </Button>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-2">
                  <BookOpen className="h-5 w-5 text-muted-foreground" />
                  <span className="text-muted-foreground">{assignment.course_title}</span>
                </div>
                <h1 className="text-4xl font-bold mb-4">{assignment.title}</h1>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="capitalize text-base">{assignmentType}</Badge>
                  {assignmentType === 'quiz' && <Badge variant="outline">{questions.length} Questions</Badge>}
                </div>
                <Card className="p-6">
                  <p className="text-muted-foreground">
                    {assignment.description || "No description provided"}
                  </p>
                </Card>
              </div>

              <div className="flex items-center gap-6 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  <span>Due {assignment.due_date ? new Date(assignment.due_date).toLocaleDateString() : "No due date"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  <span>{assignment.max_points} points</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  <span>Created {new Date(assignment.created_at).toLocaleDateString()}</span>
                </div>
              </div>

              <div className="flex items-center gap-6 text-sm text-muted-foreground">
                <div className="text-center">
                  <div className="text-2xl font-bold">{totalSubmissions}</div>
                  <div className="text-sm text-muted-foreground">Total Submissions</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold">{gradedSubmissions}</div>
                  <div className="text-sm text-muted-foreground">Graded</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold">{totalSubmissions - gradedSubmissions}</div>
                  <div className="text-sm text-muted-foreground">Pending</div>
                </div>
                <div className="flex-1 max-w-xs">
                  <Progress value={progressPercentage} className="h-2" />
                  <div className="text-xs text-muted-foreground mt-1">
                    {Math.round(progressPercentage)}% graded
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={handleExportGrades} disabled={totalSubmissions === 0}>
                  <FileDown className="h-4 w-4 mr-2" />
                  Export to CSV
                </Button>
              </div>

              <div className="flex gap-4">
                <Button variant="outline" onClick={handleEditAssignment}>
                  <Edit className="h-4 w-4 mr-2" />
                  Edit Assignment
                </Button>
                <Button variant="destructive" onClick={handleDeleteAssignment}>
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete Assignment
                </Button>
              </div>
            </div>

            <Separator />

            {/* Quiz Questions Preview */}
            {assignmentType === 'quiz' && questions.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold">Quiz Questions Preview</h2>
                <Card className="p-4">
                  <Accordion type="multiple" className="w-full">
                    {questions.map((q, index) => (
                      <AccordionItem key={q.id} value={q.id}>
                        <AccordionTrigger>
                          <div className="flex items-center gap-2">
                            <span>Question {index + 1}</span>
                            <Badge variant="outline">{q.type === 'multiple_choice' ? 'MCQ' : 'Descriptive'}</Badge>
                            <Badge variant="outline">{q.points} pts</Badge>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="p-4 bg-muted/50 rounded-b-md space-y-2">
                          <p className="font-semibold">{q.question}</p>
                          {q.type === 'multiple_choice' && (
                            <ul className="list-disc pl-5 text-muted-foreground">
                              {q.options.map((opt, i) => <li key={i} className={i === q.correctAnswer ? 'font-bold text-primary' : ''}>{opt} {i === q.correctAnswer && '(Correct)'}</li>)}
                            </ul>
                          )}
                          {q.type === 'descriptive' && <p className="text-sm text-muted-foreground">Rubric: {q.rubric}</p>}
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </Card>
              </div>
            )}

            {/* Grade Distribution Visualization */}
            {gradedSubmissions > 0 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold">Grade Distribution</h2>
                <Card className="p-6">
                  <ChartContainer
                    config={{
                      count: {
                        label: "Students",
                        color: "hsl(var(--primary))",
                      },
                    }}
                  >
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={getGradeDistributionData()} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="range" label={{ value: 'Grade Range', position: 'insideBottom', offset: -5 }} />
                        <YAxis label={{ value: 'Number of Students', angle: -90, position: 'insideLeft' }} allowDecimals={false} />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Bar dataKey="count" fill="var(--color-count)" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                </Card>
              </div>
            )}

            <Separator />

            {/* Submissions Section */}
            <div className="space-y-6">
              <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'all' | 'graded' | 'pending')}>
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold">Student Submissions</h2>
                  <TabsList>
                    <TabsTrigger value="all">All ({totalSubmissions})</TabsTrigger>
                    <TabsTrigger value="graded">Graded ({gradedSubmissions})</TabsTrigger>
                    <TabsTrigger value="pending">
                      Pending ({totalSubmissions - gradedSubmissions})
                      {assignmentType === 'quiz' && <span className="ml-2 text-xs text-muted-foreground">(Needs Manual Grading)</span>}
                    </TabsTrigger>
                  </TabsList>
                </div>

                <TabsContent value="all" className="mt-6">
                  {renderSubmissionsList(submissions)}
                </TabsContent>
                <TabsContent value="graded" className="mt-6">
                  {renderSubmissionsList(submissions.filter(s => s.grade_points !== null))}
                </TabsContent>
                <TabsContent value="pending" className="mt-6">
                  {renderSubmissionsList(submissions.filter(s => s.grade_points === null))}
                </TabsContent>
              </Tabs>

            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AssignmentDetail;