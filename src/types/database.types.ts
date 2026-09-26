export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      academic_sessions: {
        Row: {
          created_at: string;
          end_date: string;
          id: string;
          is_current: boolean;
          name: string;
          school_id: string;
          start_date: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          end_date: string;
          id?: string;
          is_current?: boolean;
          name: string;
          school_id: string;
          start_date: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          end_date?: string;
          id?: string;
          is_current?: boolean;
          name?: string;
          school_id?: string;
          start_date?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "academic_sessions_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      admission_applications: {
        Row: {
          academic_session_id: string | null;
          academic_term_id: string | null;
          address: string | null;
          applicant_name: string;
          application_date: string;
          application_number: string;
          created_at: string;
          date_of_birth: string;
          desired_class_id: string | null;
          desired_class_section_id: string | null;
          enrolled_at: string | null;
          enrolled_enrollment_id: string | null;
          enrolled_student_id: string | null;
          entrance_score: number | null;
          first_name: string | null;
          gender: string;
          guardian_email: string | null;
          guardian_name: string;
          guardian_phone: string;
          guardian_relationship: string | null;
          id: string;
          last_name: string | null;
          middle_name: string | null;
          previous_school: string | null;
          rejection_reason: string | null;
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          school_id: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          academic_session_id?: string | null;
          academic_term_id?: string | null;
          address?: string | null;
          applicant_name: string;
          application_date?: string;
          application_number: string;
          created_at?: string;
          date_of_birth: string;
          desired_class_id?: string | null;
          desired_class_section_id?: string | null;
          enrolled_at?: string | null;
          enrolled_enrollment_id?: string | null;
          enrolled_student_id?: string | null;
          entrance_score?: number | null;
          first_name?: string | null;
          gender: string;
          guardian_email?: string | null;
          guardian_name: string;
          guardian_phone: string;
          guardian_relationship?: string | null;
          id?: string;
          last_name?: string | null;
          middle_name?: string | null;
          previous_school?: string | null;
          rejection_reason?: string | null;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          school_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          academic_session_id?: string | null;
          academic_term_id?: string | null;
          address?: string | null;
          applicant_name?: string;
          application_date?: string;
          application_number?: string;
          created_at?: string;
          date_of_birth?: string;
          desired_class_id?: string | null;
          desired_class_section_id?: string | null;
          enrolled_at?: string | null;
          enrolled_enrollment_id?: string | null;
          enrolled_student_id?: string | null;
          entrance_score?: number | null;
          first_name?: string | null;
          gender?: string;
          guardian_email?: string | null;
          guardian_name?: string;
          guardian_phone?: string;
          guardian_relationship?: string | null;
          id?: string;
          last_name?: string | null;
          middle_name?: string | null;
          previous_school?: string | null;
          rejection_reason?: string | null;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          school_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "admission_applications_academic_session_id_fkey";
            columns: ["academic_session_id"];
            isOneToOne: false;
            referencedRelation: "academic_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "admission_applications_academic_term_id_fkey";
            columns: ["academic_term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "admission_applications_desired_class_id_fkey";
            columns: ["desired_class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "admission_applications_desired_class_section_id_fkey";
            columns: ["desired_class_section_id"];
            isOneToOne: false;
            referencedRelation: "class_sections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "admission_applications_enrolled_enrollment_id_fkey";
            columns: ["enrolled_enrollment_id"];
            isOneToOne: false;
            referencedRelation: "student_enrollments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "admission_applications_enrolled_student_id_fkey";
            columns: ["enrolled_student_id"];
            isOneToOne: true;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "admission_applications_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "admission_applications_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      assessment_components: {
        Row: {
          assessment_scheme_id: string;
          created_at: string;
          id: string;
          is_exam: boolean;
          max_score: number;
          name: string;
          sequence_no: number;
          updated_at: string;
          weight: number;
        };
        Insert: {
          assessment_scheme_id: string;
          created_at?: string;
          id?: string;
          is_exam?: boolean;
          max_score: number;
          name: string;
          sequence_no?: number;
          updated_at?: string;
          weight?: number;
        };
        Update: {
          assessment_scheme_id?: string;
          created_at?: string;
          id?: string;
          is_exam?: boolean;
          max_score?: number;
          name?: string;
          sequence_no?: number;
          updated_at?: string;
          weight?: number;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_components_assessment_scheme_id_fkey";
            columns: ["assessment_scheme_id"];
            isOneToOne: false;
            referencedRelation: "assessment_schemes";
            referencedColumns: ["id"];
          },
        ];
      };
      assessment_schemes: {
        Row: {
          academic_session_id: string | null;
          created_at: string;
          id: string;
          name: string;
          school_id: string;
          status: string;
          term_id: string | null;
          total_marks: number;
          updated_at: string;
        };
        Insert: {
          academic_session_id?: string | null;
          created_at?: string;
          id?: string;
          name: string;
          school_id: string;
          status?: string;
          term_id?: string | null;
          total_marks?: number;
          updated_at?: string;
        };
        Update: {
          academic_session_id?: string | null;
          created_at?: string;
          id?: string;
          name?: string;
          school_id?: string;
          status?: string;
          term_id?: string | null;
          total_marks?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_schemes_academic_session_id_fkey";
            columns: ["academic_session_id"];
            isOneToOne: false;
            referencedRelation: "academic_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assessment_schemes_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assessment_schemes_term_id_fkey";
            columns: ["term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
        ];
      };
      attendance_records: {
        Row: {
          attendance_session_id: string;
          created_at: string;
          id: string;
          marked_at: string | null;
          marked_by: string | null;
          note: string | null;
          status: string;
          student_enrollment_id: string;
          updated_at: string;
        };
        Insert: {
          attendance_session_id: string;
          created_at?: string;
          id?: string;
          marked_at?: string | null;
          marked_by?: string | null;
          note?: string | null;
          status?: string;
          student_enrollment_id: string;
          updated_at?: string;
        };
        Update: {
          attendance_session_id?: string;
          created_at?: string;
          id?: string;
          marked_at?: string | null;
          marked_by?: string | null;
          note?: string | null;
          status?: string;
          student_enrollment_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attendance_records_attendance_session_id_fkey";
            columns: ["attendance_session_id"];
            isOneToOne: false;
            referencedRelation: "attendance_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_records_marked_by_fkey";
            columns: ["marked_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_records_student_enrollment_id_fkey";
            columns: ["student_enrollment_id"];
            isOneToOne: false;
            referencedRelation: "student_enrollments";
            referencedColumns: ["id"];
          },
        ];
      };
      attendance_sessions: {
        Row: {
          attendance_date: string;
          class_section_id: string;
          created_at: string;
          id: string;
          period_number: number | null;
          school_id: string;
          session_type: string;
          status: string;
          subject_id: string | null;
          teacher_id: string;
          term_id: string;
          updated_at: string;
        };
        Insert: {
          attendance_date?: string;
          class_section_id: string;
          created_at?: string;
          id?: string;
          period_number?: number | null;
          school_id: string;
          session_type?: string;
          status?: string;
          subject_id?: string | null;
          teacher_id: string;
          term_id: string;
          updated_at?: string;
        };
        Update: {
          attendance_date?: string;
          class_section_id?: string;
          created_at?: string;
          id?: string;
          period_number?: number | null;
          school_id?: string;
          session_type?: string;
          status?: string;
          subject_id?: string | null;
          teacher_id?: string;
          term_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attendance_sessions_class_section_id_fkey";
            columns: ["class_section_id"];
            isOneToOne: false;
            referencedRelation: "class_sections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_sessions_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_sessions_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_sessions_teacher_id_fkey";
            columns: ["teacher_id"];
            isOneToOne: false;
            referencedRelation: "teachers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_sessions_term_id_fkey";
            columns: ["term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          action: string;
          created_at: string;
          entity_id: string | null;
          entity_type: string;
          id: string;
          ip_address: string | null;
          new_data: Json | null;
          old_data: Json | null;
          reason: string | null;
          school_id: string;
          user_agent: string | null;
          user_id: string | null;
        };
        Insert: {
          action: string;
          created_at?: string;
          entity_id?: string | null;
          entity_type: string;
          id?: string;
          ip_address?: string | null;
          new_data?: Json | null;
          old_data?: Json | null;
          reason?: string | null;
          school_id: string;
          user_agent?: string | null;
          user_id?: string | null;
        };
        Update: {
          action?: string;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string;
          id?: string;
          ip_address?: string | null;
          new_data?: Json | null;
          old_data?: Json | null;
          reason?: string | null;
          school_id?: string;
          user_agent?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "audit_logs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      class_sections: {
        Row: {
          arm: string;
          capacity: number;
          class_id: string;
          created_at: string;
          form_master_id: string | null;
          id: string;
          name: string;
          school_id: string;
          updated_at: string;
        };
        Insert: {
          arm?: string;
          capacity?: number;
          class_id: string;
          created_at?: string;
          form_master_id?: string | null;
          id?: string;
          name: string;
          school_id: string;
          updated_at?: string;
        };
        Update: {
          arm?: string;
          capacity?: number;
          class_id?: string;
          created_at?: string;
          form_master_id?: string | null;
          id?: string;
          name?: string;
          school_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "class_sections_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "class_sections_form_master_id_fkey";
            columns: ["form_master_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "class_sections_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      class_subjects: {
        Row: {
          class_section_id: string;
          counts_for_overall: boolean;
          counts_for_position: boolean;
          created_at: string;
          id: string;
          is_compulsory: boolean;
          school_id: string;
          subject_id: string;
          updated_at: string;
        };
        Insert: {
          class_section_id: string;
          counts_for_overall?: boolean;
          counts_for_position?: boolean;
          created_at?: string;
          id?: string;
          is_compulsory?: boolean;
          school_id: string;
          subject_id: string;
          updated_at?: string;
        };
        Update: {
          class_section_id?: string;
          counts_for_overall?: boolean;
          counts_for_position?: boolean;
          created_at?: string;
          id?: string;
          is_compulsory?: boolean;
          school_id?: string;
          subject_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "class_subjects_class_section_id_fkey";
            columns: ["class_section_id"];
            isOneToOne: false;
            referencedRelation: "class_sections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "class_subjects_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "class_subjects_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
        ];
      };
      classes: {
        Row: {
          created_at: string;
          id: string;
          level_order: number;
          name: string;
          school_id: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          level_order?: number;
          name: string;
          school_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          level_order?: number;
          name?: string;
          school_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "classes_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      discipline_records: {
        Row: {
          action_taken: string | null;
          created_at: string;
          description: string;
          id: string;
          incident_date: string;
          incident_type: string;
          parent_contacted: boolean;
          reported_by: string;
          school_id: string;
          severity: string;
          status: string;
          student_id: string;
          updated_at: string;
        };
        Insert: {
          action_taken?: string | null;
          created_at?: string;
          description: string;
          id?: string;
          incident_date?: string;
          incident_type: string;
          parent_contacted?: boolean;
          reported_by: string;
          school_id: string;
          severity: string;
          status?: string;
          student_id: string;
          updated_at?: string;
        };
        Update: {
          action_taken?: string | null;
          created_at?: string;
          description?: string;
          id?: string;
          incident_date?: string;
          incident_type?: string;
          parent_contacted?: boolean;
          reported_by?: string;
          school_id?: string;
          severity?: string;
          status?: string;
          student_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "discipline_records_reported_by_fkey";
            columns: ["reported_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "discipline_records_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "discipline_records_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
        ];
      };
      exam_attendance: {
        Row: {
          candidate_id: string;
          id: string;
          notes: string | null;
          recorded_at: string | null;
          recorded_by: string | null;
          status: string;
        };
        Insert: {
          candidate_id: string;
          id?: string;
          notes?: string | null;
          recorded_at?: string | null;
          recorded_by?: string | null;
          status?: string;
        };
        Update: {
          candidate_id?: string;
          id?: string;
          notes?: string | null;
          recorded_at?: string | null;
          recorded_by?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exam_attendance_candidate_id_fkey";
            columns: ["candidate_id"];
            isOneToOne: true;
            referencedRelation: "exam_candidates";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_attendance_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      exam_candidates: {
        Row: {
          assessment_component_id: string | null;
          attendance_status: string;
          created_at: string;
          desk_number: string | null;
          eligibility_status: string;
          exam_id: string;
          id: string;
          notes: string | null;
          student_enrollment_id: string;
          student_id: string | null;
        };
        Insert: {
          assessment_component_id?: string | null;
          attendance_status?: string;
          created_at?: string;
          desk_number?: string | null;
          eligibility_status?: string;
          exam_id: string;
          id?: string;
          notes?: string | null;
          student_enrollment_id: string;
          student_id?: string | null;
        };
        Update: {
          assessment_component_id?: string | null;
          attendance_status?: string;
          created_at?: string;
          desk_number?: string | null;
          eligibility_status?: string;
          exam_id?: string;
          id?: string;
          notes?: string | null;
          student_enrollment_id?: string;
          student_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "exam_candidates_assessment_component_id_fkey";
            columns: ["assessment_component_id"];
            isOneToOne: false;
            referencedRelation: "assessment_components";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_candidates_exam_id_fkey";
            columns: ["exam_id"];
            isOneToOne: false;
            referencedRelation: "examinations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_candidates_student_enrollment_id_fkey";
            columns: ["student_enrollment_id"];
            isOneToOne: false;
            referencedRelation: "student_enrollments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_candidates_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
        ];
      };
      exam_invigilators: {
        Row: {
          assigned_time: string;
          created_at: string;
          exam_id: string;
          id: string;
          role: string;
          status: string;
          teacher_id: string;
        };
        Insert: {
          assigned_time?: string;
          created_at?: string;
          exam_id: string;
          id?: string;
          role?: string;
          status?: string;
          teacher_id: string;
        };
        Update: {
          assigned_time?: string;
          created_at?: string;
          exam_id?: string;
          id?: string;
          role?: string;
          status?: string;
          teacher_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exam_invigilators_exam_id_fkey";
            columns: ["exam_id"];
            isOneToOne: false;
            referencedRelation: "examinations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_invigilators_teacher_id_fkey";
            columns: ["teacher_id"];
            isOneToOne: false;
            referencedRelation: "teachers";
            referencedColumns: ["id"];
          },
        ];
      };
      exam_venues: {
        Row: {
          capacity: number;
          created_at: string;
          exam_id: string;
          id: string;
          room_id: string;
        };
        Insert: {
          capacity: number;
          created_at?: string;
          exam_id: string;
          id?: string;
          room_id: string;
        };
        Update: {
          capacity?: number;
          created_at?: string;
          exam_id?: string;
          id?: string;
          room_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exam_venues_exam_id_fkey";
            columns: ["exam_id"];
            isOneToOne: false;
            referencedRelation: "examinations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_venues_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
        ];
      };
      examination_sessions: {
        Row: {
          academic_session_id: string;
          academic_term_id: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          end_date: string;
          examination_type: string;
          id: string;
          name: string;
          school_id: string;
          start_date: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          academic_session_id: string;
          academic_term_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          end_date: string;
          examination_type?: string;
          id?: string;
          name: string;
          school_id: string;
          start_date: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          academic_session_id?: string;
          academic_term_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          end_date?: string;
          examination_type?: string;
          id?: string;
          name?: string;
          school_id?: string;
          start_date?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "examination_sessions_academic_session_id_fkey";
            columns: ["academic_session_id"];
            isOneToOne: false;
            referencedRelation: "academic_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "examination_sessions_academic_term_id_fkey";
            columns: ["academic_term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "examination_sessions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "examination_sessions_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      examinations: {
        Row: {
          academic_session_id: string;
          class_section_id: string;
          created_at: string;
          created_by: string | null;
          duration_minutes: number;
          end_time: string;
          exam_date: string;
          examination_session_id: string | null;
          id: string;
          max_marks: number;
          name: string;
          notes: string | null;
          paper_code: string | null;
          room_id: string | null;
          school_id: string;
          start_time: string;
          status: string;
          subject_id: string;
          term_id: string;
          updated_at: string;
          venue_name: string | null;
        };
        Insert: {
          academic_session_id: string;
          class_section_id: string;
          created_at?: string;
          created_by?: string | null;
          duration_minutes?: number;
          end_time: string;
          exam_date: string;
          examination_session_id?: string | null;
          id?: string;
          max_marks?: number;
          name: string;
          notes?: string | null;
          paper_code?: string | null;
          room_id?: string | null;
          school_id: string;
          start_time: string;
          status?: string;
          subject_id: string;
          term_id: string;
          updated_at?: string;
          venue_name?: string | null;
        };
        Update: {
          academic_session_id?: string;
          class_section_id?: string;
          created_at?: string;
          created_by?: string | null;
          duration_minutes?: number;
          end_time?: string;
          exam_date?: string;
          examination_session_id?: string | null;
          id?: string;
          max_marks?: number;
          name?: string;
          notes?: string | null;
          paper_code?: string | null;
          room_id?: string | null;
          school_id?: string;
          start_time?: string;
          status?: string;
          subject_id?: string;
          term_id?: string;
          updated_at?: string;
          venue_name?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "examinations_academic_session_id_fkey";
            columns: ["academic_session_id"];
            isOneToOne: false;
            referencedRelation: "academic_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "examinations_class_section_id_fkey";
            columns: ["class_section_id"];
            isOneToOne: false;
            referencedRelation: "class_sections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "examinations_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "examinations_examination_session_id_fkey";
            columns: ["examination_session_id"];
            isOneToOne: false;
            referencedRelation: "examination_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "examinations_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "examinations_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "examinations_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "examinations_term_id_fkey";
            columns: ["term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
        ];
      };
      fee_structures: {
        Row: {
          academic_session_id: string;
          amount: number;
          class_section_id: string | null;
          created_at: string;
          fee_type: string;
          id: string;
          is_mandatory: boolean;
          school_id: string;
          term_id: string;
          updated_at: string;
        };
        Insert: {
          academic_session_id: string;
          amount: number;
          class_section_id?: string | null;
          created_at?: string;
          fee_type: string;
          id?: string;
          is_mandatory?: boolean;
          school_id: string;
          term_id: string;
          updated_at?: string;
        };
        Update: {
          academic_session_id?: string;
          amount?: number;
          class_section_id?: string | null;
          created_at?: string;
          fee_type?: string;
          id?: string;
          is_mandatory?: boolean;
          school_id?: string;
          term_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fee_structures_academic_session_id_fkey";
            columns: ["academic_session_id"];
            isOneToOne: false;
            referencedRelation: "academic_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fee_structures_class_section_id_fkey";
            columns: ["class_section_id"];
            isOneToOne: false;
            referencedRelation: "class_sections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fee_structures_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fee_structures_term_id_fkey";
            columns: ["term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
        ];
      };
      grading_scale_items: {
        Row: {
          created_at: string;
          grade: string;
          grading_scale_id: string;
          id: string;
          max_score: number;
          min_score: number;
          remark: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          grade: string;
          grading_scale_id: string;
          id?: string;
          max_score: number;
          min_score: number;
          remark: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          grade?: string;
          grading_scale_id?: string;
          id?: string;
          max_score?: number;
          min_score?: number;
          remark?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "grading_scale_items_grading_scale_id_fkey";
            columns: ["grading_scale_id"];
            isOneToOne: false;
            referencedRelation: "grading_scales";
            referencedColumns: ["id"];
          },
        ];
      };
      grading_scales: {
        Row: {
          created_at: string;
          id: string;
          is_default: boolean;
          name: string;
          school_id: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_default?: boolean;
          name: string;
          school_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_default?: boolean;
          name?: string;
          school_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "grading_scales_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      guardians: {
        Row: {
          address: string | null;
          created_at: string;
          email: string | null;
          full_name: string;
          id: string;
          occupation: string | null;
          phone: string;
          relationship: string;
          school_id: string;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          address?: string | null;
          created_at?: string;
          email?: string | null;
          full_name: string;
          id?: string;
          occupation?: string | null;
          phone: string;
          relationship: string;
          school_id: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          address?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string;
          id?: string;
          occupation?: string | null;
          phone?: string;
          relationship?: string;
          school_id?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "guardians_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "guardians_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      hostel_assignments: {
        Row: {
          academic_session_id: string;
          assigned_at: string;
          bed_id: string;
          created_at: string;
          id: string;
          is_active: boolean;
          student_enrollment_id: string;
          vacated_at: string | null;
        };
        Insert: {
          academic_session_id: string;
          assigned_at?: string;
          bed_id: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          student_enrollment_id: string;
          vacated_at?: string | null;
        };
        Update: {
          academic_session_id?: string;
          assigned_at?: string;
          bed_id?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          student_enrollment_id?: string;
          vacated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "hostel_assignments_academic_session_id_fkey";
            columns: ["academic_session_id"];
            isOneToOne: false;
            referencedRelation: "academic_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "hostel_assignments_bed_id_fkey";
            columns: ["bed_id"];
            isOneToOne: false;
            referencedRelation: "hostel_beds";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "hostel_assignments_student_enrollment_id_fkey";
            columns: ["student_enrollment_id"];
            isOneToOne: false;
            referencedRelation: "student_enrollments";
            referencedColumns: ["id"];
          },
        ];
      };
      hostel_beds: {
        Row: {
          bed_number: string;
          created_at: string;
          id: string;
          is_available: boolean;
          room_id: string;
        };
        Insert: {
          bed_number: string;
          created_at?: string;
          id?: string;
          is_available?: boolean;
          room_id: string;
        };
        Update: {
          bed_number?: string;
          created_at?: string;
          id?: string;
          is_available?: boolean;
          room_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hostel_beds_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "hostel_rooms";
            referencedColumns: ["id"];
          },
        ];
      };
      hostel_blocks: {
        Row: {
          created_at: string;
          hostel_id: string;
          id: string;
          name: string;
        };
        Insert: {
          created_at?: string;
          hostel_id: string;
          id?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          hostel_id?: string;
          id?: string;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hostel_blocks_hostel_id_fkey";
            columns: ["hostel_id"];
            isOneToOne: false;
            referencedRelation: "hostels";
            referencedColumns: ["id"];
          },
        ];
      };
      hostel_rooms: {
        Row: {
          block_id: string;
          capacity: number;
          created_at: string;
          id: string;
          room_number: string;
        };
        Insert: {
          block_id: string;
          capacity?: number;
          created_at?: string;
          id?: string;
          room_number: string;
        };
        Update: {
          block_id?: string;
          capacity?: number;
          created_at?: string;
          id?: string;
          room_number?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hostel_rooms_block_id_fkey";
            columns: ["block_id"];
            isOneToOne: false;
            referencedRelation: "hostel_blocks";
            referencedColumns: ["id"];
          },
        ];
      };
      hostels: {
        Row: {
          created_at: string;
          gender: string;
          id: string;
          name: string;
          school_id: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          gender: string;
          id?: string;
          name: string;
          school_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          gender?: string;
          id?: string;
          name?: string;
          school_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hostels_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_assets: {
        Row: {
          asset_code: string;
          assigned_to: string | null;
          category_id: string | null;
          condition: string;
          created_at: string;
          id: string;
          location: string | null;
          name: string;
          purchase_date: string | null;
          quantity: number;
          school_id: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          asset_code: string;
          assigned_to?: string | null;
          category_id?: string | null;
          condition?: string;
          created_at?: string;
          id?: string;
          location?: string | null;
          name: string;
          purchase_date?: string | null;
          quantity?: number;
          school_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          asset_code?: string;
          assigned_to?: string | null;
          category_id?: string | null;
          condition?: string;
          created_at?: string;
          id?: string;
          location?: string | null;
          name?: string;
          purchase_date?: string | null;
          quantity?: number;
          school_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_assets_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_assets_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "inventory_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_assets_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_assignments: {
        Row: {
          asset_id: string;
          assigned_date: string;
          assigned_to: string;
          created_at: string;
          id: string;
          notes: string | null;
          return_date: string | null;
        };
        Insert: {
          asset_id: string;
          assigned_date?: string;
          assigned_to: string;
          created_at?: string;
          id?: string;
          notes?: string | null;
          return_date?: string | null;
        };
        Update: {
          asset_id?: string;
          assigned_date?: string;
          assigned_to?: string;
          created_at?: string;
          id?: string;
          notes?: string | null;
          return_date?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_assignments_asset_id_fkey";
            columns: ["asset_id"];
            isOneToOne: false;
            referencedRelation: "inventory_assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_assignments_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_categories: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          school_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          school_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          school_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_categories_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_maintenance: {
        Row: {
          asset_id: string;
          cost: number | null;
          created_at: string;
          description: string;
          id: string;
          maintenance_date: string;
          performed_by: string | null;
        };
        Insert: {
          asset_id: string;
          cost?: number | null;
          created_at?: string;
          description: string;
          id?: string;
          maintenance_date?: string;
          performed_by?: string | null;
        };
        Update: {
          asset_id?: string;
          cost?: number | null;
          created_at?: string;
          description?: string;
          id?: string;
          maintenance_date?: string;
          performed_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_maintenance_asset_id_fkey";
            columns: ["asset_id"];
            isOneToOne: false;
            referencedRelation: "inventory_assets";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_items: {
        Row: {
          amount: number;
          created_at: string;
          fee_structure_id: string | null;
          id: string;
          invoice_id: string;
          name: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          fee_structure_id?: string | null;
          id?: string;
          invoice_id: string;
          name: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          fee_structure_id?: string | null;
          id?: string;
          invoice_id?: string;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_items_fee_structure_id_fkey";
            columns: ["fee_structure_id"];
            isOneToOne: false;
            referencedRelation: "fee_structures";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_items_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "student_invoices";
            referencedColumns: ["id"];
          },
        ];
      };
      library_books: {
        Row: {
          author: string;
          available_copies: number;
          category_id: string | null;
          created_at: string;
          id: string;
          isbn: string | null;
          publisher: string | null;
          school_id: string;
          shelf_location: string | null;
          title: string;
          total_copies: number;
          updated_at: string;
        };
        Insert: {
          author: string;
          available_copies?: number;
          category_id?: string | null;
          created_at?: string;
          id?: string;
          isbn?: string | null;
          publisher?: string | null;
          school_id: string;
          shelf_location?: string | null;
          title: string;
          total_copies?: number;
          updated_at?: string;
        };
        Update: {
          author?: string;
          available_copies?: number;
          category_id?: string | null;
          created_at?: string;
          id?: string;
          isbn?: string | null;
          publisher?: string | null;
          school_id?: string;
          shelf_location?: string | null;
          title?: string;
          total_copies?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "library_books_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "library_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "library_books_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      library_categories: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          school_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          school_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          school_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "library_categories_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      library_loans: {
        Row: {
          book_id: string;
          created_at: string;
          due_date: string;
          id: string;
          issued_by: string | null;
          loan_date: string;
          member_id: string;
          return_date: string | null;
          school_id: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          book_id: string;
          created_at?: string;
          due_date: string;
          id?: string;
          issued_by?: string | null;
          loan_date?: string;
          member_id: string;
          return_date?: string | null;
          school_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          book_id?: string;
          created_at?: string;
          due_date?: string;
          id?: string;
          issued_by?: string | null;
          loan_date?: string;
          member_id?: string;
          return_date?: string | null;
          school_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "library_loans_book_id_fkey";
            columns: ["book_id"];
            isOneToOne: false;
            referencedRelation: "library_books";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "library_loans_issued_by_fkey";
            columns: ["issued_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "library_loans_member_id_fkey";
            columns: ["member_id"];
            isOneToOne: false;
            referencedRelation: "library_members";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "library_loans_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      library_members: {
        Row: {
          card_number: string;
          created_at: string;
          id: string;
          member_type: string;
          school_id: string;
          status: string;
          user_id: string;
        };
        Insert: {
          card_number: string;
          created_at?: string;
          id?: string;
          member_type: string;
          school_id: string;
          status?: string;
          user_id: string;
        };
        Update: {
          card_number?: string;
          created_at?: string;
          id?: string;
          member_type?: string;
          school_id?: string;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "library_members_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "library_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          channel: string;
          created_at: string;
          id: string;
          message: string;
          recipient_user_id: string;
          school_id: string;
          sent_at: string | null;
          status: string;
          title: string;
          type: string;
          updated_at: string;
        };
        Insert: {
          channel?: string;
          created_at?: string;
          id?: string;
          message: string;
          recipient_user_id: string;
          school_id: string;
          sent_at?: string | null;
          status?: string;
          title: string;
          type?: string;
          updated_at?: string;
        };
        Update: {
          channel?: string;
          created_at?: string;
          id?: string;
          message?: string;
          recipient_user_id?: string;
          school_id?: string;
          sent_at?: string | null;
          status?: string;
          title?: string;
          type?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_recipient_user_id_fkey";
            columns: ["recipient_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount: number;
          created_at: string;
          id: string;
          invoice_id: string;
          payment_date: string;
          payment_method: string;
          recorded_by: string;
          reference: string | null;
          school_id: string;
          status: string;
          student_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          id?: string;
          invoice_id: string;
          payment_date?: string;
          payment_method: string;
          recorded_by: string;
          reference?: string | null;
          school_id: string;
          status?: string;
          student_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          id?: string;
          invoice_id?: string;
          payment_date?: string;
          payment_method?: string;
          recorded_by?: string;
          reference?: string | null;
          school_id?: string;
          status?: string;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "student_invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          full_name: string;
          id: string;
          phone: string | null;
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          full_name: string;
          id: string;
          phone?: string | null;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          full_name?: string;
          id?: string;
          phone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      promotions: {
        Row: {
          action: string;
          approved_by: string;
          average_score: number | null;
          created_at: string;
          decision_date: string;
          from_enrollment_id: string;
          from_section_id: string | null;
          from_session_id: string;
          id: string;
          reason: string | null;
          school_id: string;
          student_id: string;
          to_enrollment_id: string | null;
          to_section_id: string | null;
          to_session_id: string;
        };
        Insert: {
          action: string;
          approved_by: string;
          average_score?: number | null;
          created_at?: string;
          decision_date?: string;
          from_enrollment_id: string;
          from_section_id?: string | null;
          from_session_id: string;
          id?: string;
          reason?: string | null;
          school_id: string;
          student_id: string;
          to_enrollment_id?: string | null;
          to_section_id?: string | null;
          to_session_id: string;
        };
        Update: {
          action?: string;
          approved_by?: string;
          average_score?: number | null;
          created_at?: string;
          decision_date?: string;
          from_enrollment_id?: string;
          from_section_id?: string | null;
          from_session_id?: string;
          id?: string;
          reason?: string | null;
          school_id?: string;
          student_id?: string;
          to_enrollment_id?: string | null;
          to_section_id?: string | null;
          to_session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "promotions_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "promotions_from_enrollment_id_fkey";
            columns: ["from_enrollment_id"];
            isOneToOne: false;
            referencedRelation: "student_enrollments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "promotions_from_section_id_fkey";
            columns: ["from_section_id"];
            isOneToOne: false;
            referencedRelation: "class_sections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "promotions_from_session_id_fkey";
            columns: ["from_session_id"];
            isOneToOne: false;
            referencedRelation: "academic_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "promotions_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "promotions_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "promotions_to_enrollment_id_fkey";
            columns: ["to_enrollment_id"];
            isOneToOne: false;
            referencedRelation: "student_enrollments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "promotions_to_section_id_fkey";
            columns: ["to_section_id"];
            isOneToOne: false;
            referencedRelation: "class_sections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "promotions_to_session_id_fkey";
            columns: ["to_session_id"];
            isOneToOne: false;
            referencedRelation: "academic_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      receipts: {
        Row: {
          created_at: string;
          id: string;
          issued_at: string;
          payment_id: string;
          receipt_number: string;
          school_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          issued_at?: string;
          payment_id: string;
          receipt_number: string;
          school_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          issued_at?: string;
          payment_id?: string;
          receipt_number?: string;
          school_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "receipts_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: true;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "receipts_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      report_cards: {
        Row: {
          created_at: string;
          file_path: string | null;
          generated_at: string | null;
          generated_by: string | null;
          id: string;
          published_at: string | null;
          result_version: number;
          school_id: string;
          status: string;
          student_enrollment_id: string;
          term_id: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          file_path?: string | null;
          generated_at?: string | null;
          generated_by?: string | null;
          id?: string;
          published_at?: string | null;
          result_version?: number;
          school_id: string;
          status?: string;
          student_enrollment_id: string;
          term_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          file_path?: string | null;
          generated_at?: string | null;
          generated_by?: string | null;
          id?: string;
          published_at?: string | null;
          result_version?: number;
          school_id?: string;
          status?: string;
          student_enrollment_id?: string;
          term_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "report_cards_generated_by_fkey";
            columns: ["generated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "report_cards_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "report_cards_student_enrollment_id_fkey";
            columns: ["student_enrollment_id"];
            isOneToOne: false;
            referencedRelation: "student_enrollments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "report_cards_term_id_fkey";
            columns: ["term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
        ];
      };
      result_comments: {
        Row: {
          author_id: string;
          author_role: string;
          comment: string;
          created_at: string;
          id: string;
          school_id: string;
          term_result_id: string;
          updated_at: string;
        };
        Insert: {
          author_id: string;
          author_role: string;
          comment: string;
          created_at?: string;
          id?: string;
          school_id: string;
          term_result_id: string;
          updated_at?: string;
        };
        Update: {
          author_id?: string;
          author_role?: string;
          comment?: string;
          created_at?: string;
          id?: string;
          school_id?: string;
          term_result_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "result_comments_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "result_comments_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "result_comments_term_result_id_fkey";
            columns: ["term_result_id"];
            isOneToOne: false;
            referencedRelation: "term_results";
            referencedColumns: ["id"];
          },
        ];
      };
      rooms: {
        Row: {
          capacity: number;
          created_at: string;
          id: string;
          name: string;
          school_id: string;
          status: string;
          type: string;
          updated_at: string;
        };
        Insert: {
          capacity?: number;
          created_at?: string;
          id?: string;
          name: string;
          school_id: string;
          status?: string;
          type?: string;
          updated_at?: string;
        };
        Update: {
          capacity?: number;
          created_at?: string;
          id?: string;
          name?: string;
          school_id?: string;
          status?: string;
          type?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rooms_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      school_memberships: {
        Row: {
          created_at: string;
          id: string;
          role: string;
          school_id: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          role: string;
          school_id: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: string;
          school_id?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "school_memberships_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "school_memberships_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      school_settings: {
        Row: {
          attendance_config: Json;
          branding_settings: Json;
          created_at: string;
          current_session_id: string | null;
          current_term_id: string | null;
          enabled_modules: Json;
          grading_config: Json;
          id: string;
          ranking_config: Json;
          school_id: string;
          updated_at: string;
        };
        Insert: {
          attendance_config?: Json;
          branding_settings?: Json;
          created_at?: string;
          current_session_id?: string | null;
          current_term_id?: string | null;
          enabled_modules?: Json;
          grading_config?: Json;
          id?: string;
          ranking_config?: Json;
          school_id: string;
          updated_at?: string;
        };
        Update: {
          attendance_config?: Json;
          branding_settings?: Json;
          created_at?: string;
          current_session_id?: string | null;
          current_term_id?: string | null;
          enabled_modules?: Json;
          grading_config?: Json;
          id?: string;
          ranking_config?: Json;
          school_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fk_school_settings_session";
            columns: ["current_session_id"];
            isOneToOne: false;
            referencedRelation: "academic_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fk_school_settings_term";
            columns: ["current_term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "school_settings_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: true;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      schools: {
        Row: {
          address: string | null;
          code: string;
          created_at: string;
          email: string | null;
          id: string;
          logo_url: string | null;
          name: string;
          phone: string | null;
          status: string;
          timezone: string;
          updated_at: string;
          website_url: string | null;
        };
        Insert: {
          address?: string | null;
          code: string;
          created_at?: string;
          email?: string | null;
          id?: string;
          logo_url?: string | null;
          name: string;
          phone?: string | null;
          status?: string;
          timezone?: string;
          updated_at?: string;
          website_url?: string | null;
        };
        Update: {
          address?: string | null;
          code?: string;
          created_at?: string;
          email?: string | null;
          id?: string;
          logo_url?: string | null;
          name?: string;
          phone?: string | null;
          status?: string;
          timezone?: string;
          updated_at?: string;
          website_url?: string | null;
        };
        Relationships: [];
      };
      scores: {
        Row: {
          assessment_component_id: string;
          comment: string | null;
          created_at: string;
          entered_by: string | null;
          id: string;
          locked_at: string | null;
          school_id: string;
          score: number | null;
          status: string;
          student_enrollment_id: string;
          submitted_at: string | null;
          teacher_assignment_id: string;
          updated_at: string;
          verified_at: string | null;
        };
        Insert: {
          assessment_component_id: string;
          comment?: string | null;
          created_at?: string;
          entered_by?: string | null;
          id?: string;
          locked_at?: string | null;
          school_id: string;
          score?: number | null;
          status?: string;
          student_enrollment_id: string;
          submitted_at?: string | null;
          teacher_assignment_id: string;
          updated_at?: string;
          verified_at?: string | null;
        };
        Update: {
          assessment_component_id?: string;
          comment?: string | null;
          created_at?: string;
          entered_by?: string | null;
          id?: string;
          locked_at?: string | null;
          school_id?: string;
          score?: number | null;
          status?: string;
          student_enrollment_id?: string;
          submitted_at?: string | null;
          teacher_assignment_id?: string;
          updated_at?: string;
          verified_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "scores_assessment_component_id_fkey";
            columns: ["assessment_component_id"];
            isOneToOne: false;
            referencedRelation: "assessment_components";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scores_entered_by_fkey";
            columns: ["entered_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scores_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scores_student_enrollment_id_fkey";
            columns: ["student_enrollment_id"];
            isOneToOne: false;
            referencedRelation: "student_enrollments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scores_teacher_assignment_id_fkey";
            columns: ["teacher_assignment_id"];
            isOneToOne: false;
            referencedRelation: "teacher_assignments";
            referencedColumns: ["id"];
          },
        ];
      };
      staff_departments: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          school_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          school_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          school_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "staff_departments_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      student_enrollments: {
        Row: {
          academic_session_id: string;
          class_section_id: string;
          created_at: string;
          end_date: string | null;
          id: string;
          roll_number: string | null;
          school_id: string;
          start_date: string;
          status: string;
          student_id: string;
          updated_at: string;
        };
        Insert: {
          academic_session_id: string;
          class_section_id: string;
          created_at?: string;
          end_date?: string | null;
          id?: string;
          roll_number?: string | null;
          school_id: string;
          start_date?: string;
          status?: string;
          student_id: string;
          updated_at?: string;
        };
        Update: {
          academic_session_id?: string;
          class_section_id?: string;
          created_at?: string;
          end_date?: string | null;
          id?: string;
          roll_number?: string | null;
          school_id?: string;
          start_date?: string;
          status?: string;
          student_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "student_enrollments_academic_session_id_fkey";
            columns: ["academic_session_id"];
            isOneToOne: false;
            referencedRelation: "academic_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_enrollments_class_section_id_fkey";
            columns: ["class_section_id"];
            isOneToOne: false;
            referencedRelation: "class_sections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_enrollments_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_enrollments_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
        ];
      };
      student_guardians: {
        Row: {
          created_at: string;
          guardian_id: string;
          id: string;
          is_primary: boolean;
          receives_notifications: boolean;
          student_id: string;
        };
        Insert: {
          created_at?: string;
          guardian_id: string;
          id?: string;
          is_primary?: boolean;
          receives_notifications?: boolean;
          student_id: string;
        };
        Update: {
          created_at?: string;
          guardian_id?: string;
          id?: string;
          is_primary?: boolean;
          receives_notifications?: boolean;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "student_guardians_guardian_id_fkey";
            columns: ["guardian_id"];
            isOneToOne: false;
            referencedRelation: "guardians";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_guardians_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
        ];
      };
      student_invoices: {
        Row: {
          balance: number;
          created_at: string;
          due_date: string;
          id: string;
          invoice_number: string;
          paid_amount: number;
          school_id: string;
          status: string;
          student_id: string;
          term_id: string;
          total_amount: number;
          updated_at: string;
        };
        Insert: {
          balance?: number;
          created_at?: string;
          due_date: string;
          id?: string;
          invoice_number: string;
          paid_amount?: number;
          school_id: string;
          status?: string;
          student_id: string;
          term_id: string;
          total_amount: number;
          updated_at?: string;
        };
        Update: {
          balance?: number;
          created_at?: string;
          due_date?: string;
          id?: string;
          invoice_number?: string;
          paid_amount?: number;
          school_id?: string;
          status?: string;
          student_id?: string;
          term_id?: string;
          total_amount?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "student_invoices_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_invoices_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_invoices_term_id_fkey";
            columns: ["term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
        ];
      };
      students: {
        Row: {
          address: string | null;
          admission_date: string;
          admission_number: string;
          created_at: string;
          date_of_birth: string;
          first_name: string;
          gender: string;
          id: string;
          last_name: string;
          middle_name: string | null;
          photo_url: string | null;
          school_id: string;
          status: string;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          address?: string | null;
          admission_date?: string;
          admission_number: string;
          created_at?: string;
          date_of_birth: string;
          first_name: string;
          gender: string;
          id?: string;
          last_name: string;
          middle_name?: string | null;
          photo_url?: string | null;
          school_id: string;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          address?: string | null;
          admission_date?: string;
          admission_number?: string;
          created_at?: string;
          date_of_birth?: string;
          first_name?: string;
          gender?: string;
          id?: string;
          last_name?: string;
          middle_name?: string | null;
          photo_url?: string | null;
          school_id?: string;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "students_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "students_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      subject_results: {
        Row: {
          calculation_version: number;
          created_at: string;
          grade: string | null;
          id: string;
          remark: string | null;
          school_id: string;
          status: string;
          student_enrollment_id: string;
          subject_id: string;
          subject_position: number | null;
          term_id: string;
          total_score: number | null;
          updated_at: string;
        };
        Insert: {
          calculation_version?: number;
          created_at?: string;
          grade?: string | null;
          id?: string;
          remark?: string | null;
          school_id: string;
          status?: string;
          student_enrollment_id: string;
          subject_id: string;
          subject_position?: number | null;
          term_id: string;
          total_score?: number | null;
          updated_at?: string;
        };
        Update: {
          calculation_version?: number;
          created_at?: string;
          grade?: string | null;
          id?: string;
          remark?: string | null;
          school_id?: string;
          status?: string;
          student_enrollment_id?: string;
          subject_id?: string;
          subject_position?: number | null;
          term_id?: string;
          total_score?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subject_results_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subject_results_student_enrollment_id_fkey";
            columns: ["student_enrollment_id"];
            isOneToOne: false;
            referencedRelation: "student_enrollments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subject_results_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subject_results_term_id_fkey";
            columns: ["term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
        ];
      };
      subjects: {
        Row: {
          code: string;
          created_at: string;
          description: string | null;
          id: string;
          name: string;
          school_id: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          code: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
          school_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
          school_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subjects_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      teacher_assignments: {
        Row: {
          academic_session_id: string;
          class_subject_id: string;
          created_at: string;
          id: string;
          is_primary_teacher: boolean;
          school_id: string;
          teacher_id: string;
          term_id: string;
          updated_at: string;
        };
        Insert: {
          academic_session_id: string;
          class_subject_id: string;
          created_at?: string;
          id?: string;
          is_primary_teacher?: boolean;
          school_id: string;
          teacher_id: string;
          term_id: string;
          updated_at?: string;
        };
        Update: {
          academic_session_id?: string;
          class_subject_id?: string;
          created_at?: string;
          id?: string;
          is_primary_teacher?: boolean;
          school_id?: string;
          teacher_id?: string;
          term_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "teacher_assignments_academic_session_id_fkey";
            columns: ["academic_session_id"];
            isOneToOne: false;
            referencedRelation: "academic_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "teacher_assignments_class_subject_id_fkey";
            columns: ["class_subject_id"];
            isOneToOne: false;
            referencedRelation: "class_subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "teacher_assignments_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "teacher_assignments_teacher_id_fkey";
            columns: ["teacher_id"];
            isOneToOne: false;
            referencedRelation: "teachers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "teacher_assignments_term_id_fkey";
            columns: ["term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
        ];
      };
      teachers: {
        Row: {
          created_at: string;
          department_id: string | null;
          employment_date: string;
          id: string;
          phone: string;
          qualification: string | null;
          school_id: string;
          staff_number: string;
          status: string;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          created_at?: string;
          department_id?: string | null;
          employment_date?: string;
          id?: string;
          phone: string;
          qualification?: string | null;
          school_id: string;
          staff_number: string;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          department_id?: string | null;
          employment_date?: string;
          id?: string;
          phone?: string;
          qualification?: string | null;
          school_id?: string;
          staff_number?: string;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "teachers_department_id_fkey";
            columns: ["department_id"];
            isOneToOne: false;
            referencedRelation: "staff_departments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "teachers_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "teachers_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      term_results: {
        Row: {
          approved_at: string | null;
          attendance_percentage: number;
          average_score: number | null;
          calculated_at: string | null;
          calculation_version: number;
          created_at: string;
          id: string;
          overall_position: number | null;
          published_at: string | null;
          school_id: string;
          status: string;
          student_enrollment_id: string;
          subjects_failed: number;
          subjects_passed: number;
          subjects_taken: number;
          term_id: string;
          total_score: number | null;
          updated_at: string;
        };
        Insert: {
          approved_at?: string | null;
          attendance_percentage?: number;
          average_score?: number | null;
          calculated_at?: string | null;
          calculation_version?: number;
          created_at?: string;
          id?: string;
          overall_position?: number | null;
          published_at?: string | null;
          school_id: string;
          status?: string;
          student_enrollment_id: string;
          subjects_failed?: number;
          subjects_passed?: number;
          subjects_taken?: number;
          term_id: string;
          total_score?: number | null;
          updated_at?: string;
        };
        Update: {
          approved_at?: string | null;
          attendance_percentage?: number;
          average_score?: number | null;
          calculated_at?: string | null;
          calculation_version?: number;
          created_at?: string;
          id?: string;
          overall_position?: number | null;
          published_at?: string | null;
          school_id?: string;
          status?: string;
          student_enrollment_id?: string;
          subjects_failed?: number;
          subjects_passed?: number;
          subjects_taken?: number;
          term_id?: string;
          total_score?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "term_results_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "term_results_student_enrollment_id_fkey";
            columns: ["student_enrollment_id"];
            isOneToOne: false;
            referencedRelation: "student_enrollments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "term_results_term_id_fkey";
            columns: ["term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
        ];
      };
      terms: {
        Row: {
          academic_session_id: string;
          created_at: string;
          end_date: string;
          id: string;
          is_current: boolean;
          name: string;
          school_id: string;
          sequence_no: number;
          start_date: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          academic_session_id: string;
          created_at?: string;
          end_date: string;
          id?: string;
          is_current?: boolean;
          name: string;
          school_id: string;
          sequence_no: number;
          start_date: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          academic_session_id?: string;
          created_at?: string;
          end_date?: string;
          id?: string;
          is_current?: boolean;
          name?: string;
          school_id?: string;
          sequence_no?: number;
          start_date?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "terms_academic_session_id_fkey";
            columns: ["academic_session_id"];
            isOneToOne: false;
            referencedRelation: "academic_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "terms_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      timetable_entries: {
        Row: {
          academic_session_id: string;
          academic_term_id: string | null;
          class_section_id: string;
          created_at: string;
          created_by: string | null;
          day_of_week: string;
          end_time: string;
          id: string;
          notes: string | null;
          period_number: number;
          room_id: string | null;
          room_name: string | null;
          school_id: string;
          start_time: string;
          status: string;
          subject_id: string;
          teacher_assignment_id: string | null;
          teacher_id: string;
          term_id: string;
          updated_at: string;
        };
        Insert: {
          academic_session_id: string;
          academic_term_id?: string | null;
          class_section_id: string;
          created_at?: string;
          created_by?: string | null;
          day_of_week: string;
          end_time: string;
          id?: string;
          notes?: string | null;
          period_number: number;
          room_id?: string | null;
          room_name?: string | null;
          school_id: string;
          start_time: string;
          status?: string;
          subject_id: string;
          teacher_assignment_id?: string | null;
          teacher_id: string;
          term_id: string;
          updated_at?: string;
        };
        Update: {
          academic_session_id?: string;
          academic_term_id?: string | null;
          class_section_id?: string;
          created_at?: string;
          created_by?: string | null;
          day_of_week?: string;
          end_time?: string;
          id?: string;
          notes?: string | null;
          period_number?: number;
          room_id?: string | null;
          room_name?: string | null;
          school_id?: string;
          start_time?: string;
          status?: string;
          subject_id?: string;
          teacher_assignment_id?: string | null;
          teacher_id?: string;
          term_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "timetable_entries_academic_session_id_fkey";
            columns: ["academic_session_id"];
            isOneToOne: false;
            referencedRelation: "academic_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timetable_entries_academic_term_id_fkey";
            columns: ["academic_term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timetable_entries_class_section_id_fkey";
            columns: ["class_section_id"];
            isOneToOne: false;
            referencedRelation: "class_sections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timetable_entries_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timetable_entries_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timetable_entries_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timetable_entries_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timetable_entries_teacher_assignment_id_fkey";
            columns: ["teacher_assignment_id"];
            isOneToOne: false;
            referencedRelation: "teacher_assignments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timetable_entries_teacher_id_fkey";
            columns: ["teacher_id"];
            isOneToOne: false;
            referencedRelation: "teachers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timetable_entries_term_id_fkey";
            columns: ["term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
        ];
      };
      transport_assignments: {
        Row: {
          created_at: string;
          id: string;
          route_id: string;
          stop_id: string | null;
          student_enrollment_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          route_id: string;
          stop_id?: string | null;
          student_enrollment_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          route_id?: string;
          stop_id?: string | null;
          student_enrollment_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transport_assignments_route_id_fkey";
            columns: ["route_id"];
            isOneToOne: false;
            referencedRelation: "transport_routes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transport_assignments_stop_id_fkey";
            columns: ["stop_id"];
            isOneToOne: false;
            referencedRelation: "transport_stops";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transport_assignments_student_enrollment_id_fkey";
            columns: ["student_enrollment_id"];
            isOneToOne: false;
            referencedRelation: "student_enrollments";
            referencedColumns: ["id"];
          },
        ];
      };
      transport_drivers: {
        Row: {
          created_at: string;
          id: string;
          license_number: string;
          name: string;
          phone: string;
          school_id: string;
          status: string;
          user_id: string | null;
        };
        Insert: {
          created_at?: string;
          id?: string;
          license_number: string;
          name: string;
          phone: string;
          school_id: string;
          status?: string;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          license_number?: string;
          name?: string;
          phone?: string;
          school_id?: string;
          status?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "transport_drivers_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transport_drivers_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      transport_routes: {
        Row: {
          created_at: string;
          driver_id: string | null;
          fee: number;
          id: string;
          name: string;
          school_id: string;
          updated_at: string;
          vehicle_id: string | null;
        };
        Insert: {
          created_at?: string;
          driver_id?: string | null;
          fee?: number;
          id?: string;
          name: string;
          school_id: string;
          updated_at?: string;
          vehicle_id?: string | null;
        };
        Update: {
          created_at?: string;
          driver_id?: string | null;
          fee?: number;
          id?: string;
          name?: string;
          school_id?: string;
          updated_at?: string;
          vehicle_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "transport_routes_driver_id_fkey";
            columns: ["driver_id"];
            isOneToOne: false;
            referencedRelation: "transport_drivers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transport_routes_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transport_routes_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "transport_vehicles";
            referencedColumns: ["id"];
          },
        ];
      };
      transport_stops: {
        Row: {
          created_at: string;
          dropoff_time: string | null;
          id: string;
          name: string;
          pickup_time: string | null;
          route_id: string;
          sequence_no: number;
        };
        Insert: {
          created_at?: string;
          dropoff_time?: string | null;
          id?: string;
          name: string;
          pickup_time?: string | null;
          route_id: string;
          sequence_no?: number;
        };
        Update: {
          created_at?: string;
          dropoff_time?: string | null;
          id?: string;
          name?: string;
          pickup_time?: string | null;
          route_id?: string;
          sequence_no?: number;
        };
        Relationships: [
          {
            foreignKeyName: "transport_stops_route_id_fkey";
            columns: ["route_id"];
            isOneToOne: false;
            referencedRelation: "transport_routes";
            referencedColumns: ["id"];
          },
        ];
      };
      transport_vehicles: {
        Row: {
          capacity: number;
          created_at: string;
          id: string;
          model: string;
          plate_number: string;
          school_id: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          capacity: number;
          created_at?: string;
          id?: string;
          model: string;
          plate_number: string;
          school_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          capacity?: number;
          created_at?: string;
          id?: string;
          model?: string;
          plate_number?: string;
          school_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transport_vehicles_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      auth_uid: { Args: never; Returns: string };
      batch_create_timetable_entries: {
        Args: { p_entries: Json; p_school_id: string };
        Returns: Json;
      };
      batch_register_exam_candidates: {
        Args: { p_desk_prefix?: string; p_exam_id: string };
        Returns: number;
      };
      calculate_class_results: {
        Args: { p_class_section_id: string; p_term_id: string };
        Returns: Json;
      };
      copy_timetable_schedule: {
        Args: {
          p_class_section_id?: string;
          p_school_id: string;
          p_source_session_id: string;
          p_source_term_id: string;
          p_target_session_id: string;
          p_target_term_id: string;
        };
        Returns: Json;
      };
      enroll_admission_application: {
        Args: {
          p_academic_session_id?: string;
          p_academic_term_id?: string;
          p_admission_number?: string;
          p_application_id: string;
          p_class_section_id: string;
        };
        Returns: Json;
      };
      execute_batch_promotions: { Args: { p_promotions: Json }; Returns: Json };
      execute_student_promotion: {
        Args: {
          p_action: string;
          p_average_score?: number;
          p_from_enrollment_id: string;
          p_from_session_id: string;
          p_reason?: string;
          p_student_id: string;
          p_to_section_id?: string;
          p_to_session_id: string;
        };
        Returns: Json;
      };
      get_current_user_profile: { Args: never; Returns: Json };
      get_my_school_ids: {
        Args: never;
        Returns: {
          school_id: string;
        }[];
      };
      has_school_role: {
        Args: { p_roles: string[]; p_school_id: string };
        Returns: boolean;
      };
      is_form_master_of_section: {
        Args: { p_section_id: string };
        Returns: boolean;
      };
      is_parent_of_student: { Args: { p_student_id: string }; Returns: boolean };
      is_school_admin: { Args: { p_school_id: string }; Returns: boolean };
      is_student_user: { Args: { p_student_id: string }; Returns: boolean };
      is_teacher_of_assignment: {
        Args: { p_assignment_id: string };
        Returns: boolean;
      };
      is_teacher_of_class_section: {
        Args: { p_section_id: string };
        Returns: boolean;
      };
      record_exam_candidate_attendance: {
        Args: { p_candidate_id: string; p_notes?: string; p_status: string };
        Returns: undefined;
      };
      set_class_result_status: {
        Args: {
          p_class_section_id: string;
          p_reason?: string;
          p_status: string;
          p_term_id: string;
        };
        Returns: Json;
      };
      transition_exam_session_status: {
        Args: { p_new_status: string; p_session_id: string };
        Returns: undefined;
      };
      validate_exam_conflicts: {
        Args: {
          p_class_section_id: string;
          p_end_time: string;
          p_exam_date: string;
          p_exclude_exam_id?: string;
          p_room_id?: string;
          p_school_id: string;
          p_start_time: string;
          p_teacher_ids?: string[];
          p_venue_name?: string;
        };
        Returns: {
          conflict_type: string;
          conflicting_id: string;
          message: string;
        }[];
      };
      validate_timetable_conflicts: {
        Args: {
          p_day: string;
          p_end: string;
          p_exclude_id?: string;
          p_period: number;
          p_room_id?: string;
          p_room_name?: string;
          p_school_id: string;
          p_section_id: string;
          p_session_id: string;
          p_start: string;
          p_subject_id: string;
          p_teacher_id: string;
          p_term_id: string;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
