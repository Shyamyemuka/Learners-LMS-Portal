import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  GraduationCap,
  ArrowLeft,
  Users,
  Calendar,
  Edit,
  Trash2,
  Mail,
  User,
  LogOut,
  FileText,
  Download,
  MessageSquare,
  Trophy,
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

interface EnrolledStudent {
  id: string;
  student_id: string;
  enrolled_at: string | null;
  student_name: string;
  student_email: string;
}

type Assignment = Database["public"]["Tables"]["assignments"]["Row"];

const CourseDetail = () => {
  const [course, setCourse] = useState<
    Database["public"]["Tables"]["courses"]["Row"] | null
  >(null);
  const [enrolledStudents, setEnrolledStudents] = useState<EnrolledStudent[]>(
    []
  );
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [materials, setMaterials] = useState<
    Database["public"]["Tables"]["course_materials"]["Row"][]
  >([]);
  const [discussions, setDiscussions] = useState<
    Database["public"]["Tables"]["discussions"]["Row"][]
  >([]);
  const [loading, setLoading] = useState(true);
  const [loadingAssignments, setLoadingAssignments] = useState(false);
  const [loadingMaterials, setLoadingMaterials] = useState(false);
  const [loadingDiscussions, setLoadingDiscussions] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { id: courseId } = useParams<{ id: string }>();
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

  const fetchAssignments = async (courseId: string) => {
    setLoadingAssignments(true);
    try {
      const { data, error: queryError } = await supabase
        .from("assignments")
        .select("*")
        .eq("course_id", courseId)
        .order("created_at", { ascending: false });

      if (queryError) {
        toast({
          title: "Error",
          description: queryError.message,
          variant: "destructive",
        });
        return;
      }

      setAssignments(data || []);
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setLoadingAssignments(false);
    }
  };

  const fetchCourseMaterials = async (courseId: string) => {
    setLoadingMaterials(true);
    try {
      const { data, error: queryError } = await supabase
        .from("course_materials")
        .select("*")
        .eq("course_id", courseId)
        .order("uploaded_at", { ascending: false });

      if (queryError) {
        toast({
          title: "Error",
          description: queryError.message,
          variant: "destructive",
        });
        return;
      }

      setMaterials(data || []);
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setLoadingMaterials(false);
    }
  };

  const fetchDiscussions = async (courseId: string) => {
    setLoadingDiscussions(true);
    try {
      const { data, error: queryError } = await supabase
        .from("discussions")
        .select("*")
        .eq("course_id", courseId)
        .order("created_at", { ascending: false })
        .limit(3);

      if (queryError) {
        toast({
          title: "Error",
          description: queryError.message,
          variant: "destructive",
        });
        return;
      }

      setDiscussions(data || []);
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setLoadingDiscussions(false);
    }
  };

  useEffect(() => {
    const fetchCourseDetails = async () => {
      if (!courseId) {
        toast({
          title: "Error",
          description: "Course ID is required",
          variant: "destructive",
        });
        navigate("/teacher/courses");
        return;
      }

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();
        if (authError || !user) {
          toast({
            title: "Error",
            description: "You must be logged in to view course details",
            variant: "destructive",
          });
          setError("Authentication required");
          navigate("/auth/login");
          return;
        }

        // Fetch course details
        const { data: courseData, error: courseError } = await supabase
          .from("courses")
          .select("*")
          .eq("id", courseId)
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
            description: "You can only view your own courses",
            variant: "destructive",
          });
          navigate("/teacher/courses");
          return;
        }

        setCourse(courseData);

        // Fetch assignments for this course
        fetchAssignments(courseId);

        // Fetch course materials for this course
        fetchCourseMaterials(courseId);

        // Fetch discussions for this course
        fetchDiscussions(courseId);

        // Fetch enrollments with student profiles
        let enrollmentsData: any[] | null = null;
        let enrollmentsError: any = null;

        try {
          const result = await supabase
            .from("enrollments")
            .select(
              `
              id,
              student_id,
              enrolled_at,
              profiles!enrollments_student_id_fkey (
                full_name,
                email
              )
            `
            )
            .eq("course_id", courseId)
            .order("enrolled_at", { ascending: false });

          enrollmentsData = result.data;
          enrollmentsError = result.error;
        } catch (err) {
          enrollmentsError = err;
        }

        if (enrollmentsError || !enrollmentsData) {
          // Fallback: fetch enrollments by course_id, then fetch profiles separately
          try {
            const {
              data: fallbackEnrollments,
              error: fallbackEnrollmentsError,
            } = await supabase
              .from("enrollments")
              .select("id, student_id, enrolled_at")
              .eq("course_id", courseId)
              .order("enrolled_at", { ascending: false });

            if (fallbackEnrollmentsError) {
              toast({
                title: "Error",
                description: "Failed to load enrolled students",
                variant: "destructive",
              });
              return;
            }

            if (fallbackEnrollments && fallbackEnrollments.length > 0) {
              const studentIds = fallbackEnrollments.map((e) => e.student_id);
              const { data: profilesData, error: profilesError } =
                await supabase
                  .from("profiles")
                  .select("id, full_name, email")
                  .in("id", studentIds);

              if (profilesError) {
                toast({
                  title: "Error",
                  description: "Failed to load student profiles",
                  variant: "destructive",
                });
                return;
              }

              // Merge enrollments with profiles
              const transformedStudents: EnrolledStudent[] =
                fallbackEnrollments.map((enrollment) => {
                  const profile = profilesData?.find(
                    (p) => p.id === enrollment.student_id
                  );
                  return {
                    id: enrollment.id,
                    student_id: enrollment.student_id,
                    enrolled_at: enrollment.enrolled_at,
                    student_name: profile?.full_name || "Unknown Student",
                    student_email: profile?.email || "No email",
                  };
                });

              setEnrolledStudents(transformedStudents);
            } else {
              setEnrolledStudents([]);
            }
          } catch (fallbackErr: any) {
            toast({
              title: "Error",
              description: "Failed to load enrolled students",
              variant: "destructive",
            });
          }
        } else {
          // Transform data from successful join query
          const transformedStudents: EnrolledStudent[] = enrollmentsData.map(
            (enrollment: any) => ({
              id: enrollment.id,
              student_id: enrollment.student_id,
              enrolled_at: enrollment.enrolled_at,
              student_name: enrollment.profiles?.full_name || "Unknown Student",
              student_email: enrollment.profiles?.email || "No email",
            })
          );

          setEnrolledStudents(transformedStudents);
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

    fetchCourseDetails();
  }, [courseId, navigate, toast]);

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
                      JS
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
        {/* Loading State */}
        {loading && (
          <div className="space-y-6">
            <Skeleton className="h-12 w-1/3" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-8 w-1/4" />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 3 }).map((_, i) => (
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

        {/* Course Information */}
        {!loading && !error && course && (
          <>
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <Button
                  variant="ghost"
                  onClick={() => navigate("/teacher/courses")}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Courses
                </Button>
              </div>

              <div>
                <h1 className="text-4xl font-bold mb-4">{course.title}</h1>
                <Card className="p-6">
                  <p className="text-muted-foreground">
                    {course.description || "No description provided"}
                  </p>
                </Card>
              </div>

              <div className="flex items-center gap-6 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  <span>
                    Created {new Date(course.created_at).toLocaleDateString()}
                  </span>
                </div>
                {(() => {
                  const hasUpdatedAt =
                    !!course.updated_at &&
                    course.updated_at !== course.created_at;
                  return (
                    hasUpdatedAt && (
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        <span>
                          Updated{" "}
                          {new Date(course.updated_at!).toLocaleDateString()}
                        </span>
                      </div>
                    )
                  );
                })()}
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  <span>{enrolledStudents.length} students enrolled</span>
                </div>
              </div>

              <div className="flex gap-4">
                <Button variant="outline">
                  <Edit className="h-4 w-4 mr-2" />
                  Edit Course
                </Button>
                <Button
                  variant="default"
                  onClick={() =>
                    navigate(`/teacher/courses/${courseId}/grades`)
                  }>
                  <Trophy className="h-4 w-4 mr-2" />
                  View Student Grades
                </Button>
                <Button variant="destructive">
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete Course
                </Button>
              </div>
            </div>

            <Separator />

            {/* Course Assignments */}
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold">Course Assignments</h2>
                <Button
                  variant="hero"
                  onClick={() =>
                    navigate(`/teacher/assignments/new?courseId=${courseId}`)
                  }>
                  <FileText className="h-4 w-4 mr-2" />
                  Create Assignment
                </Button>
              </div>

              {loadingAssignments ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Array.from({ length: 2 }).map((_, i) => (
                    <Card key={i} className="p-6">
                      <Skeleton className="h-6 w-3/4 mb-4" />
                      <Skeleton className="h-4 w-full mb-2" />
                      <Skeleton className="h-4 w-1/2 mb-4" />
                      <Skeleton className="h-4 w-1/4" />
                    </Card>
                  ))}
                </div>
              ) : assignments.length === 0 ? (
                <Card className="p-12 text-center">
                  <FileText className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-xl font-bold mb-2">No assignments yet</h3>
                  <p className="text-muted-foreground mb-6">
                    Create your first assignment for this course
                  </p>
                  <Button
                    variant="hero"
                    onClick={() =>
                      navigate(`/teacher/assignments/new?courseId=${courseId}`)
                    }>
                    <FileText className="h-5 w-5 mr-2" />
                    Create Assignment
                  </Button>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {assignments.map((assignment) => (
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
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() =>
                              navigate(`/teacher/assignments/${assignment.id}`)
                            }>
                            <Users className="h-4 w-4 mr-2" />
                            View Details
                          </Button>
                          <Button variant="ghost" size="sm">
                            <Edit className="h-4 w-4 mr-2" />
                            Edit
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            <Separator />

            {/* Course Materials */}
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold">Course Materials</h2>
                <Button
                  variant="hero"
                  onClick={() =>
                    navigate(`/teacher/courses/${courseId}/materials`)
                  }>
                  <FileText className="h-4 w-4 mr-2" />
                  Upload Materials
                </Button>
              </div>

              {loadingMaterials ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Card key={i} className="p-6">
                      <Skeleton className="h-6 w-3/4 mb-4" />
                      <Skeleton className="h-4 w-full mb-2" />
                      <Skeleton className="h-4 w-1/2 mb-4" />
                      <Skeleton className="h-4 w-1/4" />
                    </Card>
                  ))}
                </div>
              ) : materials.length === 0 ? (
                <Card className="p-12 text-center">
                  <FileText className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-xl font-bold mb-2">No materials yet</h3>
                  <p className="text-muted-foreground mb-6">
                    Upload course materials for your students
                  </p>
                  <Button
                    variant="hero"
                    onClick={() =>
                      navigate(`/teacher/courses/${courseId}/materials`)
                    }>
                    <FileText className="h-5 w-5 mr-2" />
                    Upload Materials
                  </Button>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {materials.slice(0, 3).map((material) => (
                    <Card
                      key={material.id}
                      className="p-6 hover:border-primary/40 transition-all">
                      <div className="space-y-4">
                        <div className="flex items-start justify-between">
                          {material.file_type === "PDF" ? (
                            <FileText className="h-8 w-8 text-red-500" />
                          ) : (
                            <FileText className="h-8 w-8 text-blue-500" />
                          )}
                          <Badge variant="secondary">
                            {material.file_type}
                          </Badge>
                        </div>
                        <div>
                          <h3 className="font-semibold text-lg mb-2">
                            {material.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="h-4 w-4" />
                          <span>
                            Uploaded{" "}
                            {new Date(
                              material.uploaded_at
                            ).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              window.open(material.file_url, "_blank")
                            }>
                            <Download className="h-4 w-4 mr-2" />
                            Download
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              navigate(`/teacher/courses/${courseId}/materials`)
                            }>
                            Manage Materials
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                  {materials.length > 3 && (
                    <Card
                      className="p-6 border-dashed border-2 hover:border-primary/40 transition-all cursor-pointer"
                      onClick={() =>
                        navigate(`/teacher/courses/${courseId}/materials`)
                      }>
                      <div className="text-center space-y-2">
                        <FileText className="h-12 w-12 text-muted-foreground mx-auto" />
                        <p className="text-sm text-muted-foreground">
                          View all {materials.length} materials
                        </p>
                      </div>
                    </Card>
                  )}
                </div>
              )}
            </div>

            <Separator />

            {/* Course Discussions */}
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold">Course Discussions</h2>
                <Button
                  variant="hero"
                  onClick={() =>
                    navigate(`/teacher/courses/${courseId}/discussions`)
                  }>
                  <MessageSquare className="h-4 w-4 mr-2" />
                  View All Discussions
                </Button>
              </div>

              {loadingDiscussions ? (
                <div className="space-y-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Card key={i} className="p-6">
                      <Skeleton className="h-6 w-3/4 mb-4" />
                      <Skeleton className="h-4 w-full mb-2" />
                      <Skeleton className="h-4 w-1/2 mb-4" />
                      <Skeleton className="h-4 w-1/4" />
                    </Card>
                  ))}
                </div>
              ) : discussions.length === 0 ? (
                <Card className="p-12 text-center">
                  <MessageSquare className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-xl font-bold mb-2">No discussions yet</h3>
                  <p className="text-muted-foreground mb-6">
                    Start engaging with your students through discussions
                  </p>
                  <Button
                    variant="hero"
                    onClick={() =>
                      navigate(`/teacher/courses/${courseId}/discussions`)
                    }>
                    <MessageSquare className="h-5 w-5 mr-2" />
                    View Discussions
                  </Button>
                </Card>
              ) : (
                <div className="space-y-4">
                  {discussions.map((discussion) => (
                    <Card
                      key={discussion.id}
                      className="p-6 hover:border-primary/40 transition-all">
                      <div className="space-y-4">
                        <div>
                          <h3 className="font-semibold text-lg mb-2">
                            {discussion.title}
                          </h3>
                          <p className="text-muted-foreground text-sm line-clamp-2">
                            {discussion.content}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="h-4 w-4" />
                          <span>
                            Posted{" "}
                            {new Date(
                              discussion.created_at
                            ).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              navigate(
                                `/teacher/courses/${courseId}/discussions`
                              )
                            }>
                            View Discussion
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                  <Button
                    variant="outline"
                    onClick={() =>
                      navigate(`/teacher/courses/${courseId}/discussions`)
                    }>
                    View All Discussions
                  </Button>
                </div>
              )}
            </div>

            <Separator />

            {/* Enrolled Students */}
            <div className="space-y-6">
              <h2 className="text-2xl font-bold">Enrolled Students</h2>

              {enrolledStudents.length === 0 ? (
                <Card className="p-12 text-center">
                  <Users className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-xl font-bold mb-2">
                    No students enrolled yet
                  </h3>
                  <p className="text-muted-foreground">
                    Students will appear here once they enroll in your course
                  </p>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {enrolledStudents.map((student) => (
                    <Card
                      key={student.id}
                      className="p-6 hover:border-primary/40 transition-all">
                      <div className="space-y-4">
                        <div className="flex items-center gap-4">
                          <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                            <span className="text-lg font-semibold text-primary">
                              {student.student_name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold">
                              {student.student_name}
                            </h3>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Mail className="h-4 w-4" />
                              <span>{student.student_email}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="h-4 w-4" />
                          <span>
                            Enrolled{" "}
                            {student.enrolled_at
                              ? new Date(
                                  student.enrolled_at
                                ).toLocaleDateString()
                              : "Unknown"}
                          </span>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default CourseDetail;
