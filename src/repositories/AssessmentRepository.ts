import { delay, getDb, mutate, uid } from "@/lib/db";
import { formatSupabaseError } from "@/lib/errorUtils";
import { supabase } from "@/lib/supabase/client";
import { authService } from "@/services/authService";
import type { Database } from "@/types/database.types";
import type { AssessmentComponent, AssessmentScheme, ID } from "@/types";
import type { AssessmentRepository } from "./types";

type AssessmentSchemeRow = Database["public"]["Tables"]["assessment_schemes"]["Row"];
type AssessmentComponentRow = Database["public"]["Tables"]["assessment_components"]["Row"];

export function deriveShortName(name: string): string {
  const trimmed = name.trim();
  if (/^exam/i.test(trimmed)) return "EXAM";
  if (/^assign/i.test(trimmed)) return "ASG";
  const caMatch = trimmed.match(/CA\s*(\d+)/i);
  if (caMatch) return `CA${caMatch[1]}`;
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 4).toUpperCase();
  return parts
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 4);
}

function toAssessmentScheme(row: AssessmentSchemeRow): AssessmentScheme {
  return {
    id: row.id,
    name: row.name,
    description: `Total marks: ${row.total_marks}`,
    active: row.status === "ACTIVE",
    schoolId: row.school_id,
    academicSessionId: row.academic_session_id ?? undefined,
    termId: row.term_id ?? undefined,
    totalMarks: row.total_marks,
  };
}

function toAssessmentComponent(row: AssessmentComponentRow): AssessmentComponent {
  return {
    id: row.id,
    schemeId: row.assessment_scheme_id,
    name: row.name,
    shortName: deriveShortName(row.name),
    maxScore: Number(row.max_score),
    order: row.sequence_no,
    isExam: row.is_exam,
  };
}

export class MockAssessmentRepository implements AssessmentRepository {
  async getSchemes(schoolId?: ID): Promise<AssessmentScheme[]> {
    const db = getDb();
    if (schoolId) {
      return db.schemes.filter((s) => !s.schoolId || s.schoolId === schoolId);
    }
    return [...db.schemes];
  }

  async getScheme(id: ID): Promise<AssessmentScheme | undefined> {
    return getDb().schemes.find((s) => s.id === id);
  }

  async createScheme(data: Omit<AssessmentScheme, "id">, schoolId?: ID): Promise<ID> {
    await delay();
    const id = uid("sch");
    const activeSchoolId = schoolId || authService.getActiveSchool()?.id;
    mutate((db) => {
      db.schemes.push({
        ...data,
        id,
        schoolId: activeSchoolId,
      });
    });
    return id;
  }

  async updateScheme(id: ID, data: Partial<AssessmentScheme>): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.schemes.findIndex((s) => s.id === id);
      if (idx >= 0) {
        db.schemes[idx] = { ...db.schemes[idx], ...data };
      }
    });
  }

  async archiveScheme(id: ID): Promise<void> {
    await this.updateScheme(id, { active: false });
  }

  async saveScheme(scheme: AssessmentScheme): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.schemes.findIndex((s) => s.id === scheme.id);
      if (idx >= 0) db.schemes[idx] = scheme;
      else db.schemes.push(scheme);
    });
  }

  async getComponents(schemeId?: ID): Promise<AssessmentComponent[]> {
    const db = getDb();
    if (schemeId) {
      return db.components.filter((c) => c.schemeId === schemeId).sort((a, b) => a.order - b.order);
    }
    return [...db.components].sort((a, b) => a.order - b.order);
  }

  async getComponent(id: ID): Promise<AssessmentComponent | undefined> {
    return getDb().components.find((c) => c.id === id);
  }

  async addComponent(data: Omit<AssessmentComponent, "id">): Promise<ID> {
    await delay();
    const id = uid("cmp");
    mutate((db) => {
      db.components.push({
        ...data,
        id,
        shortName: data.shortName || deriveShortName(data.name),
      });
    });
    return id;
  }

  async updateComponent(id: ID, data: Partial<AssessmentComponent>): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.components.findIndex((c) => c.id === id);
      if (idx >= 0) {
        db.components[idx] = {
          ...db.components[idx],
          ...data,
          shortName:
            data.shortName ||
            (data.name ? deriveShortName(data.name) : db.components[idx].shortName),
        };
      }
    });
  }

  async deleteComponent(id: ID): Promise<void> {
    await delay();
    mutate((db) => {
      db.components = db.components.filter((c) => c.id !== id);
      db.scores.forEach((s) => delete s.values[id]);
    });
  }

  async reorder(id: ID, direction: "up" | "down"): Promise<void> {
    await delay(80);
    mutate((db) => {
      const target = db.components.find((c) => c.id === id);
      if (!target) return;
      const siblings = db.components
        .filter((c) => c.schemeId === target.schemeId)
        .sort((a, b) => a.order - b.order);
      const index = siblings.findIndex((c) => c.id === id);
      const swapWith = direction === "up" ? siblings[index - 1] : siblings[index + 1];
      if (!swapWith) return;
      const tmp = target.order;
      target.order = swapWith.order;
      swapWith.order = tmp;
    });
  }
}

export class SupabaseAssessmentRepository implements AssessmentRepository {
  private getTargetSchoolId(schoolId?: ID): string {
    const active = schoolId || authService.getActiveSchool()?.id;
    if (!active) {
      throw new Error("No active school selected for assessment operation.");
    }
    return active;
  }

  async getSchemes(schoolId?: ID): Promise<AssessmentScheme[]> {
    try {
      let query = supabase
        .from("assessment_schemes")
        .select("*")
        .order("created_at", { ascending: true });

      const targetSchoolId = schoolId || authService.getActiveSchool()?.id;
      if (targetSchoolId) {
        query = query.eq("school_id", targetSchoolId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []).map(toAssessmentScheme);
    } catch (err) {
      throw new Error(formatSupabaseError(err, "Failed to load assessment schemes"));
    }
  }

  async getScheme(id: ID): Promise<AssessmentScheme | undefined> {
    try {
      const { data, error } = await supabase
        .from("assessment_schemes")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error) throw error;
      return data ? toAssessmentScheme(data) : undefined;
    } catch (err) {
      throw new Error(formatSupabaseError(err, "Failed to load assessment scheme"));
    }
  }

  async createScheme(data: Omit<AssessmentScheme, "id">, schoolId?: ID): Promise<ID> {
    try {
      const targetSchoolId = this.getTargetSchoolId(schoolId);
      if (!data.name?.trim()) {
        throw new Error("Assessment scheme name is required.");
      }

      const { data: inserted, error } = await supabase
        .from("assessment_schemes")
        .insert({
          school_id: targetSchoolId,
          name: data.name.trim(),
          academic_session_id: data.academicSessionId || null,
          term_id: data.termId || null,
          total_marks: data.totalMarks ?? 100,
          status: data.active === false ? "ARCHIVED" : "ACTIVE",
        })
        .select("id")
        .single();

      if (error) throw error;
      return inserted.id;
    } catch (err) {
      throw new Error(formatSupabaseError(err, "Failed to create assessment scheme"));
    }
  }

  async updateScheme(id: ID, data: Partial<AssessmentScheme>): Promise<void> {
    try {
      const payload: Partial<Database["public"]["Tables"]["assessment_schemes"]["Update"]> = {
        updated_at: new Date().toISOString(),
      };
      if (data.name !== undefined) payload.name = data.name.trim();
      if (data.totalMarks !== undefined) payload.total_marks = data.totalMarks;
      if (data.active !== undefined) payload.status = data.active ? "ACTIVE" : "ARCHIVED";
      if (data.academicSessionId !== undefined)
        payload.academic_session_id = data.academicSessionId || null;
      if (data.termId !== undefined) payload.term_id = data.termId || null;

      const { error } = await supabase.from("assessment_schemes").update(payload).eq("id", id);

      if (error) throw error;
    } catch (err) {
      throw new Error(formatSupabaseError(err, "Failed to update assessment scheme"));
    }
  }

  async archiveScheme(id: ID): Promise<void> {
    await this.updateScheme(id, { active: false });
  }

  async saveScheme(scheme: AssessmentScheme): Promise<void> {
    if (scheme.id) {
      const existing = await this.getScheme(scheme.id);
      if (existing) {
        await this.updateScheme(scheme.id, scheme);
        return;
      }
    }
    await this.createScheme(scheme, scheme.schoolId);
  }

  async getComponents(schemeId?: ID): Promise<AssessmentComponent[]> {
    try {
      let query = supabase
        .from("assessment_components")
        .select("*")
        .order("sequence_no", { ascending: true });

      if (schemeId) {
        query = query.eq("assessment_scheme_id", schemeId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []).map(toAssessmentComponent);
    } catch (err) {
      throw new Error(formatSupabaseError(err, "Failed to load assessment components"));
    }
  }

  async getComponent(id: ID): Promise<AssessmentComponent | undefined> {
    try {
      const { data, error } = await supabase
        .from("assessment_components")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error) throw error;
      return data ? toAssessmentComponent(data) : undefined;
    } catch (err) {
      throw new Error(formatSupabaseError(err, "Failed to load assessment component"));
    }
  }

  async addComponent(data: Omit<AssessmentComponent, "id">): Promise<ID> {
    try {
      if (!data.name?.trim()) {
        throw new Error("Assessment component name is required.");
      }
      if (data.maxScore === undefined || Number(data.maxScore) <= 0) {
        throw new Error("Maximum score must be greater than zero.");
      }
      if (!data.schemeId) {
        throw new Error("Assessment scheme ID is required.");
      }

      const { data: inserted, error } = await supabase
        .from("assessment_components")
        .insert({
          assessment_scheme_id: data.schemeId,
          name: data.name.trim(),
          max_score: Number(data.maxScore),
          sequence_no: data.order ?? 1,
          is_exam: !!data.isExam,
          weight: 1.0,
        })
        .select("id")
        .single();

      if (error) throw error;
      return inserted.id;
    } catch (err) {
      throw new Error(formatSupabaseError(err, "Failed to add assessment component"));
    }
  }

  async updateComponent(id: ID, data: Partial<AssessmentComponent>): Promise<void> {
    try {
      if (data.name !== undefined && !data.name.trim()) {
        throw new Error("Assessment component name cannot be empty.");
      }
      if (data.maxScore !== undefined && Number(data.maxScore) <= 0) {
        throw new Error("Maximum score must be greater than zero.");
      }

      const payload: Partial<Database["public"]["Tables"]["assessment_components"]["Update"]> = {
        updated_at: new Date().toISOString(),
      };
      if (data.name !== undefined) payload.name = data.name.trim();
      if (data.maxScore !== undefined) payload.max_score = Number(data.maxScore);
      if (data.order !== undefined) payload.sequence_no = data.order;
      if (data.isExam !== undefined) payload.is_exam = !!data.isExam;

      const { error } = await supabase.from("assessment_components").update(payload).eq("id", id);

      if (error) throw error;
    } catch (err) {
      throw new Error(formatSupabaseError(err, "Failed to update assessment component"));
    }
  }

  async deleteComponent(id: ID): Promise<void> {
    try {
      const { error } = await supabase.from("assessment_components").delete().eq("id", id);

      if (error) throw error;
    } catch (err) {
      throw new Error(formatSupabaseError(err, "Failed to delete assessment component"));
    }
  }

  async reorder(id: ID, direction: "up" | "down"): Promise<void> {
    try {
      const target = await this.getComponent(id);
      if (!target) return;

      const siblings = await this.getComponents(target.schemeId);
      const index = siblings.findIndex((c) => c.id === id);
      const swapWith = direction === "up" ? siblings[index - 1] : siblings[index + 1];
      if (!swapWith) return;

      const targetOrder = target.order;
      const swapOrder = swapWith.order;

      // Update swap partner first to a temporary or final sequence
      await this.updateComponent(target.id, { order: swapOrder });
      await this.updateComponent(swapWith.id, { order: targetOrder });
    } catch (err) {
      throw new Error(formatSupabaseError(err, "Failed to reorder assessment components"));
    }
  }
}
