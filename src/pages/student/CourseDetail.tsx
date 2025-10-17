import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  GraduationCap,
  BookOpen,
  Users,
  Calendar,
  ArrowLeft,
  LogOut,
  User,
  CheckCircle,
  FileText,
  Clock,
  AlertCircle,
  Upload,
  Download,
  MessageSquare,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Database } from "@/integrations/supabase/types";

type CourseDetail = Database["public"]["Tables"]["courses"]["Row"] & {
  teacher_profile: { full_name: string } | null;
  enrollment_count: number;
  is_enrolled: boolean;
};

type AssignmentWithSubmission =
  Database["public"]["Tables"]["assignments"]["Row"] & {
    submission_status: string | null;
    grade_points: number | null;
  };

const CourseDetail = () => {
  const { id } = useParams<{ id: string }>();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [assignments, setAssignments] = useState<AssignmentWithSubmission[]>(
    []
  );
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
  const [enrolling, setEnrolling] = useState(false);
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

  const fetchAssignments = async (courseId: string, userId: string) => {
    setLoadingAssignments(true);
    try {
      const { data: assignmentsData, error: assignmentsError } = await supabase
        .from("assignments")
        .select("*")
        .eq("course_id", courseId)
        .order("due_date", { ascending: true });

      if (assignmentsError) throw assignmentsError;

      // Collect all assignment IDs for batch queries
      const assignmentIds = assignmentsData?.map((a) => a.id) || [];

      // Batch query submissions
      const { data: submissionsData, error: submissionsError } = await supabase
        .from("submissions")
        .select("id, assignment_id, status")
        .in("assignment_id", assignmentIds)
        .eq("student_id", userId);

      if (submissionsError) throw submissionsError;

      // Create submission map
      const submissionMap = new Map();
      submissionsData?.forEach((sub) => {
        submissionMap.set(sub.assignment_id, sub);
      });

      // Collect submission IDs for grade query
      const submissionIds = submissionsData?.map((s) => s.id) || [];

      // Batch query grades
      const { data: gradesData, error: gradesError } = await supabase
        .from("grades")
        .select("submission_id, points")
        .in("submission_id", submissionIds);

      if (gradesError) throw gradesError;

      // Create grade map
      const gradeMap = new Map();
      gradesData?.forEach((grade) => {
        gradeMap.set(grade.submission_id, grade);
      });

      const assignmentsWithSubmissions: AssignmentWithSubmission[] = [];

      for (const assignment of assignmentsData || []) {
        const submission = submissionMap.get(assignment.id);
        const grade = submission ? gradeMap.get(submission.id) : null;

        assignmentsWithSubmissions.push({
          ...assignment,
          submission_status: submission?.status || null,
          grade_points: grade?.points || null,
        });
      }

      setAssignments(assignmentsWithSubmissions);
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

  const fetchCourseDetail = async () => {
    if (!id) return;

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
          description: "You must be logged in to view course details",
          variant: "destructive",
        });
        setError("Authentication required");
        navigate("/auth/login");
        return;
      }

      // Fetch course with teacher profile
      const { data: courseData, error: courseError } = await supabase
        .from("courses")
        .select(
          `
          *,
          profiles!courses_teacher_id_fkey (
            full_name
          )
        `
        )
        .eq("id", id)
        .single();

      if (courseError) throw courseError;

      // Fetch enrollment count
      const { count: enrollmentCount, error: countError } = await supabase
        .from("enrollments")
        .select("id", { count: "exact", head: true })
        .eq("course_id", id);

      if (countError) throw countError;

      // Check if user is enrolled
      const { data: enrollmentData, error: enrollmentError } = await supabase
        .from("enrollments")
        .select("id")
        .eq("course_id", id)
        .eq("student_id", user.id)
        .maybeSingle();

      if (enrollmentError) throw enrollmentError;

      const courseDetail: CourseDetail = {
        ...courseData,
        teacher_profile: courseData.profiles
          ? { full_name: (courseData.profiles as any).full_name }
          : null,
        enrollment_count: enrollmentCount || 0,
        is_enrolled: !!enrollmentData,
      };

      setCourse(courseDetail);

      // Fetch assignments and materials if enrolled
      if (courseDetail.is_enrolled) {
        await fetchAssignments(id, user.id);
        await fetchCourseMaterials(id);
        await fetchDiscussions(id);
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

  const handleEnroll = async () => {
    if (!course || !id) return;

    setEnrolling(true);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) {
        toast({
          title: "Error",
          description: "You must be logged in",
          variant: "destructive",
        });
        return;
      }

      const { error: insertError } = await supabase
        .from("enrollments")
        .insert({ course_id: id, student_id: user.id });

      if (insertError) throw insertError;

      toast({
        title: "Enrolled successfully",
        description: "You have been enrolled in the course",
      });

      await fetchCourseDetail();
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setEnrolling(false);
    }
  };

  useEffect(() => {
    fetchCourseDetail();
  }, [id]);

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
                onClick={() => navigate("/student/assignments")}>
                Assignments
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/student/courses")}>
                Browse Courses
              </Button>
              <Button variant="ghost" size="sm">
                Grades
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                disabled={isLoggingOut}>
                {isLoggingOut ? "Logging out..." : "Logout"}
              </Button>
              <Button
                variant="ghost"
                className="h-10 w-10 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center cursor-pointer hover:border-primary/60 transition-colors !ring-offset-0"
                aria-label="Open profile menu">
                <span className="text-sm font-semibold text-primary">JD</span>
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <div className="container mx-auto px-4 py-8">
        {/* Back Button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate("/student/courses")}
          className="mb-6">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Courses
        </Button>

        {/* Loading State */}
        {loading && (
          <Card className="p-8">
            <div className="space-y-6">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-32 w-full" />
              <div className="flex gap-4">
                <Skeleton className="h-10 w-32" />
                <Skeleton className="h-10 w-32" />
              </div>
            </div>
          </Card>
        )}

        {/* Error State */}
        {!loading && error && (
          <Card className="p-12 text-center">
            <h2 className="text-2xl font-bold mb-2">Error Loading Course</h2>
            <p className="text-muted-foreground mb-6">{error}</p>
            <Button variant="hero" onClick={fetchCourseDetail}>
              Try Again
            </Button>
          </Card>
        )}

        {/* Course Detail */}
        {!loading && !error && course && (
          <div className="space-y-6">
            <div className="space-y-4">
              <h1 className="text-4xl font-bold">{course.title}</h1>
              <p className="text-muted-foreground text-lg">
                {course.description || "No description available"}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="p-6">
                <div className="space-y-4">
                  <div>
                    <h3 className="font-semibold text-lg mb-2">Instructor</h3>
                    <p className="text-muted-foreground">
                      {course.teacher_profile?.full_name ||
                        "Unknown Instructor"}
                    </p>
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg mb-2">Created</h3>
                    <p className="text-muted-foreground">
                      {course.created_at
                        ? new Date(course.created_at).toLocaleDateString()
                        : "Date not available"}
                    </p>
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg mb-2">Enrollments</h3>
                    <p className="text-muted-foreground">
                      {course.enrollment_count} students
                    </p>
                  </div>
                </div>
              </Card>

              <Card className="p-6 md:col-span-2">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-lg">Enrollment Status</h3>
                    {course.is_enrolled ? (
                      <Badge
                        variant="default"
                        className="flex items-center gap-1">
                        <CheckCircle className="h-4 w-4" />
                        Enrolled
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Not Enrolled</Badge>
                    )}
                  </div>
                  <div className="flex gap-4">
                    {course.is_enrolled ? (
                      <Button
                        variant="default"
                        onClick={() =>
                          navigate(`/student/courses/${course.id}`)
                        }>
                        View Course Content
                      </Button>
                    ) : (
                      <Button
                        variant="hero"
                        onClick={handleEnroll}
                        disabled={enrolling}>
                        {enrolling ? "Enrolling..." : "Enroll Now"}
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            </div>

            {/* Course Materials Section */}
            {course.is_enrolled && (
              <>
                <Separator />
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-2xl font-bold">Course Materials</h2>
                      <p className="text-muted-foreground">
                        Download materials for this course
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() =>
                        navigate(`/student/courses/${course.id}/materials`)
                      }>
                      View All Materials
                    </Button>
                  </div>

                  {/* Loading Materials */}
                  {loadingMaterials && (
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
                  )}

                  {/* Empty Materials State */}
                  {!loadingMaterials && materials.length === 0 && (
                    <Card className="p-12 text-center">
                      <FileText className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                      <h3 className="text-xl font-bold mb-2">
                        No materials available
                      </h3>
                      <p className="text-muted-foreground mb-6">
                        Your instructor hasn't uploaded any materials for this
                        course yet
                      </p>
                    </Card>
                  )}

                  {/* Materials List */}
                  {!loadingMaterials && materials.length > 0 && (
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
                            <Button
                              variant="hero"
                              onClick={() =>
                                window.open(material.file_url, "_blank")
                              }
                              className="w-full">
                              <Download className="h-4 w-4 mr-2" />
                              Download
                            </Button>
                          </div>
                        </Card>
                      ))}
                      {materials.length > 3 && (
                        <Card
                          className="p-6 border-dashed border-2 hover:border-primary/40 transition-all cursor-pointer"
                          onClick={() =>
                            navigate(`/student/courses/${course.id}/materials`)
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
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-2xl font-bold">Course Discussions</h2>
                      <p className="text-muted-foreground">
                        Discuss topics and ask questions about this course
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() =>
                        navigate(`/student/courses/${course.id}/discussions`)
                      }>
                      <MessageSquare className="h-4 w-4 mr-2" />
                      View All Discussions
                    </Button>
                  </div>

                  {/* Loading Discussions */}
                  {loadingDiscussions && (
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
                  )}

                  {/* Empty Discussions State */}
                  {!loadingDiscussions && discussions.length === 0 && (
                    <Card className="p-12 text-center">
                      <MessageSquare className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                      <h3 className="text-xl font-bold mb-2">
                        No discussions yet
                      </h3>
                      <p className="text-muted-foreground mb-6">
                        Be the first to start a discussion in this course
                      </p>
                      <Button
                        variant="outline"
                        onClick={() =>
                          navigate(`/student/courses/${course.id}/discussions`)
                        }>
                        <MessageSquare className="h-5 w-5 mr-2" />
                        Start Discussion
                      </Button>
                    </Card>
                  )}

                  {/* Discussions List */}
                  {!loadingDiscussions && discussions.length > 0 && (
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
                                variant="hero"
                                size="sm"
                                onClick={() =>
                                  navigate(
                                    `/student/courses/${course.id}/discussions`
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
                          navigate(`/student/courses/${course.id}/discussions`)
                        }>
                        View All Discussions
                      </Button>
                    </div>
                  )}
                </div>

                <Separator />
                <div className="space-y-4">
                  <h2 className="text-2xl font-bold">Course Assignments</h2>
                  <p className="text-muted-foreground">
                    View and submit assignments for this course
                  </p>

                  {/* Loading Assignments */}
                  {loadingAssignments && (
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
                  )}

                  {/* Empty Assignments State */}
                  {!loadingAssignments && assignments.length === 0 && (
                    <Card className="p-12 text-center">
                      <FileText className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                      <h3 className="text-xl font-bold mb-2">
                        No assignments yet
                      </h3>
                      <p className="text-muted-foreground mb-6">
                        Your instructor hasn't created any assignments for this
                        course yet
                      </p>
                    </Card>
                  )}

                  {/* Assignments List */}
                  {!loadingAssignments && assignments.length > 0 && (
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
                            <div className="flex items-center justify-between">
                              <Badge
                                variant={
                                  assignment.grade_points !== null
                                    ? "default"
                                    : assignment.submission_status ===
                                      "submitted"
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
                                {assignment.submission_status !==
                                "submitted" ? (
                                  <Button
                                    variant="hero"
                                    size="sm"
                                    onClick={() =>
                                      navigate(
                                        `/student/assignments/${assignment.id}/submit`
                                      )
                                    }>
                                    <Upload className="h-4 w-4 mr-2" />
                                    Submit Assignment
                                  </Button>
                                ) : assignment.grade_points !== null ? (
                                  <Button variant="default" size="sm">
                                    View Grade
                                  </Button>
                                ) : (
                                  <Button variant="outline" size="sm">
                                    View Submission
                                  </Button>
                                )}
                              </div>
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
        )}
      </div>
    </div>
  );
};

export default CourseDetail;
