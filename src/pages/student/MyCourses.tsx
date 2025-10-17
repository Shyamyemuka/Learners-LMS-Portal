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

type EnrolledCourse = Database['public']['Tables']['courses']['Row'] & {
  enrollment_date: string;
};

const MyCourses = () => {
  const [courses, setCourses] = useState<EnrolledCourse[]>([]);
  const [loading, setLoading] = useState(true);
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

  const fetchEnrolledCourses = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        toast({
          title: "Error",
          description: "You must be logged in to view your courses",
          variant: "destructive",
        });
        setError("Authentication required");
        navigate("/auth/login");
        return;
      }

      const { data: enrollmentsData, error: enrollmentsError } = await supabase
        .from('enrollments')
        .select(`
          course_id,
          enrolled_at,
          courses (
            id,
            title,
            description,
            created_at
          )
        `)
        .eq('student_id', user.id);

      if (enrollmentsError) throw enrollmentsError;

      const enrolledCourses: EnrolledCourse[] = enrollmentsData.map(enrollment => ({
        ...(enrollment.courses as any),
        enrollment_date: enrollment.enrolled_at,
      }));

      setCourses(enrolledCourses);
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

  const handleUnenroll = async (courseId: string) => {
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

      const { error: deleteError } = await supabase
        .from('enrollments')
        .delete()
        .eq('course_id', courseId)
        .eq('student_id', user.id);

      if (deleteError) throw deleteError;

      toast({
        title: "Unenrolled successfully",
        description: "You have been unenrolled from the course",
      });

      await fetchEnrolledCourses();
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    fetchEnrolledCourses();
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
              <Button variant="ghost" size="sm" onClick={() => navigate('/student/courses')}>
                Browse Courses
              </Button>
              <Button variant="ghost" size="sm">
                Grades
              </Button>
              <Button variant="ghost" size="sm" onClick={handleLogout} disabled={isLoggingOut}>
                {isLoggingOut ? "Logging out..." : "Logout"}
              </Button>
              <Button
                variant="ghost"
                className="h-10 w-10 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center cursor-pointer hover:border-primary/60 transition-colors !ring-offset-0"
                aria-label="Open profile menu"
              >
                <span className="text-sm font-semibold text-primary">JD</span>
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <div className="container mx-auto px-4 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <Button variant="ghost" size="sm" onClick={() => navigate('/student/dashboard')} className="mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
          <h1 className="text-4xl font-bold">My Courses</h1>
          <p className="text-muted-foreground">View and manage your enrolled courses</p>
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
            <Button variant="hero" onClick={fetchEnrolledCourses}>
              Try Again
            </Button>
          </Card>
        )}

        {/* Empty State */}
        {!loading && !error && courses.length === 0 && (
          <Card className="p-12 text-center">
            <BookOpen className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-2">No enrolled courses</h2>
            <p className="text-muted-foreground mb-6">You haven't enrolled in any courses yet</p>
            <Button variant="hero" onClick={() => navigate('/student/courses')}>
              Browse Courses
            </Button>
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
                      <span>Enrolled {new Date(course.enrollment_date).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <Badge variant="default" className="flex items-center gap-1 w-fit">
                    <CheckCircle className="h-4 w-4" />
                    Enrolled
                  </Badge>
                  <div className="flex gap-2">
                    <Button variant="default" size="sm" onClick={() => navigate(`/student/courses/${course.id}`)}>
                      View Course
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleUnenroll(course.id)}>
                      Unenroll
                    </Button>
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

export default MyCourses;