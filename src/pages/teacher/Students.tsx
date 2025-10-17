import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  GraduationCap,
  Users,
  Search,
  Mail,
  BookOpen,
  Calendar,
  LogOut,
  User,
  Filter,
  CheckCircle,
  Clock,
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

type StudentWithEnrollments =
  Database["public"]["Tables"]["profiles"]["Row"] & {
    enrollment_count: number;
    enrollments: {
      course_id: string;
      course_title: string;
      enrolled_at: string | null;
    }[];
  };

const Students = () => {
  const [students, setStudents] = useState<StudentWithEnrollments[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [enrollmentFilter, setEnrollmentFilter] = useState<
    "all" | "enrolled" | "not-enrolled"
  >("all");
  const [approvalFilter, setApprovalFilter] = useState<
    "all" | "approved" | "pending"
  >("all");
  const [isLoggingOut, setIsLoggingOut] = useState(false);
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

  const fetchStudents = async () => {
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
          description: "You must be logged in to view students",
          variant: "destructive",
        });
        setError("Authentication required");
        navigate("/auth/login");
        return;
      }

      const { data: studentsData, error: studentsError } = await supabase
        .from("profiles")
        .select("*")
        .eq("role", "student")
        .order("created_at", { ascending: false });

      if (studentsError) throw studentsError;

      const studentIds = studentsData.map((s) => s.id);

      const { data: enrollmentsData, error: enrollmentsError } = await supabase
        .from("enrollments")
        .select(
          `
          student_id,
          enrolled_at,
          course_id,
          courses (
            id,
            title
          )
        `
        )
        .in("student_id", studentIds);

      if (enrollmentsError) throw enrollmentsError;

      const enrollmentsByStudent = enrollmentsData.reduce(
        (acc, enrollment) => {
          if (!acc[enrollment.student_id]) {
            acc[enrollment.student_id] = [];
          }
          acc[enrollment.student_id].push({
            course_id: enrollment.course_id,
            course_title:
              (enrollment.courses as { title: string } | null)?.title ??
              "Unknown Course",
            enrolled_at: enrollment.enrolled_at,
          });
          return acc;
        },
        {} as Record<
          string,
          {
            course_id: string;
            course_title: string;
            enrolled_at: string | null;
          }[]
        >
      );

      const studentsWithDetails: StudentWithEnrollments[] = studentsData.map(
        (student) => ({
          ...student,
          enrollments: enrollmentsByStudent[student.id] || [],
          enrollment_count: (enrollmentsByStudent[student.id] || []).length,
        })
      );

      setStudents(studentsWithDetails);
    } catch (err: any) {
      const isSchemaError =
        err.message.includes("schema cache") ||
        err.message.includes("could not find the table");
      const errorMessage = isSchemaError
        ? "Unable to load students. Please refresh the page. If the problem persists, contact support."
        : "Unable to load students. Please refresh the page or contact support if the issue persists.";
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
    fetchStudents();
  }, []);

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const searchMatch =
        (student.full_name || "")
          .toLowerCase()
          .includes(searchQuery.toLowerCase()) ||
        (student.email || "").toLowerCase().includes(searchQuery.toLowerCase());

      const enrollmentMatch =
        enrollmentFilter === "all" ||
        (enrollmentFilter === "enrolled" && student.enrollment_count > 0) ||
        (enrollmentFilter === "not-enrolled" && student.enrollment_count === 0);

      const approvalMatch =
        approvalFilter === "all" ||
        (approvalFilter === "approved" && student.is_approved) ||
        (approvalFilter === "pending" && !student.is_approved);

      return searchMatch && enrollmentMatch && approvalMatch;
    });
  }, [students, searchQuery, enrollmentFilter, approvalFilter]);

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
              <Button variant="default" size="sm">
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
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold">Students</h1>
            <p className="text-muted-foreground">
              Manage and view all students
            </p>
          </div>
          <Badge variant="secondary" className="text-lg">
            {filteredStudents.length} students
          </Badge>
        </div>

        <Card>
          <CardContent className="p-4 flex flex-col md:flex-row items-center gap-4">
            <div className="relative w-full md:w-auto md:flex-grow">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or email..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-4 w-full md:w-auto">
              <Select
                value={enrollmentFilter}
                onValueChange={(value) => setEnrollmentFilter(value as any)}>
                <SelectTrigger className="w-full md:w-48">
                  <SelectValue placeholder="Enrollment Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Enrollments</SelectItem>
                  <SelectItem value="enrolled">Enrolled</SelectItem>
                  <SelectItem value="not-enrolled">Not Enrolled</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={approvalFilter}
                onValueChange={(value) => setApprovalFilter(value as any)}>
                <SelectTrigger className="w-full md:w-48">
                  <SelectValue placeholder="Approval Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Approvals</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {loading && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="hidden md:table-cell">Email</TableHead>
                <TableHead>Approval Status</TableHead>
                <TableHead>Courses Enrolled</TableHead>
                <TableHead>Joined Date</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell>
                    <Skeleton className="h-5 w-32" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-5 w-40" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-5 w-20" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-5 w-16" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-5 w-24" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-8 w-24" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {!loading && error && (
          <Card className="p-12 text-center">
            <h2 className="text-2xl font-bold mb-2">Error Loading Students</h2>
            <p className="text-muted-foreground mb-6">{error}</p>
            <Button variant="hero" onClick={fetchStudents}>
              Try Again
            </Button>
          </Card>
        )}

        {!loading && !error && filteredStudents.length === 0 && (
          <Card className="p-12 text-center">
            <Users className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-2">No students found</h2>
            <p className="text-muted-foreground">
              {searchQuery ||
              enrollmentFilter !== "all" ||
              approvalFilter !== "all"
                ? "Try adjusting your search or filters."
                : "No students have registered yet."}
            </p>
          </Card>
        )}

        {!loading && !error && filteredStudents.length > 0 && (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden md:table-cell">Email</TableHead>
                  <TableHead>Approval Status</TableHead>
                  <TableHead>Enrollment Status</TableHead>
                  <TableHead>Courses Enrolled</TableHead>
                  <TableHead>Joined Date</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents.map((student) => (
                  <TableRow key={student.id} className="hover:bg-muted/50">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="text-sm font-semibold text-primary">
                            {getInitials(student.full_name)}
                          </span>
                        </div>
                        <span className="font-medium">{student.full_name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <a
                        href={`mailto:${student.email}`}
                        className="flex items-center gap-2 text-muted-foreground hover:text-primary">
                        <Mail className="h-4 w-4" />
                        {student.email}
                      </a>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={student.is_approved ? "default" : "secondary"}>
                        {student.is_approved ? (
                          <CheckCircle className="h-3 w-3 mr-1" />
                        ) : (
                          <Clock className="h-3 w-3 mr-1" />
                        )}
                        {student.is_approved ? "Approved" : "Pending"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          student.enrollment_count > 0 ? "default" : "secondary"
                        }>
                        {student.enrollment_count > 0
                          ? "Enrolled"
                          : "Not Enrolled"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <BookOpen className="h-4 w-4" />
                        {student.enrollments
                          .slice(0, 2)
                          .map((enrollment) => enrollment.course_title)
                          .join(", ")}
                        {student.enrollments.length > 2
                          ? ` +${student.enrollments.length - 2} more`
                          : ""}
                      </div>
                      <div>{/*{student.enrollment_count}*/}</div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        {new Date(student.created_at!).toLocaleDateString()}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button variant="outline" size="sm">
                        View Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    </div>
  );
};

export default Students;
