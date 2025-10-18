<<<<<<< HEAD
import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  GraduationCap,
  ArrowLeft,
  FileText,
  LogOut,
  User,
  Plus,
  Trash2,
  GripVertical,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Database,
  Question,
  MultipleChoiceQuestion,
  DescriptiveQuestion,
  AssignmentQuestions,
} from "@/integrations/supabase/types";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";

const CreateAssignment = () => {
  const [formData, setFormData] = useState({
    course_id: "",
    title: "",
    description: "",
    due_date: "",
    max_points: "",
  });
  const [assignmentType, setAssignmentType] = useState<"traditional" | "quiz">(
    "traditional"
  );
  const [questions, setQuestions] = useState<Question[]>([]);
  const [courses, setCourses] = useState<
    Database["public"]["Tables"]["courses"]["Row"][]
  >([]);
  const [loading, setLoading] = useState(false);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [searchParams] = useSearchParams();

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
    setLoadingCourses(true);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) {
        toast({
          title: "Error",
          description: "You must be logged in to create assignments",
          variant: "destructive",
        });
        navigate("/auth/login");
        return;
      }

      const { data, error: queryError } = await supabase
        .from("courses")
        .select("*")
        .eq("teacher_id", user.id)
        .order("title", { ascending: true });

      if (queryError) {
        toast({
          title: "Error",
          description: queryError.message,
          variant: "destructive",
        });
        return;
      }

      setCourses(data || []);

      // Pre-select course if provided in URL params
      const courseId = searchParams.get("courseId");
      if (courseId && data?.some((course) => course.id === courseId)) {
        setFormData((prev) => ({ ...prev, course_id: courseId }));
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setLoadingCourses(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const addQuestion = (type: "multiple_choice" | "descriptive") => {
    const newQuestion: Question =
      type === "multiple_choice"
        ? {
            id: crypto.randomUUID(),
            type: "multiple_choice",
            question: "",
            options: ["", ""],
            correctAnswer: 0,
            points: 10,
          }
        : {
            id: crypto.randomUUID(),
            type: "descriptive",
            question: "",
            rubric: "",
            points: 10,
          };
    setQuestions((prev) => [...prev, newQuestion]);
  };

  const updateQuestion = (id: string, updates: Partial<Question>) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, ...updates } : q))
    );
  };

  const deleteQuestion = (id: string) => {
    if (window.confirm("Are you sure you want to delete this question?")) {
      setQuestions((prev) => prev.filter((q) => q.id !== id));
    }
  };

  const addOption = (questionId: string) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (
          q.id === questionId &&
          q.type === "multiple_choice" &&
          q.options.length < 6
        ) {
          return { ...q, options: [...q.options, ""] };
        }
        return q;
      })
    );
  };

  const removeOption = (questionId: string, optionIndex: number) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (
          q.id === questionId &&
          q.type === "multiple_choice" &&
          q.options.length > 2
        ) {
          const newOptions = q.options.filter((_, i) => i !== optionIndex);
          let newCorrectAnswer = q.correctAnswer;
          if (optionIndex < newCorrectAnswer) {
            newCorrectAnswer--;
          } else if (optionIndex === newCorrectAnswer) {
            // Reset to first option if the correct one was deleted
            newCorrectAnswer = 0;
          }
          return { ...q, options: newOptions, correctAnswer: newCorrectAnswer };
        }
        return q;
      })
    );
  };

  const updateOption = (
    questionId: string,
    optionIndex: number,
    value: string
  ) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id === questionId && q.type === "multiple_choice") {
          const newOptions = [...q.options];
          newOptions[optionIndex] = value;
          return { ...q, options: newOptions };
        }
        return q;
      })
    );
  };

  const moveQuestion = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= questions.length) return;

    const updatedQuestions = [...questions];
    const [movedItem] = updatedQuestions.splice(fromIndex, 1);
    updatedQuestions.splice(toIndex, 0, movedItem);

    setQuestions(updatedQuestions);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.course_id) {
      toast({
        title: "Validation Error",
        description: "Please select a course",
=======
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { GraduationCap, ArrowLeft } from "lucide-react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";

const CreateAssignment = () => {
  const { id } = useParams(); // course id
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");

  const createMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('assignments')
        .insert({
          course_id: id,
          title,
          description,
          due_date: dueDate || null,
        });
      
      if (error) throw error;

      // Notify all enrolled students
      const { data: enrollments } = await supabase
        .from('enrollments')
        .select('student_id')
        .eq('course_id', id);

      if (enrollments) {
        const notifications = enrollments.map((enrollment: any) => ({
          user_id: enrollment.student_id,
          message: `New assignment "${title}" has been posted`,
          type: 'assignment',
          related_id: id,
        }));

        await supabase
          .from('notifications')
          .insert(notifications);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['course-assignments'] });
      toast({
        title: "Assignment created",
        description: "Students have been notified about the new assignment.",
      });
      navigate(`/teacher/courses/${id}`);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create assignment.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title || !description) {
      toast({
        title: "Missing fields",
        description: "Please fill in all required fields.",
>>>>>>> 4bf0dd9b78819883adc79f7c0bf9c00b2f718655
        variant: "destructive",
      });
      return;
    }
<<<<<<< HEAD

    // Verify that the selected course exists in the loaded courses
    const selectedCourse = courses.find(
      (course) => course.id === formData.course_id
    );
    if (!selectedCourse) {
      toast({
        title: "Validation Error",
        description:
          "Selected course is not available. Please refresh and try again.",
        variant: "destructive",
      });
      return;
    }

    if (assignmentType === "traditional") {
      if (!formData.title.trim()) {
        toast({
          title: "Validation Error",
          description: "Assignment title is required",
          variant: "destructive",
        });
        return;
      }

      if (
        !formData.max_points ||
        isNaN(parseInt(formData.max_points)) ||
        parseInt(formData.max_points) <= 0
      ) {
        toast({
          title: "Validation Error",
          description: "Maximum points must be a positive number",
          variant: "destructive",
        });
        return;
      }
    } else {
      // Quiz validation
      if (questions.length === 0) {
        toast({
          title: "Validation Error",
          description: "A quiz must have at least one question.",
          variant: "destructive",
        });
        return;
      }
      for (const q of questions) {
        if (!q.question.trim()) {
          toast({
            title: "Validation Error",
            description: `Question text is missing for one or more questions.`,
            variant: "destructive",
          });
          return;
        }
        if (q.points <= 0) {
          toast({
            title: "Validation Error",
            description: `Points must be greater than 0 for all questions.`,
            variant: "destructive",
          });
          return;
        }
        if (q.type === "multiple_choice") {
          if (q.options.length < 2) {
            toast({
              title: "Validation Error",
              description: `Multiple choice questions must have at least 2 options.`,
              variant: "destructive",
            });
            return;
          }
          if (q.options.some((opt) => !opt.trim())) {
            toast({
              title: "Validation Error",
              description: `All options for multiple choice questions must have text.`,
              variant: "destructive",
            });
            return;
          }
          if (q.correctAnswer < 0 || q.correctAnswer >= q.options.length) {
            toast({
              title: "Validation Error",
              description: `A correct answer must be selected for all multiple choice questions.`,
              variant: "destructive",
            });
            return;
          }
        }
        if (q.type === "descriptive" && !q.rubric.trim()) {
          toast({
            title: "Validation Error",
            description: `A rubric is required for all descriptive questions.`,
            variant: "destructive",
          });
          return;
        }
      }
    }

    // Due date validation removed - allowing past dates as per review

    setLoading(true);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) {
        toast({
          title: "Error",
          description: "You must be logged in to create assignments",
          variant: "destructive",
        });
        navigate("/auth/login");
        return;
      }

      const totalPoints =
        assignmentType === "quiz"
          ? questions.reduce((sum, q) => sum + q.points, 0)
          : parseInt(formData.max_points);

      const assignmentPayload: Database["public"]["Tables"]["assignments"]["Insert"] =
        {
          course_id: formData.course_id,
          title: formData.title.trim(),
          due_date: formData.due_date || null,
          max_points: totalPoints,
          assignment_type: assignmentType,
          description:
            assignmentType === "traditional"
              ? formData.description.trim() || null
              : `Quiz with ${questions.length} questions.`,
          questions:
            assignmentType === "quiz"
              ? ({ questions } as unknown as AssignmentQuestions)
              : null,
        };

      if (assignmentType === "quiz" && totalPoints <= 0) {
        toast({
          title: "Validation Error",
          description: "Total points for the quiz must be greater than 0.",
          variant: "destructive",
        });
        return;
      }

      const { error: insertError } = await supabase
        .from("assignments")
        .insert(assignmentPayload);

      if (insertError) {
        toast({
          title: "Error",
          description: insertError.message,
          variant: "destructive",
        });
        return;
      }

      // Create notifications for enrolled students
      try {
        const { data: enrollments, error: enrollmentsError } = await supabase
          .from("enrollments")
          .select("student_id")
          .eq("course_id", formData.course_id);

        if (!enrollmentsError && enrollments && enrollments.length > 0) {
          const notifications = enrollments.map((e) => ({
            user_id: e.student_id,
            type: "assignment",
            title: "New Assignment Posted",
            message: `A new assignment "${formData.title.trim()}" has been posted in the course "${
              selectedCourse.title
            }".`,
          }));

          const { error: notificationError } = await supabase
            .from("notifications")
            .insert(notifications);
          if (notificationError) {
            console.warn("Failed to create notifications:", notificationError);
          }
        }
      } catch (notificationError) {
        // Silently handle notification errors - don't block assignment creation
        console.warn("Failed to create notifications:", notificationError);
      }

      toast({
        title: "Assignment Created",
        description: "Your assignment has been created successfully",
      });
      navigate(`/teacher/courses/${formData.course_id}`);
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const quizTotalPoints = questions.reduce((sum, q) => sum + q.points, 0);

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
=======
    
    createMutation.mutate();
  };

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border bg-card/50 backdrop-blur-lg sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-7 w-7 text-primary" />
            <span className="text-xl font-bold bg-gradient-gold bg-clip-text text-transparent">
              Learners' LMS
            </span>
>>>>>>> 4bf0dd9b78819883adc79f7c0bf9c00b2f718655
          </div>
        </div>
      </nav>

<<<<<<< HEAD
      <div className="min-h-screen flex items-center justify-center px-4 py-8">
        <Card className="w-full max-w-2xl p-8 animate-fade-in">
          {/* Form Header */}
          <div className="text-center mb-8">
            <FileText className="h-12 w-12 text-primary mx-auto mb-4" />
            <h1 className="text-3xl font-bold mb-2">Create New Assignment</h1>
            <p className="text-muted-foreground">
              Fill in the details to create an assignment for your course
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Course Selection */}
            <div className="space-y-2">
              <Label htmlFor="course">Select Course</Label>
              <Select
                value={formData.course_id}
                onValueChange={(value) => handleChange("course_id", value)}
                disabled={loadingCourses}>
                <SelectTrigger className="bg-input border-border">
                  <SelectValue
                    placeholder={
                      loadingCourses ? "Loading courses..." : "Choose a course"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {courses.length === 0 ? (
                    <SelectItem value="" disabled>
                      No courses available
                    </SelectItem>
                  ) : (
                    courses.map((course) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.title}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              {courses.length === 0 && !loadingCourses && (
                <p className="text-sm text-muted-foreground">
                  You need to create a course first.{" "}
                  <Button
                    variant="link"
                    className="p-0 h-auto"
                    onClick={() => navigate("/teacher/courses/new")}>
                    Create one here
                  </Button>
                </p>
              )}
            </div>

            {/* Assignment Type Selection */}
            <div className="space-y-2">
              <Label>Assignment Type</Label>
              <Tabs
                value={assignmentType}
                onValueChange={(value) =>
                  setAssignmentType(value as "traditional" | "quiz")
                }
                className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="traditional">
                    Traditional (File Upload)
                  </TabsTrigger>
                  <TabsTrigger value="quiz">Quiz / Test</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {/* Title Field */}
            <div className="space-y-2">
              <Label htmlFor="title">Assignment Title</Label>
              <Input
                id="title"
                type="text"
                placeholder="e.g., Week 1 Quiz, Final Project"
                value={formData.title}
                onChange={(e) => handleChange("title", e.target.value)}
                required
                className="bg-input border-border"
              />
            </div>

            {assignmentType === "traditional" ? (
              <>
                {/* Description Field */}
                <div className="space-y-2">
                  <Label htmlFor="description">
                    Assignment Description{" "}
                    <span className="text-muted-foreground">(optional)</span>
                  </Label>
                  <Textarea
                    id="description"
                    placeholder="Describe the assignment requirements and objectives..."
                    value={formData.description}
                    onChange={(e) =>
                      handleChange("description", e.target.value)
                    }
                    className="bg-input border-border min-h-32"
                  />
                </div>

                {/* Due Date Field */}
                <div className="space-y-2">
                  <Label htmlFor="due_date">
                    Due Date{" "}
                    <span className="text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="due_date"
                    type="datetime-local"
                    value={formData.due_date}
                    onChange={(e) => handleChange("due_date", e.target.value)}
                    className="bg-input border-border"
                  />
                  <p className="text-xs text-muted-foreground">
                    Leave empty for no due date
                  </p>
                </div>

                {/* Max Points Field */}
                <div className="space-y-2">
                  <Label htmlFor="max_points">Maximum Points</Label>
                  <Input
                    id="max_points"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="e.g., 100"
                    value={formData.max_points}
                    onChange={(e) => handleChange("max_points", e.target.value)}
                    required
                    className="bg-input border-border"
                  />
                </div>
              </>
            ) : (
              <>
                {/* Quiz Builder */}
                <div className="space-y-4 rounded-lg border p-4">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold">Quiz Questions</h3>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">
                        Total Points: {quizTotalPoints}
                      </Badge>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="sm">
                            <Plus className="h-4 w-4 mr-2" />
                            Add Question
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem
                            onClick={() => addQuestion("multiple_choice")}>
                            Multiple Choice
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => addQuestion("descriptive")}>
                            Descriptive
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {questions.length === 0 ? (
                    <p className="text-muted-foreground text-center py-4">
                      No questions added yet. Click "Add Question" to start.
                    </p>
                  ) : (
                    <Accordion
                      type="multiple"
                      className="w-full"
                      defaultValue={questions.map((q) => q.id)}>
                      {questions.map((q, index) => (
                        <AccordionItem key={q.id} value={q.id}>
                          <AccordionTrigger>
                            <div className="flex items-center gap-2 w-full">
                              <GripVertical className="h-5 w-5 text-muted-foreground cursor-grab" />
                              <span className="flex-1 text-left">
                                Question {index + 1}
                              </span>
                              <Badge
                                variant="outline"
                                className="hidden sm:inline-flex">
                                {q.type === "multiple_choice"
                                  ? "MCQ"
                                  : "Descriptive"}
                              </Badge>
                              <Badge
                                variant="outline"
                                className="hidden sm:inline-flex">
                                {q.points} pts
                              </Badge>
                              <div className="flex items-center gap-1 ml-auto mr-2">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveQuestion(index, index - 1);
                                  }}
                                  disabled={index === 0}>
                                  <ArrowUp className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveQuestion(index, index + 1);
                                  }}
                                  disabled={index === questions.length - 1}>
                                  <ArrowDown className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </AccordionTrigger>
                          <AccordionContent className="p-4 bg-muted/50 rounded-b-md">
                            <div className="space-y-4">
                              <div className="space-y-2">
                                <Label>Question Text</Label>
                                <Textarea
                                  value={q.question}
                                  onChange={(e) =>
                                    updateQuestion(q.id, {
                                      question: e.target.value,
                                    })
                                  }
                                />
                              </div>

                              {q.type === "multiple_choice" && (
                                <div className="space-y-2">
                                  <Label>Options & Correct Answer</Label>
                                  <RadioGroup
                                    value={q.correctAnswer.toString()}
                                    onValueChange={(val) =>
                                      updateQuestion(q.id, {
                                        correctAnswer: parseInt(val),
                                      })
                                    }>
                                    {q.options.map((opt, optIndex) => (
                                      <div
                                        key={optIndex}
                                        className="flex items-center gap-2">
                                        <RadioGroupItem
                                          value={optIndex.toString()}
                                          id={`${q.id}-opt-${optIndex}`}
                                        />
                                        <Input
                                          value={opt}
                                          onChange={(e) =>
                                            updateOption(
                                              q.id,
                                              optIndex,
                                              e.target.value
                                            )
                                          }
                                          placeholder={`Option ${optIndex + 1}`}
                                        />
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          onClick={() =>
                                            removeOption(q.id, optIndex)
                                          }
                                          disabled={q.options.length <= 2}>
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    ))}
                                  </RadioGroup>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => addOption(q.id)}
                                    disabled={q.options.length >= 6}>
                                    <Plus className="h-4 w-4 mr-2" /> Add Option
                                  </Button>
                                </div>
                              )}

                              {q.type === "descriptive" && (
                                <div className="space-y-2">
                                  <Label>Grading Rubric</Label>
                                  <Textarea
                                    value={q.rubric}
                                    onChange={(e) =>
                                      updateQuestion(q.id, {
                                        rubric: e.target.value,
                                      })
                                    }
                                  />
                                </div>
                              )}

                              <div className="flex justify-between items-center">
                                <div className="space-y-2 w-32">
                                  <Label>Points</Label>
                                  <Input
                                    type="number"
                                    value={q.points}
                                    onChange={(e) =>
                                      updateQuestion(q.id, {
                                        points: parseInt(e.target.value) || 0,
                                      })
                                    }
                                    min="1"
                                  />
                                </div>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => deleteQuestion(q.id)}>
                                  <Trash2 className="h-4 w-4 mr-2" /> Delete
                                  Question
                                </Button>
                              </div>
                            </div>
                          </AccordionContent>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  )}
                </div>

                {/* Due Date Field */}
                <div className="space-y-2">
                  <Label htmlFor="due_date">
                    Due Date{" "}
                    <span className="text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="due_date"
                    type="datetime-local"
                    value={formData.due_date}
                    onChange={(e) => handleChange("due_date", e.target.value)}
                    className="bg-input border-border"
                  />
                  <p className="text-xs text-muted-foreground">
                    Leave empty for no due date
                  </p>
                </div>

                {/* Max Points Field (Read-only for quiz) */}
                <div className="space-y-2">
                  <Label htmlFor="max_points">Maximum Points</Label>
                  <Input
                    id="max_points"
                    type="number"
                    value={quizTotalPoints}
                    readOnly
                    disabled
                    className="bg-muted border-border"
                  />
                  <p className="text-xs text-muted-foreground">
                    Total points are calculated from the sum of all question
                    points.
                  </p>
                </div>
              </>
            )}

            {/* Form Actions */}
            <div className="flex gap-4 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/teacher/courses")}
                disabled={loading || loadingCourses}
                className="flex-1">
=======
      <div className="container mx-auto px-4 py-8 max-w-3xl">
        <Link to={`/teacher/courses/${id}`}>
          <Button variant="ghost" className="mb-6">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Course
          </Button>
        </Link>

        <div className="mb-6">
          <h1 className="text-4xl font-bold mb-2">Create Assignment</h1>
          <p className="text-muted-foreground">Create a new assignment for students</p>
        </div>

        <Card className="p-6 bg-card border-border">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="title">Assignment Title *</Label>
              <Input
                id="title"
                placeholder="e.g., Chapter 3 Quiz"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description *</Label>
              <Textarea
                id="description"
                placeholder="Describe the assignment requirements..."
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="dueDate">Due Date (optional)</Label>
              <Input
                id="dueDate"
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="flex gap-4">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => navigate(`/teacher/courses/${id}`)}
              >
>>>>>>> 4bf0dd9b78819883adc79f7c0bf9c00b2f718655
                Cancel
              </Button>
              <Button
                type="submit"
<<<<<<< HEAD
                variant="hero"
                disabled={loading || loadingCourses}
                className="flex-1">
                {loading ? "Creating..." : "Create Assignment"}
=======
                className="flex-1 bg-gradient-gold"
                disabled={createMutation.isPending}
              >
                {createMutation.isPending ? 'Creating...' : 'Create Assignment'}
>>>>>>> 4bf0dd9b78819883adc79f7c0bf9c00b2f718655
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
};

export default CreateAssignment;
