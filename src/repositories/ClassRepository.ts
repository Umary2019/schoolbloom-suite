import { delay, getDb, mutate, uid } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import type { ClassSection, ID, SchoolClass } from "@/types";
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
  async getClasses(): Promise<SchoolClass[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("classes").select("*");
    if (error) throw error;
    return (data as SchoolClass[]) ?? [];
  }

  async getSections(): Promise<ClassSection[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("class_sections").select("*");
    if (error) throw error;
    return (data as ClassSection[]) ?? [];
  }

  async getClass(id: ID): Promise<SchoolClass | undefined> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("classes")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return undefined;
    return data as SchoolClass;
  }

  async getSection(id: ID): Promise<ClassSection | undefined> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("class_sections")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return undefined;
    return data as ClassSection;
  }

  async createClass(data: Omit<SchoolClass, "id">): Promise<ID> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: created, error } = await (supabase.from as any)("classes")
      .insert(data)
      .select("id")
      .single();
    if (error) throw error;
    return created.id;
  }

  async createSection(data: Omit<ClassSection, "id">): Promise<ID> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: created, error } = await (supabase.from as any)("class_sections")
      .insert(data)
      .select("id")
      .single();
    if (error) throw error;
    return created.id;
  }

  async updateSection(id: ID, data: Partial<ClassSection>): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("class_sections").update(data).eq("id", id);
    if (error) throw error;
  }
}
