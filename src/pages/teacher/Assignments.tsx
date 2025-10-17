import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  GraduationCap,
  Plus,
  BookOpen,
  Calendar,
  FileText,
  Users,
  ArrowLeft,
  LogOut,
  ClipboardList,
  User,
  Edit,
  Trash2,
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type AssignmentWithCourse = Database['public']['Tables']['assignments']['Row'] & {
  course_title: string;
  submission_count: number;
  assignment_type: string;
};

const Assignments = () => {
  const [assignments, setAssignments] = useState<AssignmentWithCourse[]>([]);
  const [courses, setCourses] = useState<Database['public']['Tables']['courses']['Row'][]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<'all' | 'traditional' | 'quiz'>('all');
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();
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

  const fetchAssignments = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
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

      const { data: coursesData, error: coursesError } = await supabase
        .from('courses')
        .select('*')
        .eq('teacher_id', user.id);

      if (coursesError) {
        toast({
          title: "Error",
          description: coursesError.message,
          variant: "destructive",
        });
        setError(coursesError.message);
        return;
      }

      setCourses(coursesData || []);
      const courseIds = coursesData?.map(course => course.id) || [];

      if (courseIds.length === 0) {
        setAssignments([]);
        return;
      }

      const { data: assignmentsData, error: assignmentsError } = await supabase
        .from('assignments')
        .select('*')
        .in('course_id', courseIds)
        .order('created_at', { ascending: false });

      if (assignmentsError) {
        toast({
          title: "Error",
          description: assignmentsError.message,
          variant: "destructive",
        });
        setError(assignmentsError.message);
        return;
      }

      // Get submission counts in a single query
      const assignmentIds = assignmentsData?.map(a => a.id) || [];
      const { data: submissionCounts } = await supabase
        .from('submissions')
        .select('assignment_id')
        .in('assignment_id', assignmentIds);

      const submissionCountMap = (submissionCounts || []).reduce((acc, sub) => {
        acc[sub.assignment_id] = (acc[sub.assignment_id] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const assignmentsWithDetails: AssignmentWithCourse[] = (assignmentsData || []).map(assignment => {
        const course = coursesData?.find(c => c.id === assignment.course_id);
        return {
          ...assignment,
          course_title: course?.title || 'Unknown Course',
          assignment_type: assignment.assignment_type,
          submission_count: submissionCountMap[assignment.id] || 0,
        };
      });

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

  useEffect(() => {
    fetchAssignments();
  }, []);

  const filteredAssignments = assignments.filter(assignment => {
    const courseMatch = !selectedCourseId || assignment.course_id === selectedCourseId;
    const typeMatch = filterType === 'all' || assignment.assignment_type === filterType;
    return courseMatch && typeMatch;
  });

  const assignmentsByCourse = filteredAssignments.reduce((acc, assignment) => {
    const courseId = assignment.course_id;
    if (!acc[courseId]) {
      acc[courseId] = {
        course_title: assignment.course_title,
        assignments: []
      };
    }
    acc[courseId].assignments.push(assignment);
    return acc;
  }, {} as Record<string, { course_title: string; assignments: AssignmentWithCourse[] }>);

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
              <Button variant="ghost" size="sm">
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

      <div className="container mx-auto px-4 py-8">
        {/* Page Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl font-bold">Assignments</h1>
            <p className="text-muted-foreground">Manage assignments across all your courses</p>
          </div>
          <Button variant="hero" size="lg" onClick={() => navigate('/teacher/assignments/new')}>
            <Plus className="h-5 w-5 mr-2" />
            Create Assignment
          </Button>
        </div>

        {/* Course Filter */}
        <div className="mb-6 flex gap-4">
          <div>
            <Select value={selectedCourseId || ""} onValueChange={(value) => setSelectedCourseId(value === "all" ? null : value)}>
              <SelectTrigger className="w-64">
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
          </div>
          <div>
            <Select value={filterType} onValueChange={(value) => setFilterType(value as any)}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="traditional">Traditional</SelectItem>
                <SelectItem value="quiz">Quiz</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Error State */}
        {!loading && error && (
          <Card className="p-12 text-center">
            <h2 className="text-2xl font-bold mb-2">Error Loading Assignments</h2>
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
            <p className="text-muted-foreground mb-6">Create your first assignment to get started</p>
            <Button variant="hero" onClick={() => navigate('/teacher/assignments/new')}>
              <Plus className="h-5 w-5 mr-2" />
              Create Assignment
            </Button>
          </Card>
        )}

        {/* Assignments by Course */}
        {!loading && !error && filteredAssignments.length > 0 && (
          <div className="space-y-8">
            {Object.entries(assignmentsByCourse).map(([courseId, courseData]) => (
              <div key={courseId}>
                <div className="flex items-center gap-2 mb-4">
                  <h2 className="text-2xl font-bold">{courseData.course_title}</h2>
                  <Badge variant="secondary">{courseData.assignments.length} assignment{courseData.assignments.length !== 1 ? 's' : ''}</Badge>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {courseData.assignments.map((assignment) => (
                    <Card key={assignment.id} className="p-6 hover:border-primary/40 transition-all">
                      <div className="space-y-4">
                        <div className="flex justify-between items-start">
                          <h3 className="font-semibold text-lg mb-2">{assignment.title}</h3>
                          <Badge variant="outline" className="capitalize flex items-center gap-1">
                            {assignment.assignment_type === 'quiz'
                              ? <><ClipboardList className="h-3 w-3" /> Quiz</>
                              : <><FileText className="h-3 w-3" /> Traditional</>
                            }
                          </Badge>
                        </div>
                        <div>
                          <p className="text-muted-foreground text-sm line-clamp-2">
                            {assignment.description || "No description"}
                          </p>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" />
                            <span>{assignment.due_date ? `Due ${new Date(assignment.due_date).toLocaleDateString()}` : "No due date"}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <FileText className="h-4 w-4" />
                            <span>{assignment.max_points} points</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Users className="h-4 w-4" />
                            <span>{assignment.submission_count} submissions</span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button variant="default" size="sm" onClick={() => navigate(`/teacher/assignments/${assignment.id}`)}>
                            <BookOpen className="h-4 w-4 mr-2" />
                            View Details
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
                <Separator className="mt-8" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Assignments;