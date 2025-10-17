import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  GraduationCap,
  FileText,
  Calendar,
  Clock,
  CheckCircle,
  AlertCircle,
  LogOut,
  User,
  ClipboardList,
  Upload,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Database } from "@/integrations/supabase/types";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useProfile } from "@/hooks/useProfile";
import { getInitials } from "@/lib/string";

type AssignmentWithCourseAndSubmission =
  Database["public"]["Tables"]["assignments"]["Row"] & {
    course_title: string;
    course_id: string;
    submission_id: string | null;
    submission_status: string | null;
    submitted_at: string | null;
    grade_points: number | null;
    assignment_type: string;
    grade_feedback: string | null;
  };

const StudentAssignments = () => {
  const [assignments, setAssignments] = useState<
    AssignmentWithCourseAndSubmission[]
  >([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string | "all">(
    "all"
  );
  const [loading, setLoading] = useState(true);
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

  const fetchAssignments = async () => {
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
          description: "You must be logged in to view assignments",
          variant: "destructive",
        });
        setError("Authentication required");
        navigate("/auth/login");
        return;
      }

      const { data: enrollmentsData, error: enrollmentsError } = await supabase
        .from("enrollments")
        .select("course_id")
        .eq("student_id", user.id);

      if (enrollmentsError) {
        toast({
          title: "Error",
          description: enrollmentsError.message,
          variant: "destructive",
        });
        setError(enrollmentsError.message);
        return;
      }

      const courseIds =
        enrollmentsData?.map((enrollment) => enrollment.course_id) || [];

      if (courseIds.length === 0) {
        setAssignments([]);
        return;
      }

      const { data: coursesData, error: coursesError } = await supabase
        .from("courses")
        .select("id, title")
        .in("id", courseIds);

      if (coursesError) {
        toast({
          title: "Error",
          description: coursesError.message,
          variant: "destructive",
        });
        setError(coursesError.message);
        return;
      }

      const { data: assignmentsData, error: assignmentsError } = await supabase
        .from("assignments")
        .select("*")
        .in("course_id", courseIds)
        .order("due_date", { ascending: true });

      if (assignmentsError) {
        toast({
          title: "Error",
          description: assignmentsError.message,
          variant: "destructive",
        });
        setError(assignmentsError.message);
        return;
      }

      // Collect all assignment IDs for batch queries
      const assignmentIds = assignmentsData?.map((a) => a.id) || [];

      // If there are no assignments, set and return early
      if (assignmentIds.length === 0) {
        setAssignments([]);
        return;
      }

      // Batch query submissions (only when we have assignment IDs)
      let submissionsData: any[] = [];
      if (assignmentIds.length > 0) {
        const { data: _submissionsData, error: submissionsError } =
          await supabase
            .from("submissions")
            .select("id, assignment_id, status, submitted_at")
            .in("assignment_id", assignmentIds)
            .eq("student_id", user.id);

        if (submissionsError) {
          toast({
            title: "Error",
            description: submissionsError.message,
            variant: "destructive",
          });
          setError(submissionsError.message);
          return;
        }

        submissionsData = _submissionsData || [];
      }

      // Create submission map with types
      const submissionMap = new Map<string, any>();
      submissionsData.forEach((sub) => {
        submissionMap.set(sub.assignment_id, sub);
      });

      // Collect submission IDs for grade query
      const submissionIds = submissionsData.map((s) => s.id) || [];

      // Batch query grades only when submissionIds exist
      let gradesData: any[] = [];
      if (submissionIds.length > 0) {
        const { data: _gradesData, error: gradesError } = await supabase
          .from("grades")
          .select("submission_id, points, feedback")
          .in("submission_id", submissionIds);

        if (gradesError) {
          toast({
            title: "Error",
            description: gradesError.message,
            variant: "destructive",
          });
          setError(gradesError.message);
          return;
        }

        gradesData = _gradesData || [];
      }

      // Create grade map with types
      const gradeMap = new Map<string, any>();
      gradesData.forEach((grade) => {
        gradeMap.set(grade.submission_id, grade);
      });

      const assignmentsWithDetails: AssignmentWithCourseAndSubmission[] = [];

      for (const assignment of assignmentsData || []) {
        const course = coursesData?.find((c) => c.id === assignment.course_id);
        const submission = submissionMap.get(assignment.id);
        const grade = submission ? gradeMap.get(submission.id) : null;

        assignmentsWithDetails.push({
          ...assignment,
          course_title: course?.title || "Unknown Course",
          course_id: assignment.course_id,
          submission_id: submission?.id || null,
          submission_status: submission?.status || null,
          submitted_at: submission?.submitted_at || null,
          assignment_type: assignment.assignment_type,
          grade_points: grade?.points || null,
          grade_feedback: grade?.feedback || null,
        });
      }

      setAssignments(assignmentsWithDetails);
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

  // We intentionally do not include fetchAssignments in the dependency array.
  // fetchAssignments is stable for the lifecycle of this component and
  // including it would cause unwanted re-runs. Disable the exhaustive-deps
  // rule for this line to avoid Problems/Warnings in editors.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    fetchAssignments();
  }, []);

  const filteredAssignments =
    selectedCourseId === "all"
      ? assignments
      : assignments.filter(
          (assignment) => assignment.course_id === selectedCourseId
        );

  const assignmentsByCourse = filteredAssignments.reduce((acc, assignment) => {
    const courseId = assignment.course_id;
    if (!acc[courseId]) {
      acc[courseId] = {
        course_title: assignment.course_title,
        assignments: [],
      };
    }
    acc[courseId].assignments.push(assignment);
    return acc;
  }, {} as Record<string, { course_title: string; assignments: AssignmentWithCourseAndSubmission[] }>);

  const uniqueCourses = Array.from(
    new Map(assignments.map((a) => [a.course_id, a.course_title])).entries()
  ).map(([id, title]) => ({ id, title }));

  const renderActionButton = (
    assignment: AssignmentWithCourseAndSubmission
  ) => {
    const isGraded = assignment.grade_points !== null;
    const isSubmitted = assignment.submission_status === "submitted";

    if (isGraded) {
      return (
        <Button
          variant="default"
          size="sm"
          onClick={() => navigate("/student/grades")}>
          View Grade
        </Button>
      );
    }
    if (isSubmitted) {
      return (
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            navigate(`/student/assignments/${assignment.id}/submit`)
          }>
          View Submission
        </Button>
      );
    }
    return (
      <Button
        variant="hero"
        size="sm"
        onClick={() =>
          navigate(`/student/assignments/${assignment.id}/submit`)
        }>
        {assignment.assignment_type === "quiz" ? (
          <ClipboardList className="h-4 w-4 mr-2" />
        ) : (
          <Upload className="h-4 w-4 mr-2" />
        )}
        {assignment.assignment_type === "quiz" ? "Start Quiz" : "Submit"}
      </Button>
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
                onClick={() => navigate("/student/courses")}>
                Browse Courses
              </Button>
              <Button variant="ghost" size="sm">
                Assignments
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/student/grades")}>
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
        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold mb-2">My Assignments</h1>
            <p className="text-muted-foreground">
              View and submit assignments for your enrolled courses
            </p>
          </div>
        </div>

        {/* Course Filter */}
        <div className="mb-6">
          <Select
            value={selectedCourseId}
            onValueChange={(value) =>
              setSelectedCourseId(value as string | "all")
            }>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="All Courses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Courses</SelectItem>
              {uniqueCourses.map((course) => (
                <SelectItem key={course.id} value={course.id}>
                  {course.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Error State */}
        {!loading && error && (
          <Card className="p-12 text-center">
            <h2 className="text-2xl font-bold mb-2">
              Error Loading Assignments
            </h2>
            <p className="text-muted-foreground mb-6">{error}</p>
            <Button variant="hero" onClick={fetchAssignments}>
              Try Again
            </Button>
          </Card>
        )}

        {/* Loading State */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="p-6">
                <Skeleton className="h-6 w-3/4 mb-4" />
                <Skeleton className="h-4 w-full mb-2" />
                <Skeleton className="h-4 w-1/2 mb-4" />
                <Skeleton className="h-4 w-1/4" />
              </Card>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && filteredAssignments.length === 0 && (
          <Card className="p-12 text-center">
            <FileText className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-2">No assignments yet</h2>
            <p className="text-muted-foreground mb-6">
              Assignments will appear here once your instructors create them
            </p>
            <Button variant="hero" onClick={() => navigate("/student/courses")}>
              Browse Courses
            </Button>
          </Card>
        )}

        {/* Assignments by Course */}
        {!loading && !error && filteredAssignments.length > 0 && (
          <div className="space-y-8">
            {Object.entries(assignmentsByCourse).map(
              ([courseId, courseData]) => (
                <div key={courseId}>
                  <div className="flex items-center gap-2 mb-4">
                    <h2 className="text-2xl font-bold">
                      {courseData.course_title}
                    </h2>
                    <Badge variant="secondary">
                      {courseData.assignments.length} assignment
                      {courseData.assignments.length !== 1 ? "s" : ""}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {courseData.assignments.map((assignment) => (
                      <Card
                        key={assignment.id}
                        className="p-6 hover:border-primary/40 transition-all">
                        <div className="space-y-4">
                          <div>
                            <h3 className="font-semibold text-lg mb-2">
                              {assignment.title}
                            </h3>
                            <p className="text-muted-foreground text-sm line-clamp-2">
                              {assignment.description || "No description"}
                            </p>
                          </div>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <Calendar className="h-4 w-4" />
                              <span>
                                {assignment.due_date
                                  ? `Due ${new Date(
                                      assignment.due_date
                                    ).toLocaleDateString()}`
                                  : "No due date"}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <FileText className="h-4 w-4" />
                              <span>{assignment.max_points} points</span>
                            </div>
                            {assignment.submitted_at && (
                              <div className="flex items-center gap-1">
                                <Clock className="h-4 w-4" />
                                <span>
                                  Submitted{" "}
                                  {new Date(
                                    assignment.submitted_at
                                  ).toLocaleDateString()}
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="flex justify-between flex-grow items-end">
                            <Badge
                              variant={
                                assignment.grade_points !== null
                                  ? "default"
                                  : assignment.submission_status === "submitted"
                                  ? "secondary"
                                  : assignment.due_date &&
                                    new Date(assignment.due_date) < new Date()
                                  ? "destructive"
                                  : "outline"
                              }>
                              {assignment.grade_points !== null ? (
                                <>
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                  Graded ({assignment.grade_points}/
                                  {assignment.max_points})
                                </>
                              ) : assignment.submission_status ===
                                "submitted" ? (
                                <>
                                  <Clock className="h-3 w-3 mr-1" />
                                  Submitted
                                </>
                              ) : assignment.due_date &&
                                new Date(assignment.due_date) < new Date() ? (
                                <>
                                  <AlertCircle className="h-3 w-3 mr-1" />
                                  Overdue
                                </>
                              ) : (
                                "Not Submitted"
                              )}
                            </Badge>
                            <div className="flex gap-2">
                              {renderActionButton(assignment)}
                            </div>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                  <Separator className="mt-8" />
                </div>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentAssignments;
