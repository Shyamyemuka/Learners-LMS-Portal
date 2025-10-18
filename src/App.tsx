import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing";
import RoleSelect from "./pages/auth/RoleSelect";
import Login from "./pages/auth/Login";
import SignupStudent from "./pages/auth/SignupStudent";
import SignupTeacher from "./pages/auth/SignupTeacher";
import StudentDashboard from "./pages/student/Dashboard";
import TeacherDashboard from "./pages/teacher/Dashboard";
<<<<<<< HEAD
import Courses from "./pages/teacher/Courses";
import CreateCourse from "./pages/teacher/CreateCourse";
import CourseDetail from "./pages/teacher/CourseDetail";
import CourseGrades from "./pages/teacher/CourseGrades";
import Assignments from "./pages/teacher/Assignments";
import CreateAssignment from "./pages/teacher/CreateAssignment";
import AssignmentDetail from "./pages/teacher/AssignmentDetail";
import EditAssignment from "./pages/teacher/EditAssignment";
import GradeSubmission from "./pages/teacher/GradeSubmission";
=======
import TeacherCourses from "./pages/teacher/Courses";
import CreateCourse from "./pages/teacher/CreateCourse";
import CourseDetails from "./pages/teacher/CourseDetails";
import CreateAssignment from "./pages/teacher/CreateAssignment";
import AssignmentSubmissions from "./pages/teacher/AssignmentSubmissions";
import Approvals from "./pages/teacher/Approvals";
>>>>>>> 4bf0dd9b78819883adc79f7c0bf9c00b2f718655
import NotFound from "./pages/NotFound";
import StudentCourses from "./pages/student/Courses";
import StudentMyCourses from "./pages/student/MyCourses";
import StudentCourseDetail from "./pages/student/CourseDetail";
import StudentAssignments from "./pages/student/Assignments";
import SubmitAssignment from "./pages/student/SubmitAssignment";
import StudentGrades from "./pages/student/Grades";
import TeacherCourseMaterials from "./pages/teacher/CourseMaterials";
import StudentCourseMaterials from "./pages/student/CourseMaterials";
import Discussions from "./pages/common/Discussions";
import NotificationPreferences from "./pages/NotificationPreferences";
import PendingApprovals from "./pages/teacher/PendingApprovals";
import Students from "./pages/teacher/Students";
import Analytics from "./pages/teacher/Analytics";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/auth/role-select" element={<RoleSelect />} />
          <Route path="/auth/login" element={<Login />} />
          <Route path="/auth/signup/student" element={<SignupStudent />} />
          <Route path="/auth/signup/teacher" element={<SignupTeacher />} />
          <Route path="/student/dashboard" element={<StudentDashboard />} />
          <Route path="/student/courses" element={<StudentCourses />} />
          <Route path="/student/my-courses" element={<StudentMyCourses />} />
          <Route path="/student/courses/:id" element={<StudentCourseDetail />} />
          <Route path="/student/courses/:id/materials" element={<StudentCourseMaterials />} />
          <Route path="/student/courses/:id/discussions" element={<Discussions />} />
          <Route path="/student/assignments" element={<StudentAssignments />} />
          <Route path="/student/assignments/:id/submit" element={<SubmitAssignment />} />
          <Route path="/student/grades" element={<StudentGrades />} />
          <Route path="/teacher/dashboard" element={<TeacherDashboard />} />
<<<<<<< HEAD
          <Route path="/teacher/courses" element={<Courses />} />
          <Route path="/teacher/courses/new" element={<CreateCourse />} />
          <Route path="/teacher/courses/:id" element={<CourseDetail />} />
          <Route path="/teacher/courses/:id/grades" element={<CourseGrades />} />
          <Route path="/teacher/courses/:id/materials" element={<TeacherCourseMaterials />} />
          <Route path="/teacher/courses/:id/discussions" element={<Discussions />} />
          <Route path="/teacher/assignments" element={<Assignments />} />
          <Route path="/teacher/assignments/new" element={<CreateAssignment />} />
          <Route path="/teacher/assignments/:id" element={<AssignmentDetail />} />
          <Route path="/teacher/assignments/:id/edit" element={<EditAssignment />} />
          <Route path="/teacher/assignments/:assignmentId/submissions/:submissionId/grade" element={<GradeSubmission />} />
          <Route path="/teacher/approvals" element={<PendingApprovals />} />
          <Route path="/teacher/students" element={<Students />} />
          <Route path="/teacher/analytics" element={<Analytics />} />
          <Route path="/settings/notifications" element={<NotificationPreferences />} />
=======
          <Route path="/teacher/courses" element={<TeacherCourses />} />
          <Route path="/teacher/courses/create" element={<CreateCourse />} />
          <Route path="/teacher/courses/:id" element={<CourseDetails />} />
          <Route path="/teacher/courses/:id/assignments/create" element={<CreateAssignment />} />
          <Route path="/teacher/assignments/:id/submissions" element={<AssignmentSubmissions />} />
          <Route path="/teacher/approvals" element={<Approvals />} />
>>>>>>> 4bf0dd9b78819883adc79f7c0bf9c00b2f718655
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
