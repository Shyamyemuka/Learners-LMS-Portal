import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  GraduationCap,
  TrendingUp,
  Users,
  BookOpen,
  FileText,
  Award,
  Target,
  LogOut,
  User,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Database } from "@/integrations/supabase/types";
import { useProfile } from "@/hooks/useProfile";
import { getInitials } from "@/lib/string";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface CourseAnalytics {
  course_id: string;
  course_title: string;
  total_students: number;
  total_assignments: number;
  total_submissions: number;
  average_grade: number;
  completion_rate: number;
}

interface AssignmentPerformance {
  assignment_id: string;
  assignment_title: string;
  submission_count: number;
  average_score: number;
  completion_percentage: number;
}

interface GradeDistribution {
  range: string;
  count: number;
}

interface StudentEngagement {
  date: string;
  submissions: number;
  enrollments: number;
}

interface OverallStats {
  total_courses: number;
  total_students: number;
  total_assignments: number;
  total_submissions: number;
  average_completion_rate: number;
  average_grade: number;
}

const Analytics = () => {
  const [overallStats, setOverallStats] = useState<OverallStats | null>(null);
  const [courseAnalytics, setCourseAnalytics] = useState<CourseAnalytics[]>([]);
  const [courses, setCourses] = useState<
    Database["public"]["Tables"]["courses"]["Row"][]
  >([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>("all");
  const [assignmentPerformance, setAssignmentPerformance] = useState<
    AssignmentPerformance[]
  >([]);
  const [gradeDistribution, setGradeDistribution] = useState<
    GradeDistribution[]
  >([]);
  const [engagementTrend, setEngagementTrend] = useState<StudentEngagement[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [timeRange, setTimeRange] = useState<
    "7days" | "30days" | "90days" | "all"
  >("30days");
  const [assignmentDisplayCount, setAssignmentDisplayCount] = useState<
    "top10" | "all"
  >("top10");
  const navigate = useNavigate();
  const { toast } = useToast();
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

  const fetchAllAnalytics = async (
    courseFilterId: string = "all",
    timeFilter: string = "30days",
    assignmentCount: "top10" | "all" = "top10"
  ) => {
    setLoading(true);
    setError(null);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (profile && profile.role !== "teacher") {
        navigate("/student/dashboard"); // Or a generic unauthorized page
        return;
      }
      if (profile && profile.role !== "teacher") {
        navigate("/student/dashboard"); // Or a generic unauthorized page
        return;
      }
      if (!user) {
        navigate("/auth/login");
        return;
      }

      // Fetch all courses for the filter dropdown
      const { data: teacherCourses, error: coursesError } = await supabase
        .from("courses")
        .select("id, title")
        .eq("teacher_id", user.id);

      if (coursesError) throw coursesError;
      setCourses(teacherCourses || []);

      const courseIds = teacherCourses.map((c) => c.id);
      if (courseIds.length === 0) {
        setLoading(false);
        return;
      }

      let useFallback = false;
      try {
        const { data, error: rpcError } = await supabase.rpc(
          "get_teacher_analytics",
          {
            p_teacher_id: user.id,
            p_course_id: courseFilterId === "all" ? null : courseFilterId,
            p_time_range: timeFilter,
          }
        );

        if (rpcError) {
          if (
            rpcError.message.includes(
              "function get_teacher_analytics does not exist"
            )
          ) {
            useFallback = true;
          } else {
            throw rpcError;
          }
        }

        if (data && !useFallback) {
          // Validate RPC response shape
          if (
            !("overall_stats" in data) ||
            !("course_analytics" in data) ||
            !("assignment_performance" in data) ||
            !("grade_distribution" in data) ||
            !("engagement_trend" in data)
          ) {
            toast({
              title: "Info",
              description:
                "Analytics data format is outdated. Falling back to local calculation.",
              variant: "default",
            });
            useFallback = true;
          } else {
            setOverallStats(data.overall_stats);
            setCourseAnalytics(data.course_analytics);
            setAssignmentPerformance(data.assignment_performance);
            setGradeDistribution(data.grade_distribution);
            setEngagementTrend(
              Array.isArray(data.engagement_trend)
                ? data.engagement_trend.map((d: any) => ({
                    ...d,
                    date: new Date(d.date).toLocaleDateString(),
                  }))
                : []
            );
          }
        }
      } catch (rpcError: any) {
        if (
          rpcError.message.includes(
            "function get_teacher_analytics does not exist"
          )
        ) {
          useFallback = true;
        } else {
          throw rpcError;
        }
      }

      if (useFallback) {
        // Fallback: Client-side data aggregation
        const filteredCourseIds =
          courseFilterId === "all" ? courseIds : [courseFilterId];

        const { data: enrollments } = await supabase
          .from("enrollments")
          .select("student_id, course_id, enrolled_at")
          .in("course_id", filteredCourseIds);
        const { data: assignments } = await supabase
          .from("assignments")
          .select("id, course_id, max_points")
          .in("course_id", filteredCourseIds);
        const assignmentIds = assignments?.map((a) => a.id) || [];
        const assignmentMap = new Map(assignments?.map((a) => [a.id, a]) || []);

        const { data: submissions } = await supabase
          .from("submissions")
          .select("id, assignment_id, student_id, submitted_at")
          .in("assignment_id", assignmentIds);
        const submissionMap = new Map(submissions?.map((s) => [s.id, s]) || []);

        const submissionIds = submissions?.map((s) => s.id) || [];
        const { data: grades } = await supabase
          .from("grades")
          .select("submission_id, points")
          .in("submission_id", submissionIds);

        const gradePercentages =
          grades
            ?.map((grade) => {
              const submission = submissionMap.get(grade.submission_id);
              if (!submission) return null;
              const assignment = assignmentMap.get(submission.assignment_id);
              if (!assignment || !assignment.max_points) return null;
              return (grade.points / assignment.max_points) * 100;
            })
            .filter((p) => p !== null) ?? [];

        // Overall Stats
        const totalStudents = new Set(enrollments?.map((e) => e.student_id))
          .size;
        const totalAssignments = assignments?.length || 0;
        const totalSubmissions = submissions?.length || 0;
        const averageGrade =
          gradePercentages.length > 0
            ? gradePercentages.reduce((sum, p) => sum + p!, 0) /
              gradePercentages.length
            : 0;

        setOverallStats({
          total_courses: courseIds.length,
          total_students: totalStudents,
          total_assignments: totalAssignments,
          total_submissions: totalSubmissions,
          average_completion_rate:
            (totalSubmissions / (totalStudents * totalAssignments || 1)) * 100,
          average_grade: averageGrade,
        });

        // Course Analytics
        const courseAnalyticsData: CourseAnalytics[] = teacherCourses
          .map((course) => ({
            course_id: course.id,
            course_title: course.title,
            total_students: new Set(
              enrollments
                ?.filter((e) => e.course_id === course.id)
                .map((e) => e.student_id)
            ).size,
            total_assignments:
              assignments?.filter((a) => a.course_id === course.id).length || 0,
            total_submissions:
              submissions?.filter(
                (s) =>
                  assignmentMap.get(s.assignment_id)?.course_id === course.id
              ).length || 0,
            average_grade: 0, // will calculate below
            completion_rate: 0, // will calculate below
          }))
          .map((courseStat) => {
            const courseGradePercentages =
              grades
                ?.map((g) => {
                  const sub = submissionMap.get(g.submission_id);
                  if (!sub) return null;
                  const assignment = assignmentMap.get(sub.assignment_id);
                  if (
                    !assignment ||
                    assignment.course_id !== courseStat.course_id ||
                    !assignment.max_points
                  )
                    return null;
                  return (g.points / assignment.max_points) * 100;
                })
                .filter((p) => p !== null) ?? [];

            const avgGrade =
              courseGradePercentages.length > 0
                ? courseGradePercentages.reduce((sum, p) => sum! + p!, 0)! /
                  courseGradePercentages.length
                : 0;

            return {
              ...courseStat,
              average_grade: avgGrade,
              completion_rate:
                (courseStat.total_submissions /
                  (courseStat.total_students * courseStat.total_assignments ||
                    1)) *
                100,
            };
          })
          .sort((a, b) => b.completion_rate - a.completion_rate);
        setCourseAnalytics(courseAnalyticsData);

        // Assignment Performance
        let assignmentQuery = supabase
          .from("assignments")
          .select("id, title, max_points, course_id");

        if (courseFilterId !== "all") {
          assignmentQuery = assignmentQuery.eq("course_id", courseFilterId);
        } else {
          assignmentQuery = assignmentQuery.in("course_id", courseIds);
        }

        if (assignmentCount === "top10") {
          assignmentQuery = assignmentQuery.limit(10);
        }

        const { data: assignmentPerfAssignments } = await assignmentQuery;

        const assignmentPerformanceData: AssignmentPerformance[] = (
          assignmentPerfAssignments || []
        )
          .map((assignment) => {
            const submissionCount =
              submissions?.filter((s) => s.assignment_id === assignment.id)
                .length || 0;
            const assignmentGrades =
              grades?.filter(
                (g) =>
                  submissionMap.get(g.submission_id)?.assignment_id ===
                  assignment.id
              ) || [];
            const avgScore =
              assignment.max_points > 0 && assignmentGrades.length > 0
                ? (assignmentGrades.reduce((sum, g) => sum + g.points, 0) /
                    assignmentGrades.length /
                    assignment.max_points) *
                  100
                : 0;
            const studentsForCourse = new Set(
              enrollments
                ?.filter((e) => e.course_id === assignment.course_id)
                .map((e) => e.student_id)
            ).size;
            return {
              assignment_id: assignment.id,
              assignment_title: assignment.title,
              submission_count: submissionCount,
              average_score: avgScore,
              completion_percentage:
                (submissionCount / (studentsForCourse || 1)) * 100,
            };
          })
          .sort((a, b) => b.average_score - a.average_score);
        setAssignmentPerformance(assignmentPerformanceData);

        // Grade Distribution
        const gradeDistributionData: GradeDistribution[] = [
          { range: "90-100", count: 0 },
          { range: "80-89", count: 0 },
          { range: "70-79", count: 0 },
          { range: "60-69", count: 0 },
          { range: "0-59", count: 0 },
        ];
        const gradesForDist =
          courseFilterId === "all"
            ? grades
            : grades?.filter((g) => {
                const sub = submissionMap.get(g.submission_id);
                return (
                  sub &&
                  assignmentMap.get(sub.assignment_id)?.course_id ===
                    courseFilterId
                );
              });

        gradesForDist?.forEach((grade) => {
          const submission = submissionMap.get(grade.submission_id);
          if (!submission) return;
          const assignment = assignmentMap.get(submission.assignment_id);
          if (assignment && assignment.max_points > 0) {
            const percentage = (grade.points / assignment.max_points) * 100;
            if (percentage >= 90) gradeDistributionData[0].count++;
            else if (percentage >= 80) gradeDistributionData[1].count++;
            else if (percentage >= 70) gradeDistributionData[2].count++;
            else if (percentage >= 60) gradeDistributionData[3].count++;
            else gradeDistributionData[4].count++;
          }
        });
        setGradeDistribution(gradeDistributionData);

        // Engagement Trend
        // This is a simplified version for fallback
        let startDate: Date | null = null;
        if (timeFilter !== "all") {
          startDate = new Date();
          const days =
            timeFilter === "7days" ? 7 : timeFilter === "30days" ? 30 : 90;
          startDate.setDate(startDate.getDate() - days);
        }

        const engagementData: Record<
          string,
          { submissions: number; enrollments: number }
        > = {};
        const filteredSubmissions = startDate
          ? submissions?.filter((s) => new Date(s.submitted_at!) >= startDate!)
          : submissions;
        const filteredEnrollments = startDate
          ? enrollments?.filter((e) => new Date(e.enrolled_at!) >= startDate!)
          : enrollments;

        filteredSubmissions?.forEach((s) => {
          const date = new Date(s.submitted_at!).toLocaleDateString();
          if (!engagementData[date])
            engagementData[date] = { submissions: 0, enrollments: 0 };
          engagementData[date].submissions++;
        });
        filteredEnrollments?.forEach((e) => {
          const date = new Date(e.enrolled_at!).toLocaleDateString();
          if (!engagementData[date])
            engagementData[date] = { submissions: 0, enrollments: 0 };
          engagementData[date].enrollments++;
        });
        setEngagementTrend(
          Object.entries(engagementData).map(([date, data]) => ({
            date,
            ...data,
          }))
        );
      }
    } catch (err: any) {
      const isSchemaError =
        err.message.includes("schema cache") ||
        err.message.includes("could not find the table");
      const errorMessage = isSchemaError
        ? "Unable to load analytics data. Please refresh the page. If the problem persists, contact support."
        : "An unexpected error occurred while fetching analytics.";
      setError(errorMessage);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllAnalytics(selectedCourseId, timeRange, assignmentDisplayCount);
  }, [selectedCourseId, timeRange, assignmentDisplayCount, profile]);

  const chartConfig = {
    submissions: { label: "Submissions", color: "hsl(var(--primary))" },
    enrollments: { label: "New Enrollments", color: "hsl(var(--secondary))" },
    averageScore: { label: "Avg Score", color: "hsl(var(--primary))" },
    completion_percentage: {
      label: "Completion Rate",
      color: "hsl(var(--secondary))",
    },
    count: { label: "Students", color: "hsl(var(--primary))" },
  };

  const renderOverallStats = () => {
    if (loading) {
      return Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} className="h-32" />
      ));
    }
    if (!overallStats) {
      return (
        <p className="text-muted-foreground col-span-6 text-center py-10">
          No overall statistics to display.
        </p>
      );
    }
    const stats = [
      {
        icon: BookOpen,
        label: "Total Courses",
        value: overallStats.total_courses,
      },
      {
        icon: Users,
        label: "Total Students",
        value: overallStats.total_students,
      },
      {
        icon: FileText,
        label: "Total Assignments",
        value: overallStats.total_assignments,
      },
      {
        icon: Target,
        label: "Total Submissions",
        value: overallStats.total_submissions,
      },
      {
        icon: TrendingUp,
        label: "Avg. Completion",
        value: `${overallStats.average_completion_rate.toFixed(1)}%`,
      },
      {
        icon: Award,
        label: "Average Grade",
        value: `${overallStats.average_grade.toFixed(1)}%`,
      },
    ];
    return stats.map((stat) => (
      <Card key={stat.label}>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
          <stat.icon className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stat.value}</div>
        </CardContent>
      </Card>
    ));
  };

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
              <Button variant="default" size="sm">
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
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold">Analytics Dashboard</h1>
            <p className="text-muted-foreground">
              Insights into your courses and student performance
            </p>
          </div>
          <div className="flex gap-4">
            <Select
              value={selectedCourseId}
              onValueChange={setSelectedCourseId}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Courses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Courses</SelectItem>
                {courses.map((course) => (
                  <SelectItem key={course.id} value={course.id}>
                    {course.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={timeRange}
              onValueChange={(value) => setTimeRange(value as any)}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Time Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7days">Last 7 Days</SelectItem>
                <SelectItem value="30days">Last 30 Days</SelectItem>
                <SelectItem value="90days">Last 90 Days</SelectItem>
                <SelectItem value="all">All Time</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {error && (
          <Card className="p-12 text-center">
            <h2 className="text-2xl font-bold mb-2">Error Loading Analytics</h2>
            <p className="text-muted-foreground mb-6">{error}</p>
            <Button
              variant="hero"
              onClick={() => fetchAllAnalytics(selectedCourseId, timeRange)}>
              Try Again
            </Button>
          </Card>
        )}

        {!error && (
          <>
            <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
              {renderOverallStats()}
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
              <Card className="lg:col-span-4">
                <CardHeader>
                  <CardTitle>Course Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <Skeleton className="h-64" />
                  ) : courseAnalytics.length > 0 ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Course</TableHead>
                          <TableHead>Students</TableHead>
                          <TableHead>Assignments</TableHead>
                          <TableHead>Submissions</TableHead>
                          <TableHead>Avg. Grade</TableHead>
                          <TableHead>Completion</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {courseAnalytics.map((c) => (
                          <TableRow
                            key={c.course_id}
                            className="cursor-pointer"
                            onClick={() =>
                              navigate(`/teacher/courses/${c.course_id}`)
                            }>
                            <TableCell className="font-medium">
                              {c.course_title}
                            </TableCell>
                            <TableCell>{c.total_students}</TableCell>
                            <TableCell>{c.total_assignments}</TableCell>
                            <TableCell>{c.total_submissions}</TableCell>
                            <TableCell>{c.average_grade.toFixed(1)}%</TableCell>
                            <TableCell>
                              {c.completion_rate.toFixed(1)}%
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="text-muted-foreground text-center py-10">
                      No course data available.
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-3">
                <CardHeader>
                  <CardTitle>Grade Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <Skeleton className="h-64" />
                  ) : gradeDistribution.length > 0 ? (
                    <ChartContainer config={chartConfig} className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={gradeDistribution}>
                          <CartesianGrid vertical={false} />
                          <XAxis
                            dataKey="range"
                            tickLine={false}
                            axisLine={false}
                          />
                          <YAxis />
                          <ChartTooltip content={<ChartTooltipContent />} />
                          <Bar
                            dataKey="count"
                            fill="var(--color-count)"
                            radius={4}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </ChartContainer>
                  ) : (
                    <p className="text-muted-foreground text-center py-10">
                      No grade data available.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Student Engagement Trend</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <Skeleton className="h-72" />
                ) : engagementTrend.length > 0 ? (
                  <ChartContainer config={chartConfig} className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={engagementTrend}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="submissions"
                          stroke="var(--color-submissions)"
                        />
                        <Line
                          type="monotone"
                          dataKey="enrollments"
                          stroke="var(--color-enrollments)"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                ) : (
                  <p className="text-muted-foreground text-center py-10">
                    No engagement data for this period.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>
                    {assignmentDisplayCount === "top10"
                      ? "Top 10 Assignment Performance"
                      : "Assignment Performance"}
                  </CardTitle>
                  <Select
                    value={assignmentDisplayCount}
                    onValueChange={(v) =>
                      setAssignmentDisplayCount(v as "top10" | "all")
                    }>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="top10">Top 10</SelectItem>
                      <SelectItem value="all">All</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <Skeleton className="h-72" />
                ) : assignmentPerformance.length > 0 ? (
                  <ChartContainer config={chartConfig} className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={assignmentPerformance}>
                        <CartesianGrid vertical={false} />
                        <XAxis
                          dataKey="assignment_title"
                          tick={{ fontSize: 10 }}
                          angle={-20}
                          textAnchor="end"
                          height={50}
                        />
                        <YAxis />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Bar
                          dataKey="average_score"
                          fill="var(--color-averageScore)"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="completion_percentage"
                          fill="var(--color-completion_percentage)"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                ) : (
                  <p className="text-muted-foreground text-center py-10">
                    No assignment data available.
                  </p>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
};

export default Analytics;
