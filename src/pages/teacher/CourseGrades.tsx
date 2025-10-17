import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  GraduationCap,
  ArrowLeft,
  Users,
  Trophy,
  TrendingUp,
  FileDown,
  Download,
  LogOut,
  User,
  BookOpen,
  Target,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Database } from "@/integrations/supabase/types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useProfile } from "@/hooks/useProfile";
import { getInitials } from "@/lib/string";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface StudentGradeData {
  student_id: string;
  student_name: string;
  student_email: string;
  total_points_earned: number;
  total_points_possible: number;
  average_percentage: number;
  graded_count: number;
  pending_count: number;
}

interface GradeDistributionData {
  range: string;
  count: number;
}

const CourseGrades: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const courseId = id;
  const { toast } = useToast();
  const { profile } = useProfile();

  const [course, setCourse] = useState<
    Database["public"]["Tables"]["courses"]["Row"] | null
  >(null);
  const [studentGrades, setStudentGrades] = useState<StudentGradeData[]>([]);
  const [sortBy, setSortBy] = useState<"name" | "average" | "graded">("name");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await supabase.auth.signOut();
      navigate("/auth/login");
    } catch (error) {
      console.error("Error logging out:", error);
      toast({
        title: "Error",
        description: "Failed to log out. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const fetchCourseGrades = async () => {
    if (!courseId) {
      toast({
        title: "Error",
        description: "Course ID is required",
        variant: "destructive",
      });
      navigate("/teacher/courses");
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
          title: "Authentication Error",
          description: "Please log in again",
          variant: "destructive",
        });
        navigate("/auth/login");
        return;
      }

      const { data: courseData, error: courseError } = await supabase
        .from("courses")
        .select("*")
        .eq("id", courseId)
        .single();

      if (courseError || !courseData) {
        toast({
          title: "Course Not Found",
          description: "The requested course could not be found",
          variant: "destructive",
        });
        navigate("/teacher/courses");
        return;
      }

      if (courseData.teacher_id !== user.id) {
        toast({
          title: "Unauthorized",
          description:
            "You do not have permission to view grades for this course",
          variant: "destructive",
        });
        navigate("/teacher/courses");
        return;
      }

      setCourse(courseData);

      const { data: gradesData, error: gradesError } = await supabase.rpc(
        "calculate_course_grades",
        {
          p_course_id: courseId,
        }
      );

      if (gradesError) {
        throw gradesError;
      }

      setStudentGrades(gradesData || []);
    } catch (err) {
      console.error("Error fetching course grades:", err);
      setError("Failed to load course grades. Please try again.");
      toast({
        title: "Error",
        description: "Failed to load course grades",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourseGrades();
  }, [courseId, navigate, toast]);

  const sortedStudentGrades = React.useMemo(() => {
    return [...studentGrades].sort((a, b) => {
      let aValue: string | number;
      let bValue: string | number;

      switch (sortBy) {
        case "name":
          aValue = a.student_name.toLowerCase();
          bValue = b.student_name.toLowerCase();
          break;
        case "average":
          aValue = a.average_percentage;
          bValue = b.average_percentage;
          break;
        case "graded":
          aValue = a.graded_count;
          bValue = b.graded_count;
          break;
        default:
          return 0;
      }

      if (typeof aValue === "string" && typeof bValue === "string") {
        return sortOrder === "asc"
          ? aValue.localeCompare(bValue)
          : bValue.localeCompare(aValue);
      }

      if (typeof aValue === "number" && typeof bValue === "number") {
        return sortOrder === "asc" ? aValue - bValue : bValue - aValue;
      }

      return 0;
    });
  }, [studentGrades, sortBy, sortOrder]);

  const getGradeDistributionData = (): GradeDistributionData[] => {
    const ranges = [
      { min: 0, max: 20, label: "0-20%" },
      { min: 21, max: 40, label: "21-40%" },
      { min: 41, max: 60, label: "41-60%" },
      { min: 61, max: 80, label: "61-80%" },
      { min: 81, max: 100, label: "81-100%" },
    ];

    return ranges.map((range) => ({
      range: range.label,
      count: studentGrades.filter(
        (student) =>
          student.average_percentage >= range.min &&
          student.average_percentage <= range.max
      ).length,
    }));
  };

  const handleExportPDF = () => {
    if (!course || studentGrades.length === 0) return;

    try {
      const doc = new jsPDF();

      // Title
      doc.setFontSize(18);
      doc.text("Course Grade Report", 14, 20);

      // Course info
      doc.setFontSize(12);
      doc.text(`Course: ${course.title}`, 14, 35);
      doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 45);
      doc.text(`Total Students: ${studentGrades.length}`, 14, 55);

      // Summary stats
      const classAverage =
        studentGrades.reduce((sum, s) => sum + s.average_percentage, 0) /
        studentGrades.length;
      const highestGrade = Math.max(
        ...studentGrades.map((s) => s.average_percentage)
      );
      const lowestGrade = Math.min(
        ...studentGrades.map((s) => s.average_percentage)
      );

      doc.text(`Class Average: ${classAverage.toFixed(1)}%`, 14, 70);
      doc.text(`Highest Grade: ${highestGrade.toFixed(1)}%`, 14, 80);
      doc.text(`Lowest Grade: ${lowestGrade.toFixed(1)}%`, 14, 90);

      // Table
      autoTable(doc, {
        head: [
          [
            "Student Name",
            "Email",
            "Points Earned",
            "Points Possible",
            "Average %",
            "Graded",
            "Pending",
          ],
        ],
        body: sortedStudentGrades.map((student) => [
          student.student_name,
          student.student_email,
          `${student.total_points_earned}`,
          `${student.total_points_possible}`,
          `${student.average_percentage.toFixed(1)}%`,
          `${student.graded_count}`,
          `${student.pending_count}`,
        ]),
        startY: 100,
      });

      // Save
      doc.save(
        `course-${course.title.replace(/\s+/g, "-")}-grades-${
          new Date().toISOString().split("T")[0]
        }.pdf`
      );

      toast({
        title: "Success",
        description: "Grade report exported successfully",
      });
    } catch (error) {
      console.error("Error exporting PDF:", error);
      toast({
        title: "Error",
        description: "Failed to export PDF report",
        variant: "destructive",
      });
    }
  };

  const handleExportCSV = () => {
    if (!course || studentGrades.length === 0) return;

    try {
      const csvEscape = (value: string | null | undefined) => {
        if (value === null || value === undefined) return "";
        const stringValue = String(value);
        // Wrap in quotes and escape internal quotes by doubling them
        return `"${stringValue.replace(/"/g, '""')}"`;
      };

      const csvHeader =
        "Student Name,Email,Points Earned,Points Possible,Average %,Graded Assignments,Pending Assignments\n";
      const csvRows = sortedStudentGrades
        .map((student) =>
          [
            csvEscape(student.student_name),
            csvEscape(student.student_email),
            student.total_points_earned,
            student.total_points_possible,
            student.average_percentage.toFixed(1),
            student.graded_count,
            student.pending_count,
          ].join(",")
        )
        .join("\n");

      const csvContent = csvHeader + csvRows;
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `course-${course.title.replace(/\s+/g, "-")}-grades-${
        new Date().toISOString().split("T")[0]
      }.csv`;
      link.click();

      toast({
        title: "Success",
        description: "Grade report exported successfully",
      });
    } catch (error) {
      console.error("Error exporting CSV:", error);
      toast({
        title: "Error",
        description: "Failed to export CSV report",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8 space-y-8">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-32" />
        </div>
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card className="max-w-md mx-auto">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <p className="text-destructive">{error}</p>
              <Button onClick={fetchCourseGrades}>Try Again</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card className="max-w-md mx-auto">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <Users className="h-12 w-12 mx-auto text-muted-foreground" />
              <p className="text-muted-foreground">Course not found</p>
              <Button onClick={() => navigate("/teacher/courses")}>
                Back to Courses
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const classAverage =
    studentGrades.length > 0
      ? studentGrades.reduce((sum, s) => sum + s.average_percentage, 0) /
        studentGrades.length
      : 0;
  const studentsWithGrades = studentGrades.filter(
    (s) => s.graded_count > 0
  ).length;
  const highestGrade =
    studentGrades.length > 0
      ? Math.max(...studentGrades.map((s) => s.average_percentage))
      : 0;
  const lowestGrade =
    studentGrades.length > 0
      ? Math.min(...studentGrades.map((s) => s.average_percentage))
      : 0;

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      {/* Navigation Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/teacher/dashboard")}>
            <GraduationCap className="h-4 w-4 mr-2" />
            Dashboard
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/teacher/dashboard")}>
            <BookOpen className="h-4 w-4 mr-2" />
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
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm">
              <User className="h-4 w-4 mr-2" />
              {profile?.full_name || "Profile"}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center text-primary-foreground text-sm font-medium">
                  {getInitials(profile?.full_name || "")}
                </div>
                <div>
                  <p className="font-medium">{profile?.full_name}</p>
                  <p className="text-sm text-muted-foreground">
                    {profile?.email}
                  </p>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} disabled={isLoggingOut}>
              <LogOut className="h-4 w-4 mr-2" />
              {isLoggingOut ? "Logging out..." : "Logout"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Header */}
      <div className="space-y-4">
        <div className="flex items-center space-x-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/teacher/courses/${course.id}`)}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Course
          </Button>
        </div>
        <div>
          <h1 className="text-4xl font-bold">{course.title}</h1>
          <p className="text-muted-foreground">Student Grades</p>
        </div>
      </div>

      {/* Summary Statistics */}
      <Card className="bg-gradient-to-br from-primary/20 to-primary/5 border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Trophy className="h-5 w-5" />
            <span>Class Overview</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-primary">
                {classAverage.toFixed(1)}%
              </div>
              <div className="text-sm text-muted-foreground">Class Average</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold">{studentGrades.length}</div>
              <div className="text-sm text-muted-foreground">
                Total Students
              </div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold">{studentsWithGrades}</div>
              <div className="text-sm text-muted-foreground">
                Students with Grades
              </div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold">
                {highestGrade.toFixed(1)}%
              </div>
              <div className="text-sm text-muted-foreground">Highest Grade</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Export Buttons */}
      <div className="flex justify-end space-x-4">
        <Button
          variant="hero"
          onClick={handleExportPDF}
          disabled={studentGrades.length === 0}>
          <FileDown className="h-4 w-4 mr-2" />
          Export to PDF
        </Button>
        <Button
          variant="outline"
          onClick={handleExportCSV}
          disabled={studentGrades.length === 0}>
          <Download className="h-4 w-4 mr-2" />
          Export to CSV
        </Button>
      </div>

      {/* Grade Distribution */}
      {studentGrades.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Grade Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={{
                count: {
                  label: "Students",
                  color: "hsl(var(--primary))",
                },
              }}
              className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={getGradeDistributionData()}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="range" />
                  <YAxis
                    label={{
                      value: "Number of Students",
                      angle: -90,
                      position: "insideLeft",
                    }}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="count" fill="var(--color-count)" />
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          </CardContent>
        </Card>
      )}

      {/* Sorting Controls */}
      <div className="flex items-center space-x-4">
        <div className="flex items-center space-x-2">
          <span className="text-sm font-medium">Sort by:</span>
          <Select
            value={sortBy}
            onValueChange={(value: "name" | "average" | "graded") =>
              setSortBy(value)
            }>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Student Name</SelectItem>
              <SelectItem value="average">Average Grade</SelectItem>
              <SelectItem value="graded">Graded Assignments</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center space-x-2">
          <span className="text-sm font-medium">Order:</span>
          <Select
            value={sortOrder}
            onValueChange={(value: "asc" | "desc") => setSortOrder(value)}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="asc">Ascending</SelectItem>
              <SelectItem value="desc">Descending</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Student Grades Table */}
      <Card>
        <CardHeader>
          <CardTitle>Student Grades</CardTitle>
        </CardHeader>
        <CardContent>
          {studentGrades.length === 0 ? (
            <div className="text-center py-8">
              <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                No students enrolled in this course yet
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Points</TableHead>
                  <TableHead>Average</TableHead>
                  <TableHead>Graded</TableHead>
                  <TableHead>Pending</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedStudentGrades.map((student) => (
                  <TableRow
                    key={student.student_id}
                    className="hover:bg-accent transition-colors">
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center text-primary-foreground text-sm font-medium">
                          {student.student_name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")
                            .toUpperCase()}
                        </div>
                        <span className="font-medium">
                          {student.student_name}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>{student.student_email}</TableCell>
                    <TableCell>
                      {student.total_points_earned}/
                      {student.total_points_possible}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          student.average_percentage >= 90
                            ? "default"
                            : student.average_percentage >= 70
                            ? "secondary"
                            : "destructive"
                        }>
                        {student.average_percentage.toFixed(1)}%
                      </Badge>
                    </TableCell>
                    <TableCell>{student.graded_count}</TableCell>
                    <TableCell>{student.pending_count}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm">
                        View Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default CourseGrades;
