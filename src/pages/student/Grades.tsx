import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { GraduationCap, Trophy, TrendingUp, Calendar, FileText, BookOpen, LogOut, User, Award, Target, FileDown } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Database } from '@/integrations/supabase/types';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useProfile } from '@/hooks/useProfile';
import { getInitials } from '@/lib/string';

interface GradeWithDetails {
  grade_id: string;
  submission_id: string;
  assignment_id: string;
  assignment_title: string;
  assignment_max_points: number;
  course_id: string;
  course_title: string;
  points: number;
  feedback: string | null;
  graded_at: string | null;
  submitted_at: string | null;
}

interface CourseGradeSummary {
  course_id: string;
  course_title: string;
  total_points_earned: number;
  total_points_possible: number;
  average_percentage: number;
  graded_count: number;
  grades: GradeWithDetails[];
}

interface GradeTrendData {
  date: string;
  percentage: number;
  assignment_title: string;
}

const Grades = () => {
  const [grades, setGrades] = useState<GradeWithDetails[]>([]);
  const [courseGradeSummaries, setCourseGradeSummaries] = useState<CourseGradeSummary[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string | 'all'>('all');
  const [overallAverage, setOverallAverage] = useState<number>(0);
  const [overallGPA, setOverallGPA] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { profile } = useProfile();

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        toast({
          title: 'Error',
          description: 'Failed to log out. Please try again.',
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Logged out',
          description: 'You have been successfully logged out.',
        });
        navigate('/');
      }
    } catch (err) {
      toast({
        title: 'Error',
        description: 'An unexpected error occurred during logout.',
        variant: 'destructive',
      });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleExportPDF = () => {
    if (courseGradeSummaries.length === 0) return;

    try {
      const doc = new jsPDF();

      // Title
      doc.setFontSize(20);
      doc.text('Grade Report', 14, 20);

      // Student info
      doc.setFontSize(12);
      doc.text(`Student: ${profile?.full_name || 'Student'}`, 14, 35);
      doc.text(`Cumulative Average: ${overallAverage.toFixed(1)}%`, 14, 45);
      doc.text(`Overall GPA: ${((overallGPA / 100) * 4.0).toFixed(2)}/4.0`, 14, 55);
      doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 65);

      let yPosition = 80;

      // For each course
      courseGradeSummaries.forEach((course, index) => {
        if (yPosition > 250) { // Add new page if needed
          doc.addPage();
          yPosition = 20;
        }

        // Course header
        doc.setFontSize(14);
        doc.text(course.course_title, 14, yPosition);
        yPosition += 10;

        doc.setFontSize(10);
        doc.text(`Average: ${course.average_percentage.toFixed(1)}%`, 14, yPosition);
        doc.text(`Points: ${course.total_points_earned}/${course.total_points_possible}`, 80, yPosition);
        doc.text(`Graded: ${course.graded_count}`, 140, yPosition);
        yPosition += 10;

        // Table for course grades
        const tableData = course.grades.map(grade => [
          grade.assignment_title,
          `${grade.points}`,
          `${grade.assignment_max_points}`,
          `${((grade.points / grade.assignment_max_points) * 100).toFixed(1)}%`,
          grade.graded_at ? new Date(grade.graded_at).toLocaleDateString() : 'N/A',
          grade.feedback || 'No feedback',
        ]);

        autoTable(doc, {
          head: [['Assignment', 'Points', 'Max Points', 'Percentage', 'Graded Date', 'Feedback']],
          body: tableData,
          startY: yPosition,
          styles: { fontSize: 8 },
          columnStyles: {
            5: { cellWidth: 40 }, // Feedback column narrower
          },
        });

        yPosition = (doc as any).lastAutoTable.finalY + 15;
      });

      // Save
      doc.save(`grade-report-${new Date().toISOString().split('T')[0]}.pdf`);

      toast({
        title: 'Success',
        description: 'Grade report exported successfully',
      });
    } catch (error) {
      console.error('Error exporting PDF:', error);
      toast({
        title: 'Error',
        description: 'Failed to export PDF report',
        variant: 'destructive',
      });
    }
  };

  const handleExportCSV = () => {
    if (courseGradeSummaries.length === 0) return;

    try {
      const csvHeader = 'Course,Assignment,Points,Max Points,Percentage,Graded Date,Feedback\n';
      const csvRows = courseGradeSummaries.flatMap(course =>
        course.grades.map(grade =>
          `"${course.course_title}","${grade.assignment_title}",${grade.points},${grade.assignment_max_points},${((grade.points / grade.assignment_max_points) * 100).toFixed(1)},${grade.graded_at ? new Date(grade.graded_at).toLocaleDateString() : 'N/A'},"${grade.feedback || ''}"`
        )
      ).join('\n');

      const csvContent = csvHeader + csvRows;
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `grade-report-${new Date().toISOString().split('T')[0]}.csv`;
      link.click();

      toast({
        title: 'Success',
        description: 'Grade report exported successfully',
      });
    } catch (error) {
      console.error('Error exporting CSV:', error);
      toast({
        title: 'Error',
        description: 'Failed to export CSV report',
        variant: 'destructive',
      });
    }
  };

  const fetchGrades = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        toast({
          title: 'Authentication Error',
          description: 'Please log in to view your grades.',
          variant: 'destructive',
        });
        navigate('/auth/login');
        return;
      }

      const { data: enrollments, error: enrollmentsError } = await supabase
        .from('enrollments')
        .select('course_id')
        .eq('student_id', user.id);

      if (enrollmentsError) throw enrollmentsError;

      const courseIds = enrollments.map(e => e.course_id);
      if (courseIds.length === 0) {
        setGrades([]);
        setCourseGradeSummaries([]);
        setOverallAverage(0);
        return;
      }

      const { data: courses, error: coursesError } = await supabase
        .from('courses')
        .select('id, title')
        .in('id', courseIds);

      if (coursesError) throw coursesError;

      const { data: assignments, error: assignmentsError } = await supabase
        .from('assignments')
        .select('id, course_id, title, max_points')
        .in('course_id', courseIds);

      if (assignmentsError) throw assignmentsError;

      const assignmentIds = assignments.map(a => a.id);

      const { data: submissions, error: submissionsError } = await supabase
        .from('submissions')
        .select('id, assignment_id, submitted_at')
        .in('assignment_id', assignmentIds)
        .eq('student_id', user.id);

      if (submissionsError) throw submissionsError;

      const submissionById = new Map(submissions.map(s => [s.id, s]));
      const submissionIds = submissions.map(s => s.id);

      const { data: gradesData, error: gradesError } = await supabase
        .from('grades')
        .select('id, submission_id, points, feedback, graded_at')
        .in('submission_id', submissionIds);

      if (gradesError) throw gradesError;

      const courseMap = new Map(courses.map(c => [c.id, c.title]));
      const assignmentMap = new Map(assignments.map(a => [a.id, { title: a.title, max_points: a.max_points, course_id: a.course_id }]));

      const gradesWithDetails: GradeWithDetails[] = gradesData.map(grade => {
        const submission = submissionById.get(grade.submission_id);
        if (!submission) return null;
        const assignment = assignmentMap.get(submission.assignment_id);
        if (!assignment) return null;
        const courseTitle = courseMap.get(assignment.course_id);
        if (!courseTitle) return null;

        return {
          grade_id: grade.id,
          submission_id: grade.submission_id,
          assignment_id: submission.assignment_id,
          assignment_title: assignment.title,
          assignment_max_points: assignment.max_points,
          course_id: assignment.course_id,
          course_title: courseTitle,
          points: grade.points,
          feedback: grade.feedback,
          graded_at: grade.graded_at,
          submitted_at: submission.submitted_at,
        };
      }).filter(Boolean) as GradeWithDetails[];

      setGrades(gradesWithDetails);

      const courseSummaries: CourseGradeSummary[] = [];
      const courseGroups = new Map<string, GradeWithDetails[]>();

      gradesWithDetails.forEach(grade => {
        if (!courseGroups.has(grade.course_id)) {
          courseGroups.set(grade.course_id, []);
        }
        courseGroups.get(grade.course_id)!.push(grade);
      });

      courseGroups.forEach((courseGrades, courseId) => {
        const totalPointsEarned = courseGrades.reduce((sum, g) => sum + g.points, 0);
        const totalPointsPossible = courseGrades.reduce((sum, g) => sum + g.assignment_max_points, 0);
        const averagePercentage = totalPointsPossible > 0 ? (totalPointsEarned / totalPointsPossible) * 100 : 0;

        courseSummaries.push({
          course_id: courseId,
          course_title: courseGrades[0].course_title,
          total_points_earned: totalPointsEarned,
          total_points_possible: totalPointsPossible,
          average_percentage: averagePercentage,
          graded_count: courseGrades.length,
          grades: courseGrades,
        });
      });

      setCourseGradeSummaries(courseSummaries);

      const totalEarned = gradesWithDetails.reduce((sum, g) => sum + g.points, 0);
      const totalPossible = gradesWithDetails.reduce((sum, g) => sum + g.assignment_max_points, 0);
      const weightedPct = totalPossible > 0 ? (totalEarned / totalPossible) * 100 : 0;

      // Calculate GPA using RPC function
      try {
        const { data: gpaData, error: gpaError } = await supabase.rpc('calculate_student_gpa', {
          p_student_id: user.id,
        });
        if (!gpaError && gpaData && gpaData.length > 0) {
          setOverallGPA(gpaData[0].overall_gpa);
          setOverallAverage(gpaData[0].overall_gpa); // Use weighted average from RPC
        } else {
          if (gpaError) console.warn('RPC calculate_student_gpa failed:', gpaError.message);
          setOverallGPA(weightedPct); // Fallback to locally calculated weighted percentage
          setOverallAverage(weightedPct);
        }
      } catch (gpaErr) {
        console.warn('Failed to calculate GPA:', gpaErr);
        setOverallGPA(weightedPct); // Fallback to locally calculated weighted percentage
        setOverallAverage(weightedPct);
      }

    } catch (err) {
      console.error('Error fetching grades:', err);
      setError('Failed to load grades. Please try again.');
      toast({
        title: 'Error',
        description: 'Failed to load grades. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGrades();
  }, []);

  const trendData = useMemo(() => {
    const filteredGrades = selectedCourseId === 'all'
      ? grades
      : grades.filter(g => g.course_id === selectedCourseId);

    return filteredGrades
      .filter(g => g.graded_at)
      .sort((a, b) => new Date(a.graded_at!).getTime() - new Date(b.graded_at!).getTime())
      .map(grade => ({
        date: new Date(grade.graded_at!).toLocaleDateString(),
        percentage: (grade.points / grade.assignment_max_points) * 100,
        assignment_title: grade.assignment_title,
      }));
  }, [grades, selectedCourseId]);

  const chartConfig = {
    percentage: {
      label: "Grade %",
      color: "hsl(var(--primary))",
    },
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
              <Button variant="ghost" size="sm" onClick={() => navigate('/student/dashboard')}>
                Dashboard
              </Button>
              <Button variant="ghost" size="sm" onClick={() => navigate('/student/my-courses')}>
                My Courses
              </Button>
              <Button variant="ghost" size="sm" onClick={() => navigate('/student/courses')}>
                Browse Courses
              </Button>
              <Button variant="ghost" size="sm" onClick={() => navigate('/student/assignments')}>
                Assignments
              </Button>
              <Button variant="ghost" size="sm">
                Grades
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
                    <span className="text-sm font-semibold text-primary">
                      {getInitials(profile?.full_name || '')}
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
        {/* Page Header */}
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold">My Grades</h1>
          <p className="text-muted-foreground">Track your academic performance across all courses</p>
        </div>

        {/* Overall Performance Summary */}
        {grades.length > 0 && (
          <Card className="bg-gradient-to-br from-primary/20 to-primary/5 border-primary/30">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  {overallAverage >= 90 ? (
                    <Trophy className="h-12 w-12 text-primary" />
                  ) : overallAverage >= 70 ? (
                    <Target className="h-12 w-12 text-primary" />
                  ) : (
                    <Award className="h-12 w-12 text-primary" />
                  )}
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Overall Average</p>
                    <p className="text-5xl font-bold text-primary">{overallAverage.toFixed(1)}%</p>
                    <p className="text-sm text-muted-foreground">GPA: {((overallGPA / 100) * 4.0).toFixed(2)}/4.0</p>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  <div className="text-right">
                    <p className="text-sm font-medium text-muted-foreground">Total Graded Assignments</p>
                    <p className="text-2xl font-bold">{grades.length}</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleExportPDF}>
                    <FileDown className="h-4 w-4 mr-2" />
                    Export Report
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Course Filter */}
        <div className="flex justify-center">
          <Select value={selectedCourseId} onValueChange={setSelectedCourseId}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Select course" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Courses</SelectItem>
              {courseGradeSummaries.map(course => (
                <SelectItem key={course.course_id} value={course.course_id}>
                  {course.course_title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-48" />
            ))}
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <Card className="text-center p-8">
            <CardContent>
              <p className="text-lg font-medium text-destructive mb-4">{error}</p>
              <Button onClick={fetchGrades}>Try Again</Button>
            </CardContent>
          </Card>
        )}

        {/* Empty State */}
        {!loading && !error && grades.length === 0 && (
          <Card className="text-center p-8">
            <CardContent>
              <Trophy className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-2xl font-bold mb-2">No grades yet</h2>
              <p className="text-muted-foreground mb-4">
                Your grades will appear here once your instructors grade your submissions
              </p>
              <Button onClick={() => navigate('/student/assignments')}>View Assignments</Button>
            </CardContent>
          </Card>
        )}

        {/* Grade Trend Visualization */}
        {!loading && !error && grades.length > 0 && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">Grade Trends</h2>
            <Card>
              <CardContent className="p-6">
                <ChartContainer config={chartConfig}>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={trendData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis label={{ value: 'Grade (%)', angle: -90, position: 'insideLeft' }} domain={[0, 100]} />
                      <ChartTooltip content={({ active, payload, label }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          return (
                            <div className="bg-background border border-border rounded-lg p-3 shadow-lg">
                              <p className="font-medium">{data.assignment_title}</p>
                              <p className="text-sm text-muted-foreground">{data.percentage.toFixed(1)}%</p>
                            </div>
                          );
                        }
                        return null;
                      }} />
                      <Line type="monotone" dataKey="percentage" stroke="var(--color-percentage)" strokeWidth={2} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartContainer>
                {trendData.length === 0 && (
                  <p className="text-center text-muted-foreground mt-4">No grades available for this course yet</p>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Course-wise Grade Summaries */}
        {!loading && !error && courseGradeSummaries.length > 0 && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">Grades by Course</h2>
            {courseGradeSummaries
              .filter(course => selectedCourseId === 'all' || course.course_id === selectedCourseId)
              .map(course => (
                <div key={course.course_id} className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-bold">{course.course_title}</h3>
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground">Average Grade</p>
                      <p className="text-lg font-bold">{course.average_percentage.toFixed(1)}%</p>
                    </div>
                  </div>
                  <Card>
                    <CardContent className="p-4">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                        <div>
                          <p className="text-sm font-medium text-muted-foreground">Total Points</p>
                          <p className="text-lg font-bold">{course.total_points_earned}/{course.total_points_possible}</p>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-muted-foreground">Graded Assignments</p>
                          <p className="text-lg font-bold">{course.graded_count}</p>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-muted-foreground">Progress</p>
                          <Progress value={course.total_points_possible === 0 ? 0 : (course.total_points_earned / course.total_points_possible) * 100} className="mt-2" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {course.grades.map(grade => (
                      <Card key={grade.grade_id} className="hover:border-primary/40 transition-all">
                        <CardHeader>
                          <CardTitle className="text-lg">{grade.assignment_title}</CardTitle>
                          <div className="flex items-center justify-between">
                            <p className="text-2xl font-bold">{grade.points}/{grade.assignment_max_points} points</p>
                            <Badge variant={((grade.points / grade.assignment_max_points) * 100) >= 90 ? "default" : ((grade.points / grade.assignment_max_points) * 100) >= 70 ? "secondary" : "destructive"}>
                              {((grade.points / grade.assignment_max_points) * 100).toFixed(1)}%
                            </Badge>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          {grade.feedback ? (
                            <div>
                              <p className="text-sm font-medium">Instructor Feedback</p>
                              <Card className="p-3 bg-muted">
                                <p className="text-sm">{grade.feedback}</p>
                              </Card>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground">No feedback provided</p>
                          )}
                          <div className="flex justify-between text-sm text-muted-foreground">
                            <div className="flex items-center">
                              <Calendar className="h-4 w-4 mr-1" />
                              {grade.graded_at ? `Graded ${new Date(grade.graded_at).toLocaleDateString()}` : 'Not graded yet'}
                            </div>
                            <div className="flex items-center">
                              <Calendar className="h-4 w-4 mr-1" />
                              {grade.submitted_at ? `Submitted ${new Date(grade.submitted_at).toLocaleDateString()}` : 'Submission date unavailable'}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                  <Separator />
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Grades;