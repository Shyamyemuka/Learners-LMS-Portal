import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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
  GraduationCap,
  ArrowLeft,
  Download,
  FileText,
  Calendar,
  LogOut,
  User,
  File,
  BookOpen,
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

const CourseMaterials = () => {
  const [course, setCourse] = useState<
    Database["public"]["Tables"]["courses"]["Row"] | null
  >(null);
  const [materials, setMaterials] = useState<
    Database["public"]["Tables"]["course_materials"]["Row"][]
  >([]);
  const [selectedFileType, setSelectedFileType] = useState<string | "all">(
    "all"
  );
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const navigate = useNavigate();
  const { toast } = useToast();
  const { id: courseId } = useParams<{ id: string }>();
  const { profile } = useProfile();

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        toast({
          title: "Error",
          description: "Failed to log out. Please try again.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Logged out",
          description: "You have been successfully logged out.",
        });
        navigate("/");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred during logout.",
        variant: "destructive",
      });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const fetchCourseMaterials = async () => {
    if (!courseId) {
      toast({
        title: "Error",
        description: "Course ID is missing.",
        variant: "destructive",
      });
      navigate("/student/courses");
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
          description: "Please log in to continue.",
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
          description: "The requested course could not be found.",
          variant: "destructive",
        });
        navigate("/student/courses");
        return;
      }

      setCourse(courseData);

      const { data: enrollmentData, error: enrollmentError } = await supabase
        .from("enrollments")
        .select("id")
        .eq("course_id", courseId)
        .eq("student_id", user.id)
        .maybeSingle();

      if (enrollmentError) {
        toast({
          title: "Error",
          description: "Failed to check enrollment status.",
          variant: "destructive",
        });
        setError("Failed to check enrollment status.");
        return;
      }

      setIsEnrolled(!!enrollmentData);

      if (!enrollmentData) {
        toast({
          title: "Access Denied",
          description: "You must be enrolled to view course materials.",
          variant: "destructive",
        });
        navigate(`/student/courses/${courseId}`);
        return;
      }

      const { data: materialsData, error: materialsError } = await supabase
        .from("course_materials")
        .select("*")
        .eq("course_id", courseId)
        .order("uploaded_at", { ascending: false });

      if (materialsError) {
        toast({
          title: "Error",
          description: "Failed to load course materials.",
          variant: "destructive",
        });
        setError("Failed to load course materials.");
      } else {
        setMaterials(materialsData || []);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
      setError("An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourseMaterials();
  }, [courseId, navigate, toast]);

  const filteredMaterials = materials.filter((material) => {
    if (selectedFileType !== "all" && material.file_type !== selectedFileType)
      return false;
    if (selectedCategory === "all") return true;
    if (selectedCategory === "Uncategorized")
      return !material.category || !material.category.trim();
    return material.category?.trim() === selectedCategory;
  });

  const uniqueCategories = Array.from(
    new Set(
      materials.map((m) =>
        m.category && m.category.trim() ? m.category.trim() : "Uncategorized"
      )
    )
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation Bar */}
      <nav className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-7 w-7 text-primary" />
              <span className="text-xl font-bold bg-gradient-gold bg-clip-text text-transparent">
                Learners' LMS
              </span>
            </div>

            <div className="flex items-center space-x-4">
              <Button
                variant="ghost"
                onClick={() => navigate("/student/dashboard")}
                className="text-sm">
                Dashboard
              </Button>
              <Button
                variant="ghost"
                onClick={() => navigate("/student/my-courses")}
                className="text-sm">
                My Courses
              </Button>
              <Button
                variant="ghost"
                onClick={() => navigate("/student/assignments")}
                className="text-sm">
                Assignments
              </Button>
              <Button
                variant="ghost"
                onClick={() => navigate("/student/courses")}
                className="text-sm">
                Browse Courses
              </Button>
              <Button variant="ghost" className="text-sm">
                Grades
              </Button>

              <Button
                variant="ghost"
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

      <div className="container mx-auto px-4 py-8 space-y-8">
        {/* Page Header */}
        <div className="flex items-center space-x-4">
          <Button
            variant="ghost"
            onClick={() => navigate(`/student/courses/${courseId}`)}
            className="flex items-center space-x-2">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Course</span>
          </Button>
        </div>

        <div className="space-y-2">
          <h1 className="text-4xl font-bold">Course Materials</h1>
          <p className="text-muted-foreground">
            Download materials for this course
          </p>
        </div>

        {/* Filters */}
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <Label htmlFor="file-type-filter">Filter by Type:</Label>
            <Select
              value={selectedFileType}
              onValueChange={setSelectedFileType}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="PDF">PDF</SelectItem>
                <SelectItem value="PPT">PPT/PPTX</SelectItem>
                <SelectItem value="DOC">DOC/DOCX</SelectItem>
                <SelectItem value="TXT">TXT</SelectItem>
                <SelectItem value="ZIP">ZIP</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center space-x-2">
            <Label htmlFor="category-filter">Filter by Category:</Label>
            <Select
              value={selectedCategory}
              onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {uniqueCategories.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-10 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <Card className="text-center py-12">
            <CardContent className="space-y-4">
              <p className="text-destructive">{error}</p>
              <Button onClick={() => navigate("/student/courses")}>
                Back to Courses
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Empty State */}
        {!loading && !error && filteredMaterials.length === 0 && (
          <Card className="text-center py-12">
            <CardContent className="space-y-4">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto" />
              <div>
                <h3 className="text-lg font-semibold">
                  No materials available
                </h3>
                <p className="text-muted-foreground">
                  Your instructor hasn't uploaded any materials for this course
                  yet
                </p>
              </div>
              <Button onClick={() => navigate(`/student/courses/${courseId}`)}>
                Back to Course
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Materials List */}
        {!loading && !error && filteredMaterials.length > 0 && (
          <div className="space-y-6">
            {uniqueCategories.map((category) => {
              const categoryMaterials = filteredMaterials.filter((m) => {
                if (category === "Uncategorized")
                  return !m.category || !m.category.trim();
                return m.category?.trim() === category;
              });
              if (categoryMaterials.length === 0) return null;
              return (
                <div key={category} className="space-y-4">
                  <h3 className="text-xl font-semibold border-b pb-2">
                    {category}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {categoryMaterials.map((material) => (
                      <Card
                        key={material.id}
                        className="hover:border-primary/40 transition-all">
                        <CardHeader>
                          <div className="flex items-start justify-between">
                            {material.file_type === "PDF" ? (
                              <FileText className="h-8 w-8 text-red-500" />
                            ) : (
                              <File className="h-8 w-8 text-blue-500" />
                            )}
                            <Badge variant="secondary">
                              {material.file_type}
                            </Badge>
                          </div>
                          <CardTitle className="text-lg font-semibold">
                            {material.title}
                          </CardTitle>
                          <CardDescription className="flex items-center space-x-1">
                            <Calendar className="h-4 w-4" />
                            <span>
                              Uploaded{" "}
                              {new Date(
                                material.uploaded_at
                              ).toLocaleDateString()}
                            </span>
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <Button
                            variant="hero"
                            onClick={() =>
                              window.open(material.file_url, "_blank")
                            }
                            className="w-full">
                            <Download className="h-4 w-4 mr-2" />
                            Download
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default CourseMaterials;
