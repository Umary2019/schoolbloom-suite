import { delay, getDb, mutate, uid } from "@/lib/db";
import { formatSupabaseError } from "@/lib/errorUtils";
import { supabase } from "@/lib/supabase/client";
import { authService } from "@/services/authService";
import type { ID, TeacherAssignment } from "@/types";
import type { AssignmentRepository } from "./types";

export class MockAssignmentRepository implements AssignmentRepository {
  async getAssignments(): Promise<TeacherAssignment[]> {
    return [...getDb().assignments];
  }

  async assign(data: Omit<TeacherAssignment, "id">): Promise<ID> {
    await delay();
    const id = uid("asn");
    mutate((db) => {
      db.assignments.push({ ...data, id });
    });
    return id;
  }

  async unassign(id: ID): Promise<void> {
    await delay();
    mutate((db) => {
      db.assignments = db.assignments.filter((a) => a.id !== id);
    });
  }
}

export class SupabaseAssignmentRepository implements AssignmentRepository {
  private getSchoolId(): string {
    const school = authService.getActiveSchool();
    if (!school?.id) {
      throw new Error("No active school context found.");
    }
    return school.id;
  }

  async getAssignments(): Promise<TeacherAssignment[]> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("teacher_assignments")
      .select("*, class_subjects(class_section_id, subject_id)")
      .eq("school_id", schoolId);

    if (error) throw new Error(formatSupabaseError(error));

    return (data || []).map((row) => {
      const cs = row.class_subjects as { class_section_id: string; subject_id: string } | null;
      return {
        id: row.id,
        teacherId: row.teacher_id,
        subjectId: cs?.subject_id || "",
        classSectionId: cs?.class_section_id || "",
        termId: row.term_id,
      };
    });
  }

  async assign(data: Omit<TeacherAssignment, "id">): Promise<ID> {
    const schoolId = this.getSchoolId();

    // 1. Find or create the class_subjects record linking this section and subject
    let classSubjectId: string | null = null;
    const { data: existingCs } = await supabase
      .from("class_subjects")
      .select("id")
      .eq("school_id", schoolId)
      .eq("class_section_id", data.classSectionId)
      .eq("subject_id", data.subjectId)
      .maybeSingle();

    if (existingCs) {
      classSubjectId = existingCs.id;
    } else {
      const { data: createdCs, error: csErr } = await supabase
        .from("class_subjects")
        .insert({
          school_id: schoolId,
          class_section_id: data.classSectionId,
          subject_id: data.subjectId,
          is_compulsory: true,
          counts_for_overall: true,
          counts_for_position: true,
        })
        .select("id")
        .single();

      if (csErr) throw new Error(formatSupabaseError(csErr));
      classSubjectId = createdCs.id;
    }

    // 2. Resolve academic session ID
    let sessionId: string | null = null;
    const { data: settings } = await supabase
      .from("school_settings")
      .select("current_session_id")
      .eq("school_id", schoolId)
      .maybeSingle();

    sessionId = settings?.current_session_id || null;
    if (!sessionId) {
      const { data: activeSession } = await supabase
        .from("academic_sessions")
        .select("id")
        .eq("school_id", schoolId)
        .eq("is_current", true)
        .maybeSingle();
      sessionId = activeSession?.id || null;
    }

    if (!sessionId) {
      throw new Error("No active academic session found for assigning teacher.");
    }

    // 3. Insert or return existing assignment
    const { data: existingAssign } = await supabase
      .from("teacher_assignments")
      .select("id")
      .eq("school_id", schoolId)
      .eq("teacher_id", data.teacherId)
      .eq("class_subject_id", classSubjectId)
      .eq("term_id", data.termId)
      .maybeSingle();

    if (existingAssign) {
      return existingAssign.id;
    }

    const { data: created, error } = await supabase
      .from("teacher_assignments")
      .insert({
        school_id: schoolId,
        teacher_id: data.teacherId,
        class_subject_id: classSubjectId,
        academic_session_id: sessionId,
        term_id: data.termId,
        is_primary_teacher: true,
      })
      .select("id")
      .single();

    if (error) throw new Error(formatSupabaseError(error));
    return created.id;
  }

  async unassign(id: ID): Promise<void> {
    const schoolId = this.getSchoolId();
    const { error } = await supabase
      .from("teacher_assignments")
      .delete()
      .eq("id", id)
      .eq("school_id", schoolId);

    if (error) throw new Error(formatSupabaseError(error));
  }
}
