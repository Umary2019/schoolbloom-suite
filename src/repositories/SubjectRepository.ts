import { delay, getDb, mutate, uid } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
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
  async getSubjects(): Promise<Subject[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("subjects").select("*");
    if (error) throw error;
    return (data as Subject[]) ?? [];
  }

  async getSubject(id: ID): Promise<Subject | undefined> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("subjects")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return undefined;
    return data as Subject;
  }

  async createSubject(data: Omit<Subject, "id">): Promise<ID> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: created, error } = await (supabase.from as any)("subjects")
      .insert(data)
      .select("id")
      .single();
    if (error) throw error;
    return created.id;
  }

  async updateSubject(id: ID, data: Partial<Subject>): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("subjects").update(data).eq("id", id);
    if (error) throw error;
  }

  async deleteSubject(id: ID): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("subjects").delete().eq("id", id);
    if (error) throw error;
  }
}
