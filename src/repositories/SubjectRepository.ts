import { delay, getDb, mutate, uid } from "@/lib/db";
import { formatSupabaseError } from "@/lib/errorUtils";
import { supabase } from "@/lib/supabase/client";
import { authService } from "@/services/authService";
import type { Database } from "@/types/database.types";
import type { ID, Subject } from "@/types";
import type { SubjectRepository } from "./types";

export class MockSubjectRepository implements SubjectRepository {
  async getSubjects(): Promise<Subject[]> {
    return [...getDb().subjects];
  }

  async getSubject(id: ID): Promise<Subject | undefined> {
    return getDb().subjects.find((s) => s.id === id);
  }

  async createSubject(data: Omit<Subject, "id">): Promise<ID> {
    await delay();
    const id = uid("sub");
    mutate((db) => {
      db.subjects.push({ ...data, id });
    });
    return id;
  }

  async updateSubject(id: ID, data: Partial<Subject>): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.subjects.findIndex((s) => s.id === id);
      if (idx >= 0) db.subjects[idx] = { ...db.subjects[idx], ...data };
    });
  }

  async deleteSubject(id: ID): Promise<void> {
    await delay();
    mutate((db) => {
      db.subjects = db.subjects.filter((s) => s.id !== id);
    });
  }
}

export class SupabaseSubjectRepository implements SubjectRepository {
  private getSchoolId(): string {
    const school = authService.getActiveSchool();
    if (!school?.id) {
      throw new Error("No active school context found.");
    }
    return school.id;
  }

  async getSubjects(): Promise<Subject[]> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("subjects")
      .select("*, class_subjects(*, class_sections(class_id))")
      .eq("school_id", schoolId)
      .neq("status", "ARCHIVED")
      .order("name");

    if (error) throw new Error(formatSupabaseError(error));

    return (data || []).map((row) => {
      const csList = row.class_subjects || [];
      const classIdSet = new Set<string>();

      for (const cs of csList) {
        const clsId = cs.class_sections?.class_id;
        if (clsId) {
          classIdSet.add(clsId);
        }
      }

      const compulsory = csList.length === 0 ? true : csList.some((cs) => cs.is_compulsory);
      const countsToOverall =
        csList.length === 0 ? true : csList.some((cs) => cs.counts_for_overall);
      const countsToPosition =
        csList.length === 0 ? true : csList.some((cs) => cs.counts_for_position);

      return {
        id: row.id,
        code: row.code,
        name: row.name,
        compulsory,
        countsToOverall,
        countsToPosition,
        classIds: Array.from(classIdSet),
      };
    });
  }

  async getSubject(id: ID): Promise<Subject | undefined> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("subjects")
      .select("*, class_subjects(*, class_sections(class_id))")
      .eq("id", id)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (error) throw new Error(formatSupabaseError(error));
    if (!data) return undefined;

    const csList = data.class_subjects || [];
    const classIdSet = new Set<string>();

    for (const cs of csList) {
      const clsId = cs.class_sections?.class_id;
      if (clsId) {
        classIdSet.add(clsId);
      }
    }

    return {
      id: data.id,
      code: data.code,
      name: data.name,
      compulsory: csList.length === 0 ? true : csList.some((cs) => cs.is_compulsory),
      countsToOverall: csList.length === 0 ? true : csList.some((cs) => cs.counts_for_overall),
      countsToPosition: csList.length === 0 ? true : csList.some((cs) => cs.counts_for_position),
      classIds: Array.from(classIdSet),
    };
  }

  async createSubject(data: Omit<Subject, "id">): Promise<ID> {
    const schoolId = this.getSchoolId();

    // 1. Insert into subjects
    const { data: created, error } = await supabase
      .from("subjects")
      .insert({
        school_id: schoolId,
        code: data.code.toUpperCase().trim(),
        name: data.name.trim(),
        status: "ACTIVE",
      })
      .select("id")
      .single();

    if (error) throw new Error(formatSupabaseError(error));
    const subjectId = created.id;

    // 2. Link to class sections if classIds are provided
    if (data.classIds && data.classIds.length > 0) {
      const { data: sections } = await supabase
        .from("class_sections")
        .select("id, class_id")
        .eq("school_id", schoolId)
        .in("class_id", data.classIds);

      if (sections && sections.length > 0) {
        const rows = sections.map((sec) => ({
          school_id: schoolId,
          class_section_id: sec.id,
          subject_id: subjectId,
          is_compulsory: data.compulsory !== undefined ? data.compulsory : true,
          counts_for_overall: data.countsToOverall !== undefined ? data.countsToOverall : true,
          counts_for_position: data.countsToPosition !== undefined ? data.countsToPosition : true,
        }));

        const { error: csErr } = await supabase.from("class_subjects").insert(rows);
        if (csErr) throw new Error(formatSupabaseError(csErr));
      }
    }

    return subjectId;
  }

  async updateSubject(id: ID, data: Partial<Subject>): Promise<void> {
    const schoolId = this.getSchoolId();

    // 1. Update basic fields in subjects table
    const updatePayload: Database["public"]["Tables"]["subjects"]["Update"] = {};
    if (data.code !== undefined) updatePayload.code = data.code.toUpperCase().trim();
    if (data.name !== undefined) updatePayload.name = data.name.trim();

    if (Object.keys(updatePayload).length > 0) {
      const { error } = await supabase
        .from("subjects")
        .update(updatePayload)
        .eq("id", id)
        .eq("school_id", schoolId);

      if (error) throw new Error(formatSupabaseError(error));
    }

    // 2. Update class_subjects configuration if classIds or flags changed
    if (data.classIds !== undefined) {
      // Find sections for new classIds
      const { data: sections } = await supabase
        .from("class_sections")
        .select("id, class_id")
        .eq("school_id", schoolId)
        .in("class_id", data.classIds);

      // Remove existing class_subjects for this subject
      await supabase.from("class_subjects").delete().eq("subject_id", id).eq("school_id", schoolId);

      if (sections && sections.length > 0) {
        const rows = sections.map((sec) => ({
          school_id: schoolId,
          class_section_id: sec.id,
          subject_id: id,
          is_compulsory: data.compulsory !== undefined ? data.compulsory : true,
          counts_for_overall: data.countsToOverall !== undefined ? data.countsToOverall : true,
          counts_for_position: data.countsToPosition !== undefined ? data.countsToPosition : true,
        }));

        const { error: insertErr } = await supabase.from("class_subjects").insert(rows);
        if (insertErr) throw new Error(formatSupabaseError(insertErr));
      }
    } else if (
      data.compulsory !== undefined ||
      data.countsToOverall !== undefined ||
      data.countsToPosition !== undefined
    ) {
      const flagUpdates: Database["public"]["Tables"]["class_subjects"]["Update"] = {};
      if (data.compulsory !== undefined) flagUpdates.is_compulsory = data.compulsory;
      if (data.countsToOverall !== undefined) flagUpdates.counts_for_overall = data.countsToOverall;
      if (data.countsToPosition !== undefined) {
        flagUpdates.counts_for_position = data.countsToPosition;
      }

      await supabase
        .from("class_subjects")
        .update(flagUpdates)
        .eq("subject_id", id)
        .eq("school_id", schoolId);
    }
  }

  async deleteSubject(id: ID): Promise<void> {
    const schoolId = this.getSchoolId();
    // Soft-archive by setting status to ARCHIVED to preserve historical records
    const { error } = await supabase
      .from("subjects")
      .update({ status: "ARCHIVED" })
      .eq("id", id)
      .eq("school_id", schoolId);

    if (error) throw new Error(formatSupabaseError(error));
  }
}
