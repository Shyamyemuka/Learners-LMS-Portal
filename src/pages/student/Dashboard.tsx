import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
<<<<<<< HEAD
import {
  GraduationCap,
  BookOpen,
  Flame,
  TrendingUp,
  Clock,
  LogOut,
  User,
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
import { Database } from "@/integrations/supabase/types";

type EnrolledCourse = Database["public"]["Tables"]["courses"]["Row"];
type AvailableCourse = Database["public"]["Tables"]["courses"]["Row"];

const StudentDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { profile, isLoading: isLoadingProfile } = useProfile();
  const [gradeStats, setGradeStats] = useState<{
    averageScore: number;
  } | null>(null);
  const [loadingGrades, setLoadingGrades] = useState(false);
  const [enrolledCourses, setEnrolledCourses] = useState<EnrolledCourse[]>([]);
  const [availableCourses, setAvailableCourses] = useState<AvailableCourse[]>(
    []
  );
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [coursesError, setCoursesError] = useState<string | null>(null);
  const [enrolledCoursesCount, setEnrolledCoursesCount] = useState(0);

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

  const fetchGradeStats = async () => {
    setLoadingGrades(true);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) return;

      const { data: enrollments, error: enrollmentsError } = await supabase
        .from("enrollments")
        .select("course_id")
        .eq("student_id", user.id);

      if (enrollmentsError) return;
      const courseIds = enrollments.map((e) => e.course_id);
      if (courseIds.length === 0) {
        setGradeStats({ averageScore: 0 });
        setLoadingGrades(false);
        return;
      }

      const { data: assignments, error: assignmentsError } = await supabase
        .from("assignments")
        .select("id, max_points")
        .in("course_id", courseIds);

      if (assignmentsError) return;

      const assignmentIds = assignments.map((a) => a.id);

      const { data: submissions, error: submissionsError } = await supabase
        .from("submissions")
        .select("id, assignment_id")
        .in("assignment_id", assignmentIds)
        .eq("student_id", user.id);

      if (submissionsError) return;

      const submissionIds = submissions.map((s) => s.id);

      const { data: grades, error: gradesError } = await supabase
        .from("grades")
        .select("submission_id, points")
        .in("submission_id", submissionIds);

      if (gradesError) return;

      const assignmentMap = new Map(
        assignments.map((a) => [a.id, a.max_points])
      );

      const percentages: number[] = [];
      grades.forEach((grade) => {
        const submission = submissions.find(
          (s) => s.id === grade.submission_id
        );
        if (submission) {
          const maxPoints = assignmentMap.get(submission.assignment_id);
          if (maxPoints) {
            percentages.push((grade.points / maxPoints) * 100);
          }
        }
      });

      if (percentages.length > 0) {
        const averageScore =
          percentages.reduce((sum, p) => sum + p, 0) / percentages.length;

        setGradeStats({ averageScore });
      } else {
        setGradeStats({ averageScore: 0 });
      }
    } catch (err) {
      console.error("Error fetching grade stats:", err);
    } finally {
      setLoadingGrades(false);
    }
  };

  const fetchEnrolledCourses = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: enrollmentsData, error: enrollmentsError } = await supabase
        .from("enrollments")
        .select(
          `
          courses (
            *
          )
        `
        )
        .eq("student_id", user.id)
        .limit(2);

      if (enrollmentsError) throw enrollmentsError;

      const courses = enrollmentsData
        .map((e) => e.courses)
        .filter(Boolean) as EnrolledCourse[];
      setEnrolledCourses(courses);
    } catch (err: any) {
      console.error("Error fetching enrolled courses:", err);
      const isSchemaError =
        err.message.includes("schema cache") ||
        err.message.includes("could not find the table");
      const errorMessage = isSchemaError
        ? "Unable to load data. Please refresh. If the problem persists, contact support."
        : "Unable to load your courses. Please try again later.";
      setCoursesError(errorMessage);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const fetchAvailableCourses = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: enrollments, error: enrollmentsError } = await supabase
        .from("enrollments")
        .select("course_id")
        .eq("student_id", user.id);
      if (enrollmentsError) throw enrollmentsError;

      const enrolledCourseIds = new Set(enrollments.map((e) => e.course_id));

      // Fetch recent courses and filter out enrolled ones in memory.
      // Fetching a bit more than needed to ensure we can recommend 4.
      const { data: recentCourses, error: coursesError } = await supabase
        .from("courses")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10); // Fetch more to filter from

      if (coursesError) throw coursesError;
      const available = (recentCourses || [])
        .filter((course) => !enrolledCourseIds.has(course.id))
        .slice(0, 4);

      setAvailableCourses(available || []);
    } catch (err: any) {
      console.error("Error fetching available courses:", err);
      const isSchemaError =
        err.message.includes("schema cache") ||
        err.message.includes("could not find the table");
      const errorMessage = isSchemaError
        ? "Unable to load data. Please refresh. If the problem persists, contact support."
        : "Unable to load available courses.";
      setCoursesError(errorMessage);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const fetchEnrolledCoursesCount = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { count, error } = await supabase
        .from("enrollments")
        .select("*", { count: "exact", head: true })
        .eq("student_id", user.id);

      if (error) throw error;

      setEnrolledCoursesCount(count || 0);
    } catch (err: any) {
      console.error("Error fetching enrolled courses count:", err);
      toast({
        title: "Error",
        description: "Could not load course count.",
        variant: "destructive",
      });
    }
  };

  const fetchAllDashboardData = async () => {
    setLoadingCourses(true);
    setCoursesError(null);
    await Promise.all([
      fetchGradeStats(),
      fetchEnrolledCourses(),
      fetchAvailableCourses(),
      fetchEnrolledCoursesCount(),
    ]);
    setLoadingCourses(false);
  };

  useEffect(() => {
    fetchAllDashboardData();
  }, []);
=======
import { GraduationCap, BookOpen, FileText, Trophy, Bell } from "lucide-react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";

const StudentDashboard = () => {
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });
  }, []);

  const { data: enrollments = [] } = useQuery({
    queryKey: ['student-enrollments', session?.user?.id],
    queryFn: async () => {
      if (!session?.user?.id) return [];
      const { data, error } = await supabase
        .from('enrollments')
        .select('*, courses(*)')
        .eq('student_id', session.user.id);
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!session?.user?.id,
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications', session?.user?.id],
    queryFn: async () => {
      if (!session?.user?.id) return [];
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', session.user.id)
        .eq('is_read', false)
        .order('created_at', { ascending: false })
        .limit(5);
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!session?.user?.id,
  });
>>>>>>> 4bf0dd9b78819883adc79f7c0bf9c00b2f718655

  return (
    <div className="min-h-screen bg-background">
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
<<<<<<< HEAD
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
                onClick={() => navigate("/student/grades")}>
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
=======
              <Link to="/student/courses"><Button variant="ghost" size="sm">My Courses</Button></Link>
              <div className="relative">
                <Button variant="ghost" size="icon">
                  <Bell className="h-5 w-5" />
                </Button>
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-destructive text-xs flex items-center justify-center text-white">
                    {notifications.length}
                  </span>
                )}
              </div>
>>>>>>> 4bf0dd9b78819883adc79f7c0bf9c00b2f718655
            </div>
          </div>
        </div>
      </nav>

      <div className="container mx-auto px-4 py-8 space-y-8">
<<<<<<< HEAD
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
              Continue your learning journey
            </p>
          </div>

          {/* Streak Card */}
          {/* Placeholder for future implementation */}
          <Card className="p-6 bg-gradient-to-br from-primary/20 to-primary/5 border-primary/30">
            <div className="flex items-center gap-4">
              <Flame className="h-12 w-12 text-primary animate-pulse" />
              <div>
                <div className="text-3xl font-bold text-primary">12</div>
                <div className="text-sm text-muted-foreground">Day Streak</div>
              </div>
            </div>
          </Card>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-6 bg-card border-border hover:border-primary/40 transition-all">
=======
        <div>
          <h1 className="text-4xl font-bold mb-2">My Learning Dashboard 👋</h1>
          <p className="text-muted-foreground">Continue your learning journey</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-6 bg-card border-border">
>>>>>>> 4bf0dd9b78819883adc79f7c0bf9c00b2f718655
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <BookOpen className="h-6 w-6 text-primary" />
              </div>
              <div>
<<<<<<< HEAD
                {loadingCourses ? (
                  <Skeleton className="h-8 w-10 mb-1" />
                ) : (
                  <div className="text-2xl font-bold">
                    {enrolledCoursesCount}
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
                <TrendingUp className="h-6 w-6 text-primary" />
              </div>
              <div>
                {loadingGrades ? (
                  <Skeleton className="h-8 w-16 mb-2" />
                ) : (
                  <div className="text-2xl font-bold">
                    {gradeStats
                      ? `${gradeStats.averageScore.toFixed(0)}%`
                      : "92%"}
                  </div>
                )}
                <div className="text-sm text-muted-foreground">
                  Average Grade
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
                <div className="text-2xl font-bold">48h</div>
                <div className="text-sm text-muted-foreground">
                  Learning Time
                </div>
=======
                <div className="text-2xl font-bold">{enrollments.length}</div>
                <div className="text-sm text-muted-foreground">Enrolled Courses</div>
>>>>>>> 4bf0dd9b78819883adc79f7c0bf9c00b2f718655
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
<<<<<<< HEAD
          <h2 className="text-2xl font-bold">Continue Learning</h2>
          {loadingCourses ? (
            <div className="grid md:grid-cols-2 gap-6">
              <Skeleton className="h-64" />
              <Skeleton className="h-64" />
            </div>
          ) : coursesError ? (
            <Card className="p-8 text-center">
              <p className="text-destructive mb-4">{coursesError}</p>
              <Button onClick={fetchAllDashboardData}>Try Again</Button>
            </Card>
          ) : enrolledCourses.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-muted-foreground mb-4">
                No enrolled courses yet.
              </p>
              <Button onClick={() => navigate("/student/courses")}>
                Browse Courses
              </Button>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              {enrolledCourses.map((course) => (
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
                    onClick={() => navigate(`/student/courses/${course.id}`)}>
                    Continue
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Recommended Courses */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold">Recommended for You</h2>
            <Button
              variant="ghost"
              onClick={() => navigate("/student/courses")}>
              View All
            </Button>
          </div>
          {loadingCourses ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Skeleton className="h-48" />
              <Skeleton className="h-48" />
              <Skeleton className="h-48" />
              <Skeleton className="h-48" />
            </div>
          ) : coursesError ? (
            <Card className="p-8 text-center">
              <p className="text-destructive">{coursesError}</p>
            </Card>
          ) : availableCourses.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-muted-foreground">
                No new courses available at the moment.
              </p>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {availableCourses.map((course) => (
                <Card
                  key={course.id}
                  className="p-4 hover:border-primary/40 transition-all flex flex-col justify-between">
                  <div className="space-y-2">
                    <h3 className="font-semibold line-clamp-2">
                      {course.title}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Created:{" "}
                      {new Date(course.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    className="w-full mt-4"
                    onClick={() => navigate(`/student/courses/${course.id}`)}>
                    Explore Course
                  </Button>
=======
          <h2 className="text-2xl font-bold">My Courses</h2>
          {enrollments.length === 0 ? (
            <Card className="p-12 text-center bg-card border-border">
              <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No courses yet</h3>
              <p className="text-muted-foreground mb-4">Enroll in a course to get started</p>
              <Link to="/student/courses/browse">
                <Button>Browse Courses</Button>
              </Link>
            </Card>
          ) : (
            <div className="grid md:grid-cols-3 gap-6">
              {enrollments.map((enrollment: any) => (
                <Card key={enrollment.id} className="p-6 bg-card border-border">
                  <h3 className="font-semibold text-lg mb-2">{enrollment.courses.title}</h3>
                  <p className="text-sm text-muted-foreground mb-4">{enrollment.courses.description}</p>
                  <Link to={`/student/courses/${enrollment.courses.id}`}>
                    <Button size="sm" className="w-full">View Course</Button>
                  </Link>
>>>>>>> 4bf0dd9b78819883adc79f7c0bf9c00b2f718655
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;
