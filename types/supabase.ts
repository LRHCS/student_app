export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      achievements: {
        Row: {
          category: string
          created_at: string | null
          criteria: Json
          description: Json
          icon: string
          id: number
          name: Json
        }
        Insert: {
          category: string
          created_at?: string | null
          criteria: Json
          description: Json
          icon: string
          id?: number
          name: Json
        }
        Update: {
          category?: string
          created_at?: string | null
          criteria?: Json
          description?: Json
          icon?: string
          id?: number
          name?: Json
        }
        Relationships: []
      }
      assignments: {
        Row: {
          date: string
          id: string
          status: number | null
          title: string | null
          topic_id: string | null
          uid: string | null
          updated_at: string | null
        }
        Insert: {
          date: string
          id?: string
          status?: number | null
          title?: string | null
          topic_id?: string | null
          uid?: string | null
          updated_at?: string | null
        }
        Update: {
          date?: string
          id?: string
          status?: number | null
          title?: string | null
          topic_id?: string | null
          uid?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignments_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_uid_fkey"
            columns: ["uid"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          id: string
          order: number | null
          title: string | null
          uid: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          order?: number | null
          title?: string | null
          uid?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          order?: number | null
          title?: string | null
          uid?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_uid_fkey"
            columns: ["uid"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_topics: {
        Row: {
          created_at: string
          exam_id: string | null
          id: string
          topic_id: string | null
        }
        Insert: {
          created_at?: string
          exam_id?: string | null
          id?: string
          topic_id?: string | null
        }
        Update: {
          created_at?: string
          exam_id?: string | null
          id?: string
          topic_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_topics_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_topics_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      exams: {
        Row: {
          date: string
          flashcards: Json | null
          id: string
          matching_rank: Json | null
          practice_exam_count: number | null
          shared_list: string[] | null
          status: number | null
          timed_challenge_rank: Json | null
          title: string | null
          uid: string | null
          updated_at: string | null
        }
        Insert: {
          date: string
          flashcards?: Json | null
          id?: string
          matching_rank?: Json | null
          practice_exam_count?: number | null
          shared_list?: string[] | null
          status?: number | null
          timed_challenge_rank?: Json | null
          title?: string | null
          uid?: string | null
          updated_at?: string | null
        }
        Update: {
          date?: string
          flashcards?: Json | null
          id?: string
          matching_rank?: Json | null
          practice_exam_count?: number | null
          shared_list?: string[] | null
          status?: number | null
          timed_challenge_rank?: Json | null
          title?: string | null
          uid?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exams_uid_fkey"
            columns: ["uid"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          display_name: string | null
          feedback: string
          uid: string | null
        }
        Insert: {
          display_name?: string | null
          feedback: string
          uid?: string | null
        }
        Update: {
          display_name?: string | null
          feedback?: string
          uid?: string | null
        }
        Relationships: []
      }
      group_channels: {
        Row: {
          created_at: string
          description: string | null
          folder_id: string | null
          group_id: string | null
          id: string
          title: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          folder_id?: string | null
          group_id?: string | null
          id?: string
          title?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          folder_id?: string | null
          group_id?: string | null
          id?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "group_channels_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "group_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_channels_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      group_folders: {
        Row: {
          created_at: string | null
          group_id: string | null
          id: string
          name: string | null
          order: number | null
        }
        Insert: {
          created_at?: string | null
          group_id?: string | null
          id?: string
          name?: string | null
          order?: number | null
        }
        Update: {
          created_at?: string | null
          group_id?: string | null
          id?: string
          name?: string | null
          order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "group_folders_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      group_invitations: {
        Row: {
          accepted: boolean | null
          created_at: string
          email: string | null
          group_id: string | null
          id: string
          invited_by: string | null
        }
        Insert: {
          accepted?: boolean | null
          created_at?: string
          email?: string | null
          group_id?: string | null
          id?: string
          invited_by?: string | null
        }
        Update: {
          accepted?: boolean | null
          created_at?: string
          email?: string | null
          group_id?: string | null
          id?: string
          invited_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "group_invitation_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_invitation_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          avatar_url: string | null
          display_name: string | null
          group_id: string | null
          id: string
          is_admin: boolean | null
          joined_at: string | null
          uid: string | null
        }
        Insert: {
          avatar_url?: string | null
          display_name?: string | null
          group_id?: string | null
          id?: string
          is_admin?: boolean | null
          joined_at?: string | null
          uid?: string | null
        }
        Update: {
          avatar_url?: string | null
          display_name?: string | null
          group_id?: string | null
          id?: string
          is_admin?: boolean | null
          joined_at?: string | null
          uid?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_uid_fkey"
            columns: ["uid"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_messages: {
        Row: {
          channel_id: string | null
          created_at: string | null
          display_name: string | null
          group_id: string
          id: string
          message: string
          metadata: Json | null
          type: string | null
          uid: string | null
        }
        Insert: {
          channel_id?: string | null
          created_at?: string | null
          display_name?: string | null
          group_id?: string
          id?: string
          message: string
          metadata?: Json | null
          type?: string | null
          uid?: string | null
        }
        Update: {
          channel_id?: string | null
          created_at?: string | null
          display_name?: string | null
          group_id?: string
          id?: string
          message?: string
          metadata?: Json | null
          type?: string | null
          uid?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "group_messages_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "group_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_messages_uid_fkey"
            columns: ["uid"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          created_at: string
          description: string | null
          id: string
          title: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          title?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          title?: string | null
        }
        Relationships: []
      }
      invite_code: {
        Row: {
          code: string | null
          created_at: string
          id: number
          last_used_at: string | null
          used_by: Json | null
          user_count: number | null
        }
        Insert: {
          code?: string | null
          created_at?: string
          id?: number
          last_used_at?: string | null
          used_by?: Json | null
          user_count?: number | null
        }
        Update: {
          code?: string | null
          created_at?: string
          id?: number
          last_used_at?: string | null
          used_by?: Json | null
          user_count?: number | null
        }
        Relationships: []
      }
      lessons: {
        Row: {
          content: string | null
          created_at: string | null
          drawings: Json | null
          exam_id: string | null
          id: string
          last_practice_questions_update: string | null
          last_summary_update: string | null
          mindmap: Json | null
          permissions: Json | null
          practice_question: Json | null
          prestudy: string | null
          shared_at: string | null
          shared_list: string[] | null
          status: number | null
          summary: string | null
          title: string | null
          topic_id: string
          uid: string | null
          updated_at: string | null
        }
        Insert: {
          content?: string | null
          created_at?: string | null
          drawings?: Json | null
          exam_id?: string | null
          id?: string
          last_practice_questions_update?: string | null
          last_summary_update?: string | null
          mindmap?: Json | null
          permissions?: Json | null
          practice_question?: Json | null
          prestudy?: string | null
          shared_at?: string | null
          shared_list?: string[] | null
          status?: number | null
          summary?: string | null
          title?: string | null
          topic_id?: string
          uid?: string | null
          updated_at?: string | null
        }
        Update: {
          content?: string | null
          created_at?: string | null
          drawings?: Json | null
          exam_id?: string | null
          id?: string
          last_practice_questions_update?: string | null
          last_summary_update?: string | null
          mindmap?: Json | null
          permissions?: Json | null
          practice_question?: Json | null
          prestudy?: string | null
          shared_at?: string | null
          shared_list?: string[] | null
          status?: number | null
          summary?: string | null
          title?: string | null
          topic_id?: string
          uid?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lessons_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lessons_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lessons_uid_fkey"
            columns: ["uid"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          achievement: Json | null
          avatar: string | null
          claimed_tasks: string[] | null
          created_at: string
          daily_activity: Json | null
          daily_claimed_tasks: Json | null
          display_name: string | null
          email: string | null
          flashcard_usage: number | null
          friends: Json | null
          id: string
          last_study_date: string | null
          password: string | null
          pomodoro_sessions: Json | null
          practice_question_usage: number | null
          user_basic_info: Json | null
          weekly_claimed_tasks: Json | null
          xp: number | null
          xp_history: Json | null
        }
        Insert: {
          achievement?: Json | null
          avatar?: string | null
          claimed_tasks?: string[] | null
          created_at?: string
          daily_activity?: Json | null
          daily_claimed_tasks?: Json | null
          display_name?: string | null
          email?: string | null
          flashcard_usage?: number | null
          friends?: Json | null
          id?: string
          last_study_date?: string | null
          password?: string | null
          pomodoro_sessions?: Json | null
          practice_question_usage?: number | null
          user_basic_info?: Json | null
          weekly_claimed_tasks?: Json | null
          xp?: number | null
          xp_history?: Json | null
        }
        Update: {
          achievement?: Json | null
          avatar?: string | null
          claimed_tasks?: string[] | null
          created_at?: string
          daily_activity?: Json | null
          daily_claimed_tasks?: Json | null
          display_name?: string | null
          email?: string | null
          flashcard_usage?: number | null
          friends?: Json | null
          id?: string
          last_study_date?: string | null
          password?: string | null
          pomodoro_sessions?: Json | null
          practice_question_usage?: number | null
          user_basic_info?: Json | null
          weekly_claimed_tasks?: Json | null
          xp?: number | null
          xp_history?: Json | null
        }
        Relationships: []
      }
      topics: {
        Row: {
          course_id: string | null
          id: string
          title: string | null
          uid: string | null
          updated_at: string | null
        }
        Insert: {
          course_id?: string | null
          id?: string
          title?: string | null
          uid?: string | null
          updated_at?: string | null
        }
        Update: {
          course_id?: string | null
          id?: string
          title?: string | null
          uid?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "topics_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topics_uid_fkey"
            columns: ["uid"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database[Extract<keyof Database, "public">]

export type Tables<
  PublicTableNameOrOptions extends
    | keyof (PublicSchema["Tables"] & PublicSchema["Views"])
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
        Database[PublicTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
      Database[PublicTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : PublicTableNameOrOptions extends keyof (PublicSchema["Tables"] &
        PublicSchema["Views"])
    ? (PublicSchema["Tables"] &
        PublicSchema["Views"])[PublicTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  PublicEnumNameOrOptions extends
    | keyof PublicSchema["Enums"]
    | { schema: keyof Database },
  EnumName extends PublicEnumNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = PublicEnumNameOrOptions extends { schema: keyof Database }
  ? Database[PublicEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : PublicEnumNameOrOptions extends keyof PublicSchema["Enums"]
    ? PublicSchema["Enums"][PublicEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof PublicSchema["CompositeTypes"]
    | { schema: keyof Database },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof Database }
  ? Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof PublicSchema["CompositeTypes"]
    ? PublicSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never
