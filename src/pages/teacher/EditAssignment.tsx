import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import {
  GraduationCap,
  ArrowLeft,
  FileText,
  LogOut,
  User,
  Plus,
  Trash2,
  GripVertical,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Database,
  Question,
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
import { Skeleton } from "@/components/ui/skeleton";

const EditAssignment = () => {
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    due_date: "",
    max_points: "",
  });
  const [assignmentType, setAssignmentType] = useState<"traditional" | "quiz">(
    "traditional"
  );
  const [questions, setQuestions] = useState<Question[]>([]);
  const [assignment, setAssignment] = useState<
    Database["public"]["Tables"]["assignments"]["Row"] | null
  >(null);
  const [loading, setLoading] = useState(false);
  const [loadingAssignment, setLoadingAssignment] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { id: assignmentId } = useParams<{ id: string }>();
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

  const fetchAssignment = async () => {
    if (!assignmentId) {
      toast({
        title: "Error",
        description: "Assignment ID is required",
        variant: "destructive",
      });
      navigate("/teacher/assignments");
      return;
    }

    setLoadingAssignment(true);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) {
        toast({
          title: "Error",
          description: "You must be logged in to edit assignments",
          variant: "destructive",
        });
        navigate("/auth/login");
        return;
      }

      const { data: assignmentData, error: assignmentError } = await supabase
        .from("assignments")
        .select("*")
        .eq("id", assignmentId)
        .single();

      if (assignmentError) {
        toast({
          title: "Error",
          description: assignmentError.message,
          variant: "destructive",
        });
        navigate("/teacher/assignments");
        return;
      }

      // Fetch course to verify ownership
      const { data: courseData, error: courseError } = await supabase
        .from("courses")
        .select("teacher_id")
        .eq("id", assignmentData.course_id)
        .single();

      if (courseError) {
        toast({
          title: "Error",
          description: courseError.message,
          variant: "destructive",
        });
        return;
      }

      if (courseData.teacher_id !== user.id) {
        toast({
          title: "Unauthorized",
          description: "You can only edit assignments for your own courses",
          variant: "destructive",
        });
        navigate("/teacher/courses");
        return;
      }
      const assignmentType = assignmentData.assignment_type as
        | "traditional"
        | "quiz";

      setAssignment(assignmentData);

      // Prefill form
      const dueDateFormatted = assignmentData.due_date
        ? new Date(assignmentData.due_date).toISOString().slice(0, 16)
        : "";
      setFormData({
        title: assignmentData.title,
        description: assignmentData.description || "",
        due_date: dueDateFormatted,
        max_points: assignmentData.max_points.toString(),
      });

      setAssignmentType(assignmentType);
      if (assignmentType === "quiz" && assignmentData.questions) {
        const parsedQuestions = (
          assignmentData.questions as unknown as AssignmentQuestions
        ).questions;
        setQuestions(parsedQuestions || []);
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setLoadingAssignment(false);
    }
  };

  useEffect(() => {
    fetchAssignment();
  }, [assignmentId]);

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
    const updatedQuestions = [...questions];
    const [movedItem] = updatedQuestions.splice(fromIndex, 1);
    updatedQuestions.splice(toIndex, 0, movedItem);
    setQuestions(updatedQuestions);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!assignment) return;

    if (!formData.title.trim()) {
      toast({
        title: "Validation Error",
        description: "Assignment title is required",
        variant: "destructive",
      });
      return;
    }

    let updatePayload: Database["public"]["Tables"]["assignments"]["Update"] =
      {};

    if (assignmentType === "traditional") {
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
      updatePayload = {
        title: formData.title.trim(),
        description: formData.description.trim() || null,
        due_date: formData.due_date || null,
        max_points: parseInt(formData.max_points),
      };
    } else {
      // Quiz validation and payload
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
        }
      }

      const totalPoints = questions.reduce((sum, q) => sum + q.points, 0);
      if (totalPoints <= 0) {
        toast({
          title: "Validation Error",
          description: "Total points for the quiz must be greater than 0.",
          variant: "destructive",
        });
        return;
      }

      updatePayload = {
        title: formData.title.trim(),
        due_date: formData.due_date || null,
        max_points: totalPoints,
        questions: { questions } as unknown as AssignmentQuestions,
        description: `Quiz with ${questions.length} questions.`,
      };
    }

    setLoading(true);
    try {
      const { error: updateError } = await supabase
        .from("assignments")
        .update(updatePayload)
        .eq("id", assignmentId);

      if (updateError) {
        toast({
          title: "Error",
          description: updateError.message,
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      toast({
        title: "Assignment Updated",
        description: "Your assignment has been updated successfully",
      });
      navigate(`/teacher/assignments/${assignmentId}`);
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
          </div>
        </div>
      </nav>

      <div className="min-h-screen flex items-center justify-center px-4 py-8">
        <Card className="w-full max-w-2xl p-8 animate-fade-in">
          {/* Form Header */}
          <div className="text-center mb-8">
            <FileText className="h-12 w-12 text-primary mx-auto mb-4" />
            <h1 className="text-3xl font-bold mb-2">Edit Assignment</h1>
            <p className="text-muted-foreground">
              Update the assignment details
            </p>
          </div>

          {loadingAssignment ? (
            <div className="space-y-4">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : (
            /* Form */
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label>Assignment Type</Label>
                <Badge variant="secondary" className="capitalize text-base">
                  {assignmentType}
                </Badge>
                <p className="text-xs text-muted-foreground">
                  Assignment type cannot be changed after creation.
                </p>
              </div>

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
                  <div className="space-y-2">
                    <Label htmlFor="max_points">Maximum Points</Label>
                    <Input
                      id="max_points"
                      type="number"
                      min="1"
                      step="1"
                      placeholder="e.g., 100"
                      value={formData.max_points}
                      onChange={(e) =>
                        handleChange("max_points", e.target.value)
                      }
                      required
                      className="bg-input border-border"
                    />
                  </div>
                </>
              ) : (
                <>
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
                        No questions yet.
                      </p>
                    ) : (
                      <Accordion
                        type="multiple"
                        className="w-full"
                        defaultValue={questions.map((q) => q.id)}>
                        {questions.map((q, index) => (
                          <AccordionItem key={q.id} value={q.id}>
                            <AccordionTrigger>
                              <div className="flex items-center gap-2">
                                <GripVertical className="h-5 w-5 text-muted-foreground cursor-grab" />
                                <span>Question {index + 1}</span>
                                <Badge variant="outline">
                                  {q.type === "multiple_choice"
                                    ? "MCQ"
                                    : "Descriptive"}
                                </Badge>
                                <Badge variant="outline">{q.points} pts</Badge>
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
                                            placeholder={`Option ${
                                              optIndex + 1
                                            }`}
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
                                      <Plus className="h-4 w-4 mr-2" /> Add
                                      Option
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
                  </div>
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
                  onClick={() =>
                    navigate(`/teacher/assignments/${assignmentId}`)
                  }
                  disabled={loading}
                  className="flex-1">
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="hero"
                  disabled={loading}
                  className="flex-1">
                  {loading ? "Updating..." : "Update Assignment"}
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
};

export default EditAssignment;
