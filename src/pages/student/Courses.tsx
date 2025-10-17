import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  GraduationCap,
  BookOpen,
  Users,
  Calendar,
  ArrowLeft,
  LogOut,
  User,
  CheckCircle,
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

type CourseWithEnrollment = Database['public']['Tables']['courses']['Row'] & {
  isEnrolled: boolean;
};

interface EnrollmentCount {
  course_id: string;
  count: number;
}

const Courses = () => {
  const [courses, setCourses] = useState<CourseWithEnrollment[]>([]);
  const [enrollmentCounts, setEnrollmentCounts] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState<string | null>(null);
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

  const fetchCourses = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        toast({
          title: "Error",
          description: "You must be logged in to view courses",
          variant: "destructive",
        });
        setError("Authentication required");
        navigate("/auth/login");
        return;
      }

      const { data: coursesData, error: coursesError } = await supabase
        .from('courses')
        .select('*')
        .order('created_at', { ascending: false });

      if (coursesError) throw coursesError;

      const { data: enrollmentsData, error: enrollmentsError } = await supabase
        .from('enrollments')
        .select('course_id')
        .eq('student_id', user.id);

      if (enrollmentsError) throw enrollmentsError;

      const enrolledSet = new Set(enrollmentsData.map(e => e.course_id));

      const coursesWithEnrollment: CourseWithEnrollment[] = coursesData.map(course => ({
        ...course,
        isEnrolled: enrolledSet.has(course.id),
      }));

      // Build array of course IDs for batch enrollment count query
      const courseIds = coursesData.map(course => course.id);

      // Single query to get all enrollment counts
      const { data: enrollmentCountsData, error: countsError } = await supabase
        .from('enrollments')
        .select('course_id')
        .in('course_id', courseIds);

      if (countsError) throw countsError;

      // Aggregate enrollment counts by course_id
      const countsMap = new Map<string, number>();
      enrollmentCountsData.forEach(enrollment => {
        countsMap.set(enrollment.course_id, (countsMap.get(enrollment.course_id) || 0) + 1);
      });

      setCourses(coursesWithEnrollment);
      setEnrollmentCounts(countsMap);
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

  const handleEnroll = async (courseId: string) => {
    setEnrolling(courseId);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        toast({
          title: "Error",
          description: "You must be logged in",
          variant: "destructive",
        });
        return;
      }

      const { data: existing, error: checkError } = await supabase
        .from('enrollments')
        .select('id')
        .eq('course_id', courseId)
        .eq('student_id', user.id)
        .maybeSingle();

      if (checkError) throw checkError;

      if (existing) {
        toast({
          title: "Already enrolled",
          description: "You are already enrolled in this course",
        });
        return;
      }

      const { error: insertError } = await supabase
        .from('enrollments')
        .insert({ course_id: courseId, student_id: user.id });

      if (insertError) throw insertError;

      toast({
        title: "Enrolled successfully",
        description: "You have been enrolled in the course",
      });

      await fetchCourses();
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setEnrolling(null);
    }
  };

  useEffect(() => {
    fetchCourses();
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
              <Button variant="ghost" size="sm" onClick={() => navigate('/student/dashboard')}>
                Dashboard
              </Button>
              <Button variant="ghost" size="sm" onClick={() => navigate('/student/my-courses')}>
                My Courses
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
                      {isLoadingProfile ? '...' : getInitials(profile?.full_name || '')}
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

      <div className="container mx-auto px-4 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold">Browse Courses</h1>
          <p className="text-muted-foreground">Explore and enroll in available courses</p>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="p-6">
                <Skeleton className="h-6 w-3/4 mb-4" />
                <Skeleton className="h-4 w-full mb-2" />
                <Skeleton className="h-4 w-1/2 mb-4" />
                <Skeleton className="h-4 w-1/4" />
              </Card>
            ))}
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <Card className="p-12 text-center">
            <h2 className="text-2xl font-bold mb-2">Error Loading Courses</h2>
            <p className="text-muted-foreground mb-6">{error}</p>
            <Button variant="hero" onClick={fetchCourses}>
              Try Again
            </Button>
          </Card>
        )}

        {/* Empty State */}
        {!loading && !error && courses.length === 0 && (
          <Card className="p-12 text-center">
            <BookOpen className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-2">No courses available</h2>
            <p className="text-muted-foreground mb-6">Check back later for new courses</p>
          </Card>
        )}

        {/* Courses Grid */}
        {!loading && !error && courses.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course) => (
              <Card key={course.id} className="p-6 hover:border-primary/40 transition-all">
                <div className="space-y-4">
                  <div>
                    <h3 className="font-semibold text-lg mb-2">{course.title}</h3>
                    <p className="text-muted-foreground text-sm line-clamp-3">
                      {course.description || "No description"}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      <span>{course.created_at ? `Created ${new Date(course.created_at).toLocaleDateString()}` : "Created —"}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Users className="h-4 w-4" />
                      <span>{enrollmentCounts.get(course.id) || 0} students</span>
                    </div>
                  </div>
                  {course.isEnrolled ? (
                    <Badge variant="default" className="flex items-center gap-1 w-fit">
                      <CheckCircle className="h-4 w-4" />
                      Enrolled
                    </Badge>
                  ) : null}
                  <div className="flex gap-2">
                    {course.isEnrolled ? (
                      <Button variant="default" size="sm" onClick={() => navigate(`/student/courses/${course.id}`)}>
                        View Course
                      </Button>
                    ) : (
                      <Button
                        variant="hero"
                        size="sm"
                        onClick={() => handleEnroll(course.id)}
                        disabled={enrolling === course.id}
                      >
                        {enrolling === course.id ? "Enrolling..." : "Enroll Now"}
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Courses;