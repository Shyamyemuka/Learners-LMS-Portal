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
import { Input } from "@/components/ui/input";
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
  Upload,
  FileText,
  Download,
  Trash2,
  Calendar,
  LogOut,
  User,
  File,
  FileType,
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
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [materialTitle, setMaterialTitle] = useState("");
  const [materialCategory, setMaterialCategory] = useState("");
  const [selectedFileType, setSelectedFileType] = useState<string | "all">(
    "all"
  );
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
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
        navigate("/teacher/courses");
        return;
      }

      if (courseData.teacher_id !== user.id) {
        toast({
          title: "Unauthorized",
          description: "You do not have permission to view this course.",
          variant: "destructive",
        });
        navigate("/teacher/courses");
        return;
      }

      setCourse(courseData);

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

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "File Too Large",
        description: "File size must be less than 10MB.",
        variant: "destructive",
      });
      return;
    }

    // Validate file type
    const allowedTypes = [
      "application/pdf",
      "application/vnd.ms-powerpoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
      "application/zip",
    ];
    const allowedExtensions = [
      ".pdf",
      ".ppt",
      ".pptx",
      ".doc",
      ".docx",
      ".txt",
      ".zip",
    ];

    const isValidType =
      allowedTypes.includes(file.type) ||
      allowedExtensions.some((ext) => file.name.toLowerCase().endsWith(ext));

    if (!isValidType) {
      toast({
        title: "Invalid File Type",
        description:
          "Please select a valid file type: PDF, PPT, PPTX, DOC, DOCX, TXT, or ZIP.",
        variant: "destructive",
      });
      return;
    }

    setSelectedFile(file);
    if (!materialTitle) {
      setMaterialTitle(file.name.replace(/\.[^/.]+$/, ""));
    }
  };

  const handleUpload = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!selectedFile || !materialTitle.trim()) {
      toast({
        title: "Validation Error",
        description: "Please provide both a file and a title.",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);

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
        return;
      }

      const categorySlug = (materialCategory || "uncategorized")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-");
      const fileName = `${user.id}_${courseId}_${Date.now()}_${
        selectedFile.name
      }`;
      const key = `${courseId}/${categorySlug}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("course-materials")
        .upload(key, selectedFile, { cacheControl: "3600", upsert: false });

      if (uploadError) {
        toast({
          title: "Upload Failed",
          description: "Failed to upload the file. Please try again.",
          variant: "destructive",
        });
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("course-materials").getPublicUrl(key);

      let fileType = "OTHER";
      if (
        selectedFile.type === "application/pdf" ||
        selectedFile.name.toLowerCase().endsWith(".pdf")
      ) {
        fileType = "PDF";
      } else if (
        selectedFile.type.includes("powerpoint") ||
        selectedFile.name.toLowerCase().endsWith(".ppt") ||
        selectedFile.name.toLowerCase().endsWith(".pptx")
      ) {
        fileType = "PPT";
      } else if (
        selectedFile.type.includes("word") ||
        selectedFile.name.toLowerCase().endsWith(".doc") ||
        selectedFile.name.toLowerCase().endsWith(".docx")
      ) {
        fileType = "DOC";
      } else if (
        selectedFile.type === "text/plain" ||
        selectedFile.name.toLowerCase().endsWith(".txt")
      ) {
        fileType = "TXT";
      } else if (
        selectedFile.type === "application/zip" ||
        selectedFile.name.toLowerCase().endsWith(".zip")
      ) {
        fileType = "ZIP";
      }

      const { error: insertError } = await supabase
        .from("course_materials")
        .insert({
          course_id: courseId,
          title: materialTitle.trim(),
          file_url: publicUrl,
          file_type: fileType,
          category: materialCategory.trim() || null,
          file_key: key,
        });

      if (insertError) {
        await supabase.storage.from("course-materials").remove([fileName]);
        toast({
          title: "Upload Failed",
          description: "Failed to save material information. Please try again.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Material uploaded successfully.",
      });

      setSelectedFile(null);
      setMaterialTitle("");
      setMaterialCategory("");
      fetchCourseMaterials();
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred during upload.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (materialId: string, fileKey: string) => {
    if (!window.confirm("Are you sure you want to delete this material?")) {
      return;
    }

    try {
      const { error: deleteError } = await supabase
        .from("course_materials")
        .delete()
        .eq("id", materialId);

      if (deleteError) {
        toast({
          title: "Delete Failed",
          description: "Failed to delete the material.",
          variant: "destructive",
        });
        return;
      }

      if (fileKey) {
        await supabase.storage.from("course-materials").remove([fileKey]);
      }

      toast({
        title: "Success",
        description: "Material deleted successfully.",
      });

      fetchCourseMaterials();
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred during deletion.",
        variant: "destructive",
      });
    }
  };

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
                onClick={() => navigate("/teacher/dashboard")}
                className="text-sm">
                Dashboard
              </Button>
              <Button
                variant="ghost"
                onClick={() => navigate("/teacher/courses")}
                className="text-sm">
                My Courses
              </Button>
              <Button
                variant="ghost"
                onClick={() => navigate("/teacher/assignments")}
                className="text-sm">
                Assignments
              </Button>
              <Button
                variant="ghost"
                className="text-sm"
                onClick={() => navigate("/teacher/students")}>
                Students
              </Button>
              <Button
                variant="ghost"
                className="text-sm"
                onClick={() => navigate("/teacher/analytics")}>
                Analytics
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="relative h-8 w-8 rounded-full">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-medium">
                      {getInitials(profile?.full_name || "")}
                    </div>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">
                        {profile?.full_name}
                      </p>
                      <p className="text-xs leading-none text-muted-foreground">
                        {profile?.email}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => navigate("/teacher/profile")}>
                    <User className="mr-2 h-4 w-4" />
                    <span>Profile</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={handleLogout}
                    disabled={isLoggingOut}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>{isLoggingOut ? "Logging out..." : "Log out"}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </nav>

      <div className="container mx-auto px-4 py-8 space-y-8">
        {/* Page Header */}
        <div className="flex items-center space-x-4">
          <Button
            variant="ghost"
            onClick={() => navigate(`/teacher/courses/${courseId}`)}
            className="flex items-center space-x-2">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Course</span>
          </Button>
        </div>

        <div className="space-y-2">
          <h1 className="text-4xl font-bold">Course Materials</h1>
          <p className="text-muted-foreground">
            Upload and manage materials for your course
          </p>
        </div>

        {/* Upload Form */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Upload New Material</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Material Title</Label>
                <Input
                  id="title"
                  placeholder="e.g., Week 1 Lecture Notes"
                  value={materialTitle}
                  onChange={(e) => setMaterialTitle(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="category">Category (Optional)</Label>
                <Input
                  id="category"
                  placeholder="e.g., Lectures, Assignments, Resources"
                  value={materialCategory}
                  onChange={(e) => setMaterialCategory(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="file">Select File</Label>
                <Input
                  id="file"
                  type="file"
                  accept=".pdf,.ppt,.pptx,.doc,.docx,.txt,.zip"
                  onChange={handleFileSelect}
                  required
                />
                {selectedFile && (
                  <p className="text-sm text-muted-foreground">
                    Selected: {selectedFile.name} (
                    {(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  Accepted formats: PDF, PPT, PPTX, DOC, DOCX, TXT, ZIP (Max
                  10MB)
                </p>
              </div>

              <div className="flex space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setSelectedFile(null);
                    setMaterialTitle("");
                    setMaterialCategory("");
                  }}
                  disabled={uploading}>
                  Cancel
                </Button>
                <Button type="submit" disabled={uploading}>
                  {uploading ? "Uploading..." : "Upload Material"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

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
            <CardContent>
              <p className="text-destructive">{error}</p>
            </CardContent>
          </Card>
        )}

        {/* Empty State */}
        {!loading && !error && filteredMaterials.length === 0 && (
          <Card className="text-center py-12">
            <CardContent className="space-y-4">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto" />
              <div>
                <h3 className="text-lg font-semibold">No materials yet</h3>
                <p className="text-muted-foreground">
                  Upload your first course material to get started
                </p>
              </div>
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
                          <div className="flex space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                window.open(material.file_url, "_blank")
                              }
                              className="flex-1">
                              <Download className="h-4 w-4 mr-2" />
                              Download
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                handleDelete(
                                  material.id,
                                  material.file_key || ""
                                )
                              }>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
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
