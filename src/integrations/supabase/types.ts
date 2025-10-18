export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      approval_logs: {
        Row: {
          action: string
          approved_by: string
          approved_user_id: string
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Insert: {
          action: string
          approved_by: string
          approved_user_id: string
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          action?: string
          approved_by?: string
          approved_user_id?: string
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      assignments: {
        Row: {
<<<<<<< HEAD
          id: string
          course_id: string
          title: string
          description: string | null
          due_date: string | null
          max_points: number
          created_at: string | null
          assignment_type: string
          questions: Json | null
        }
        Insert: {
          id?: string
          course_id: string
          title: string
          description?: string | null
          due_date?: string | null
          max_points: number
          created_at?: string | null
          assignment_type?: string
          questions?: Json | null
        }
        Update: {
          id?: string
          course_id?: string
          title?: string
          description?: string | null
          due_date?: string | null
          max_points?: number
          created_at?: string | null
          assignment_type?: string
          questions?: Json | null
        }
        Relationships: []
      }
      course_materials: {
        Row: {
          id: string
          course_id: string
          title: string
          file_url: string
          file_type: string
          uploaded_at: string | null
          category: string | null
          file_key: string | null
        }
        Insert: {
          id?: string
          course_id: string
          title: string
          file_url: string
          file_type: string
          uploaded_at?: string | null
          category?: string | null
          file_key?: string | null
        }
        Update: {
          id?: string
          course_id?: string
          title?: string
          file_url?: string
          file_type?: string
          uploaded_at?: string | null
          category?: string | null
          file_key?: string | null
        }
        Relationships: []
      }
      courses: {
        Row: {
          id: string
          title: string
          description: string | null
          teacher_id: string
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          title: string
          description?: string | null
          teacher_id: string
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          title?: string
          description?: string | null
          teacher_id?: string
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      discussion_replies: {
        Row: {
          id: string
          discussion_id: string
          user_id: string
          content: string
          created_at: string | null
        }
        Insert: {
          id?: string
          discussion_id: string
          user_id: string
          content: string
          created_at?: string | null
        }
        Update: {
          id?: string
          discussion_id?: string
          user_id?: string
          content: string
          created_at?: string | null
        }
        Relationships: []
      }
      discussions: {
        Row: {
          id: string
          course_id: string
          user_id: string
          title: string
          content: string
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          course_id: string
          user_id: string
          title: string
          content: string
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          course_id?: string
          user_id?: string
          title?: string
          content: string
          created_at?: string | null
          updated_at?: string | null
=======
          course_id: string
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          title: string
          updated_at: string
        }
        Insert: {
          course_id: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          created_at: string
          description: string | null
          duration: number | null
          file_url: string | null
          id: string
          teacher_id: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          duration?: number | null
          file_url?: string | null
          id?: string
          teacher_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration?: number | null
          file_url?: string | null
          id?: string
          teacher_id?: string
          title?: string
          updated_at?: string
>>>>>>> 4bf0dd9b78819883adc79f7c0bf9c00b2f718655
        }
        Relationships: []
      }
      enrollments: {
        Row: {
<<<<<<< HEAD
          id: string
          course_id: string
          student_id: string
          enrolled_at: string | null
        }
        Insert: {
          id?: string
          course_id: string
          student_id: string
          enrolled_at?: string | null
        }
        Update: {
          id?: string
          course_id?: string
          student_id?: string
          enrolled_at?: string | null
        }
        Relationships: []
      }
      grades: {
        Row: {
          id: string
          submission_id: string
          points: number
          feedback: string | null
          graded_at: string | null
          graded_by: string
        }
        Insert: {
          id?: string
          submission_id: string
          points: number
          feedback?: string | null
          graded_at?: string | null
          graded_by: string
        }
        Update: {
          id?: string
          submission_id?: string
          points?: number
          feedback?: string | null
          graded_at?: string | null
          graded_by?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          id: string
          user_id: string
          type: string
          title: string
          message: string
          is_read: boolean
          created_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          type: string
          title: string
          message: string
          is_read?: boolean
          created_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          type?: string
          title?: string
          message?: string
          is_read?: boolean
          created_at?: string | null
=======
          course_id: string
          enrolled_at: string
          id: string
          student_id: string
        }
        Insert: {
          course_id: string
          enrolled_at?: string
          id?: string
          student_id: string
        }
        Update: {
          course_id?: string
          enrolled_at?: string
          id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          related_id: string | null
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          related_id?: string | null
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          related_id?: string | null
          type?: string
          user_id?: string
>>>>>>> 4bf0dd9b78819883adc79f7c0bf9c00b2f718655
        }
        Relationships: []
      }
      pending_approvals: {
        Row: {
          created_at: string | null
          email: string
          expertise: string | null
          full_name: string
          id: string
          requested_role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string | null
          email: string
          expertise?: string | null
          full_name: string
          id: string
          requested_role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          email?: string
          expertise?: string | null
          full_name?: string
          id?: string
          requested_role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string | null
          email: string
          expertise: string | null
          full_name: string
          id: string
          is_approved: boolean | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          email: string
          expertise?: string | null
          full_name: string
          id: string
          is_approved?: boolean | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string | null
        }
        Update: {
          id?: string
          created_at?: string | null
          email?: string
          expertise?: string | null
          full_name?: string
          is_approved?: boolean | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string | null
        }
        Relationships: []
      }
      submissions: {
        Row: {
<<<<<<< HEAD
          id: string
          assignment_id: string
          student_id: string
          submission_url: string | null
          submitted_at: string | null
          status: string
          answers: Json | null
        }
        Insert: {
          id?: string
          assignment_id: string
          student_id: string
          submission_url?: string | null
          submitted_at?: string | null
          status?: string
          answers?: Json | null
        }
        Update: {
          id?: string
          assignment_id?: string
          student_id?: string
          submission_url?: string | null
          submitted_at?: string | null
          status?: string
          answers?: Json | null
        }
        Relationships: []
=======
          assignment_id: string
          feedback: string | null
          file_url: string | null
          grade: number | null
          graded_at: string | null
          id: string
          student_id: string
          submitted_at: string
        }
        Insert: {
          assignment_id: string
          feedback?: string | null
          file_url?: string | null
          grade?: number | null
          graded_at?: string | null
          id?: string
          student_id: string
          submitted_at?: string
        }
        Update: {
          assignment_id?: string
          feedback?: string | null
          file_url?: string | null
          grade?: number | null
          graded_at?: string | null
          id?: string
          student_id?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
>>>>>>> 4bf0dd9b78819883adc79f7c0bf9c00b2f718655
      }
      teacher_demo_accounts: {
        Row: {
          created_at: string | null
          demo_student_id: string
          id: string
          teacher_id: string
        }
        Insert: {
          created_at?: string | null
          demo_student_id: string
          id?: string
          teacher_id: string
        }
        Update: {
          created_at?: string | null
          demo_student_id?: string
          id?: string
          teacher_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_pending_user: {
        Args: {
          p_user_id: string
        }
        Returns: {
          success: boolean
          message: string
        }
      }
      calculate_course_grades: {
        Args: {
          p_course_id: string
        }
        Returns: {
          student_id: string
          student_name: string
          student_email: string
          total_points_earned: number
          total_points_possible: number
          average_percentage: number
          graded_count: number
          pending_count: number
        }[]
      }
      calculate_student_gpa: {
        Args: {
          p_student_id: string
        }
        Returns: {
          overall_gpa: number
          total_courses: number
          total_graded: number
        }[]
      }
      has_role: {
        Args: {
          _user_id: string
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: boolean
      }
      reject_pending_user: {
        Args: {
          p_user_id: string
        }
        Returns: {
          success: boolean
          message: string
        }
      }
    }
    Enums: {
      app_role: "master_admin" | "admin" | "teacher" | "student"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["master_admin", "admin", "teacher", "student"],
    },
  },
} as const

export interface MultipleChoiceQuestion {
  id: string;
  type: 'multiple_choice';
  question: string;
  options: string[];
  correctAnswer: number;
  points: number;
}

export interface DescriptiveQuestion {
  id: string;
  type: 'descriptive';
  question: string;
  rubric: string;
  points: number;
}

export type Question = MultipleChoiceQuestion | DescriptiveQuestion;

export interface AssignmentQuestions {
  questions: Question[];
}

export interface MultipleChoiceAnswer {
  questionId: string;
  answer: number;
}

export interface DescriptiveAnswer {
  questionId: string;
  answer: string;
}

export type Answer = MultipleChoiceAnswer | DescriptiveAnswer;

export interface SubmissionAnswers {
  answers: Answer[];
}