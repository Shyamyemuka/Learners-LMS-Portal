import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  GraduationCap,
  Search,
  BookOpen,
  Trophy,
  Flame,
  TrendingUp,
  BookCopy,
  Clock,
  Star,
  PlayCircle,
  LogOut,
  User,
  FileText,
  UserCheck,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useState, useEffect } from "react";
import { useProfile } from "@/hooks/useProfile";
import { getInitials } from "@/lib/string";
import { Skeleton } from "@/components/ui/skeleton";
import NotificationCenter from "@/components/NotificationCenter";
import PendingApprovalsWidget from "@/components/PendingApprovalsWidget";
import { Database } from "@/integrations/supabase/types";

type TeacherCourse = Database["public"]["Tables"]["courses"]["Row"];

const TeacherDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { profile, isLoading: isLoadingProfile } = useProfile();
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);
  const [loadingApprovals, setLoadingApprovals] = useState(true);
  const [teacherCourses, setTeacherCourses] = useState<TeacherCourse[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [coursesError, setCoursesError] = useState<string | null>(null);
  const [teacherCoursesCount, setTeacherCoursesCount] = useState(0);
  const [totalStudentsCount, setTotalStudentsCount] = useState(0);
  const [totalSubmissionsCount, setTotalSubmissionsCount] = useState(0);
  const [pendingGradingCount, setPendingGradingCount] = useState(0);
  const [totalAssignmentsCount, setTotalAssignmentsCount] = useState(0);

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

  const fetchPendingApprovalsCount = async () => {
    setLoadingApprovals(true);
    try {
      const { count, error } = await supabase
        .from("pending_approvals")
        .select("*", { count: "exact", head: true });

      if (error) throw error;

      setPendingApprovalsCount(count || 0);
    } catch (err) {
      console.error("Error fetching pending approvals count:", err);
      toast({
        title: "Error",
        description: "Could not load pending approvals count.",
        variant: "destructive",
      });
    } finally {
      setLoadingApprovals(false);
    }
  };

  const fetchTeacherCourses = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("courses")
        .select("*")
        .eq("teacher_id", user.id)
        .order("created_at", { ascending: false })
        .limit(2);

      if (error) throw error;
      setTeacherCourses(data || []);
    } catch (err: any) {
      console.error("Error fetching teacher courses:", err);
      const isSchemaError =
        err.message.includes("schema cache") ||
        err.message.includes("could not find the table");
      const errorMessage = isSchemaError
        ? "Unable to load data. Please refresh. If the problem persists, contact support."
        : "Unable to load courses. Please refresh the page or contact support if the issue persists.";
      setCoursesError(errorMessage);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const fetchTeacherCoursesCount = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { count, error } = await supabase
        .from("courses")
        .select("*", { count: "exact", head: true })
        .eq("teacher_id", user.id);

      if (error) throw error;
      setTeacherCoursesCount(count || 0);
    } catch (err: any) {
      console.error("Error fetching teacher courses count:", err);
    }
  };

  const fetchTeacherStats = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Get teacher's course IDs
      const { data: courses, error: coursesError } = await supabase
        .from("courses")
        .select("id")
        .eq("teacher_id", user.id);

      if (coursesError) throw coursesError;
      if (!courses || courses.length === 0) {
        setTotalStudentsCount(0);
        setTotalSubmissionsCount(0);
        setPendingGradingCount(0);
        setTotalAssignmentsCount(0);
        return;
      }

      const courseIds = courses.map((c) => c.id);

      // Get total students
      const { count: studentCount } = await supabase
        .from("enrollments")
        .select("*", { count: "exact", head: true })
        .in("course_id", courseIds);

      setTotalStudentsCount(studentCount || 0);

      // Get total assignments
      const { count: assignmentsCount } = await supabase
        .from("assignments")
        .select("id", { count: "exact", head: true })
        .in("course_id", courseIds);

      setTotalAssignmentsCount(assignmentsCount || 0);

      if (!assignmentsCount || assignmentsCount === 0) {
        setTotalSubmissionsCount(0);
        setPendingGradingCount(0);
        return;
      }

      const { data: assignmentsForIds } = await supabase
        .from("assignments")
        .select("id")
        .in("course_id", courseIds);
      const assignmentIds = (assignmentsForIds || []).map((a) => a.id);

      const { count: submissionsCount } = await supabase
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .in("assignment_id", assignmentIds);

      setTotalSubmissionsCount(submissionsCount || 0);

      if (
        !submissionsCount ||
        submissionsCount === 0 ||
        assignmentIds.length === 0
      ) {
        setPendingGradingCount(0);
        return;
      }

      // Use a relational query to count grades related to the teacher's assignments
      const { count: gradedCount } = await supabase
        .from("grades")
        .select("id, submissions!inner(assignment_id)", {
          count: "exact",
          head: true,
        })
        .in("submissions.assignment_id", assignmentIds);

      setPendingGradingCount((submissionsCount || 0) - (gradedCount || 0));
    } catch (err: any) {
      console.error("Error fetching teacher stats:", err);
      const isSchemaError =
        err.message.includes("schema cache") ||
        err.message.includes("could not find the table");
      const errorMessage = isSchemaError
        ? "Unable to load data. Please refresh. If the problem persists, contact support."
        : "Could not load teacher statistics.";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const fetchAllDashboardData = async () => {
    setLoadingCourses(true);
    setCoursesError(null);
    await Promise.all([
      fetchPendingApprovalsCount(),
      fetchTeacherCourses(),
      fetchTeacherCoursesCount(),
      fetchTeacherStats(),
    ]);
    setLoadingCourses(false);
  };

  useEffect(() => {
    fetchAllDashboardData();
  }, []);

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
                onClick={() => navigate("/teacher/courses")}>
                Grades
              </Button>
              <NotificationCenter />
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
        {/* Welcome Section */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold mb-2">
              Welcome back,{" "}
              {isLoadingProfile
                ? "..."
                : profile?.full_name?.split(" ")[0] || "User"}
              ! 👋
            </h1>
            <p className="text-muted-foreground">
              Manage your courses and students
            </p>
          </div>
        </div>

        {/* Approvals Widget Card */}
        {loadingApprovals ? (
          <Skeleton className="h-24" />
        ) : (
          <Card
            className="p-6 bg-card border-border hover:border-primary/40 transition-all cursor-pointer"
            onClick={() => navigate("/teacher/approvals")}>
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <UserCheck className="h-6 w-6 text-primary" />
              </div>
              <div>
                <div className="text-2xl font-bold">
                  {pendingApprovalsCount}
                </div>
                <div className="text-sm text-muted-foreground">
                  Pending Approvals
                </div>
              </div>
            </div>
          </Card>
        )}

        <div className="space-y-4">
          <h2 className="text-2xl font-bold">Pending Student Approvals</h2>
          <PendingApprovalsWidget
            onApprovalUpdate={fetchPendingApprovalsCount}
          />
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="p-6 bg-card border-border hover:border-primary/40 transition-all">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <BookOpen className="h-6 w-6 text-primary" />
              </div>
              <div>
                {loadingCourses ? (
                  <Skeleton className="h-8 w-10 mb-1" />
                ) : (
                  <div className="text-2xl font-bold">
                    {teacherCoursesCount}
                  </div>
                )}
                <div className="text-sm text-muted-foreground">
                  Active Courses
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-6 bg-card border-border hover:border-primary/40 transition-all">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <Users className="h-6 w-6 text-primary" />
              </div>
              <div>
                {loadingCourses ? (
                  <Skeleton className="h-8 w-10 mb-1" />
                ) : (
                  <div className="text-2xl font-bold">{totalStudentsCount}</div>
                )}
                <div className="text-sm text-muted-foreground">
                  Total Students
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-6 bg-card border-border hover:border-primary/40 transition-all">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <FileText className="h-6 w-6 text-primary" />
              </div>
              <div>
                {loadingCourses ? (
                  <Skeleton className="h-8 w-10 mb-1" />
                ) : (
                  <div className="text-2xl font-bold">
                    {totalSubmissionsCount}
                  </div>
                )}
                <div className="text-sm text-muted-foreground">
                  Total Submissions
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-6 bg-card border-border hover:border-primary/40 transition-all">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <BookCopy className="h-6 w-6 text-primary" />
              </div>
              <div>
                {loadingCourses ? (
                  <Skeleton className="h-8 w-10 mb-1" />
                ) : (
                  <div className="text-2xl font-bold">
                    {totalAssignmentsCount}
                  </div>
                )}
                <div className="text-sm text-muted-foreground">
                  Total Assignments
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-6 bg-card border-border hover:border-primary/40 transition-all">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <Clock className="h-6 w-6 text-primary" />
              </div>
              <div>
                {loadingCourses ? (
                  <Skeleton className="h-8 w-10 mb-1" />
                ) : (
                  <div className="text-2xl font-bold">
                    {pendingGradingCount}
                  </div>
                )}
                <div className="text-sm text-muted-foreground">
                  Pending Grading
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* My Recent Courses */}
        <div className="space-y-4">
          <h2 className="text-2xl font-bold">My Recent Courses</h2>
          {loadingCourses ? (
            <div className="grid md:grid-cols-2 gap-6">
              <Skeleton className="h-48" />
              <Skeleton className="h-48" />
            </div>
          ) : coursesError ? (
            <Card className="p-8 text-center">
              <p className="text-destructive mb-4">{coursesError}</p>
              <Button onClick={fetchAllDashboardData}>Try Again</Button>
            </Card>
          ) : teacherCourses.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-muted-foreground mb-4">
                No courses created yet.
              </p>
              <Button onClick={() => navigate("/teacher/courses/new")}>
                Create a Course
              </Button>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              {teacherCourses.map((course) => (
                <Card
                  key={course.id}
                  className="p-6 hover:border-primary/40 transition-all flex flex-col justify-between">
                  <div className="space-y-2">
                    <h3 className="font-semibold text-lg">{course.title}</h3>
                    <p className="text-muted-foreground text-sm line-clamp-2">
                      {course.description || "No description available."}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Created:{" "}
                      {new Date(course.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <Button
                    className="mt-4 w-full"
                    onClick={() => navigate(`/teacher/courses/${course.id}`)}>
                    View Course
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TeacherDashboard;
