import { delay, getDb, mutate, uid } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import type { ID, Teacher } from "@/types";
import type { TeacherRepository } from "./types";

export class MockTeacherRepository implements TeacherRepository {
  async getTeachers(): Promise<Teacher[]> {
    return [...getDb().teachers];
  }

  async getTeacher(id: ID): Promise<Teacher | undefined> {
    return getDb().teachers.find((t) => t.id === id);
  }

  async createTeacher(data: Omit<Teacher, "id">): Promise<ID> {
    await delay();
    const id = uid("tch");
    mutate((db) => {
      db.teachers.push({ ...data, id });
    });
    return id;
  }

  async updateTeacher(id: ID, data: Partial<Teacher>): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.teachers.findIndex((t) => t.id === id);
      if (idx >= 0) db.teachers[idx] = { ...db.teachers[idx], ...data };
    });
  }

  async deleteTeacher(id: ID): Promise<void> {
    await delay();
    mutate((db) => {
      db.teachers = db.teachers.filter((t) => t.id !== id);
    });
  }
}

export class SupabaseTeacherRepository implements TeacherRepository {
  async getTeachers(): Promise<Teacher[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("teachers").select("*");
    if (error) throw error;
    return (data as Teacher[]) ?? [];
  }

  async getTeacher(id: ID): Promise<Teacher | undefined> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("teachers")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return undefined;
    return data as Teacher;
  }

  async createTeacher(data: Omit<Teacher, "id">): Promise<ID> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: created, error } = await (supabase.from as any)("teachers")
      .insert(data)
      .select("id")
      .single();
    if (error) throw error;
    return created.id;
  }

  async updateTeacher(id: ID, data: Partial<Teacher>): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("teachers").update(data).eq("id", id);
    if (error) throw error;
  }

  async deleteTeacher(id: ID): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("teachers").delete().eq("id", id);
    if (error) throw error;
  }
}
