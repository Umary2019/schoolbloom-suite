import { delay, getDb, mutate, uid } from "@/lib/db";
import { formatSupabaseError } from "@/lib/errorUtils";
import { supabase } from "@/lib/supabase/client";
import { authService } from "@/services/authService";
import type { Database } from "@/types/database.types";
import type { ClassLevel, ClassSection, ID, SchoolClass } from "@/types";
import type { ClassRepository } from "./types";

export class MockClassRepository implements ClassRepository {
  async getClasses(): Promise<SchoolClass[]> {
    return [...getDb().classes];
  }

  async getSections(): Promise<ClassSection[]> {
    return [...getDb().sections];
  }

  async getClass(id: ID): Promise<SchoolClass | undefined> {
    return getDb().classes.find((c) => c.id === id);
  }

  async getSection(id: ID): Promise<ClassSection | undefined> {
    return getDb().sections.find((s) => s.id === id);
  }

  async createClass(data: Omit<SchoolClass, "id">): Promise<ID> {
    await delay();
    const id = uid("cls");
    mutate((db) => {
      db.classes.push({ ...data, id });
    });
    return id;
  }

  async createSection(data: Omit<ClassSection, "id">): Promise<ID> {
    await delay();
    const id = uid("sec");
    mutate((db) => {
      db.sections.push({ ...data, id });
    });
    return id;
  }

  async updateSection(id: ID, data: Partial<ClassSection>): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.sections.findIndex((s) => s.id === id);
      if (idx >= 0) db.sections[idx] = { ...db.sections[idx], ...data };
    });
  }
}

export class SupabaseClassRepository implements ClassRepository {
  private getSchoolId(): string {
    const school = authService.getActiveSchool();
    if (!school?.id) {
      throw new Error("No active school context found.");
    }
    return school.id;
  }

  async getClasses(): Promise<SchoolClass[]> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("classes")
      .select("*")
      .eq("school_id", schoolId)
      .order("level_order");

    if (error) throw new Error(formatSupabaseError(error));

    return (data || []).map((row) => ({
      id: row.id,
      name: row.name,
      level: (row.name.startsWith("SSS") ? "SSS" : "JSS") as ClassLevel,
      order: row.level_order,
    }));
  }

  async getSections(): Promise<ClassSection[]> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("class_sections")
      .select("*")
      .eq("school_id", schoolId)
      .order("name");

    if (error) throw new Error(formatSupabaseError(error));

    return (data || []).map((row) => ({
      id: row.id,
      classId: row.class_id,
      name: row.name,
      arm: row.arm,
      formMasterId: row.form_master_id || undefined,
      capacity: row.capacity,
    }));
  }

  async getClass(id: ID): Promise<SchoolClass | undefined> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("classes")
      .select("*")
      .eq("id", id)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (error) throw new Error(formatSupabaseError(error));
    if (!data) return undefined;

    return {
      id: data.id,
      name: data.name,
      level: (data.name.startsWith("SSS") ? "SSS" : "JSS") as ClassLevel,
      order: data.level_order,
    };
  }

  async getSection(id: ID): Promise<ClassSection | undefined> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("class_sections")
      .select("*")
      .eq("id", id)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (error) throw new Error(formatSupabaseError(error));
    if (!data) return undefined;

    return {
      id: data.id,
      classId: data.class_id,
      name: data.name,
      arm: data.arm,
      formMasterId: data.form_master_id || undefined,
      capacity: data.capacity,
    };
  }

  async createClass(data: Omit<SchoolClass, "id">): Promise<ID> {
    const schoolId = this.getSchoolId();
    const { data: created, error } = await supabase
      .from("classes")
      .insert({
        school_id: schoolId,
        name: data.name,
        level_order: data.order,
      })
      .select("id")
      .single();

    if (error) throw new Error(formatSupabaseError(error));
    return created.id;
  }

  async createSection(data: Omit<ClassSection, "id">): Promise<ID> {
    const schoolId = this.getSchoolId();
    const { data: created, error } = await supabase
      .from("class_sections")
      .insert({
        school_id: schoolId,
        class_id: data.classId,
        name: data.name,
        arm: data.arm,
        capacity: data.capacity,
        form_master_id: data.formMasterId || null,
      })
      .select("id")
      .single();

    if (error) throw new Error(formatSupabaseError(error));
    return created.id;
  }

  async updateSection(id: ID, data: Partial<ClassSection>): Promise<void> {
    const schoolId = this.getSchoolId();
    const updatePayload: Database["public"]["Tables"]["class_sections"]["Update"] = {};

    if (data.classId !== undefined) updatePayload.class_id = data.classId;
    if (data.name !== undefined) updatePayload.name = data.name;
    if (data.arm !== undefined) updatePayload.arm = data.arm;
    if (data.capacity !== undefined) updatePayload.capacity = data.capacity;
    if (data.formMasterId !== undefined) {
      updatePayload.form_master_id = data.formMasterId || null;
    }

    if (Object.keys(updatePayload).length > 0) {
      const { error } = await supabase
        .from("class_sections")
        .update(updatePayload)
        .eq("id", id)
        .eq("school_id", schoolId);

      if (error) throw new Error(formatSupabaseError(error));
    }
  }
}
