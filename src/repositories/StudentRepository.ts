import { delay, getDb, mutate, uid } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import type { ID, Student } from "@/types";
import type { StudentRepository } from "./types";

export class MockStudentRepository implements StudentRepository {
  async getStudents(): Promise<Student[]> {
    return [...getDb().students];
  }

  async getStudent(id: ID): Promise<Student | undefined> {
    return getDb().students.find((s) => s.id === id);
  }

  async createStudent(
    data: Omit<Student, "id" | "admissionNo"> & { admissionNo?: string },
  ): Promise<ID> {
    await delay();
    const id = uid("stu");
    const admissionNo = data.admissionNo || `GISS/2026/${1000 + getDb().students.length + 1}`;
    mutate((db) => {
      db.students.push({
        ...data,
        id,
        admissionNo,
      });
    });
    return id;
  }

  async updateStudent(id: ID, data: Partial<Student>): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.students.findIndex((s) => s.id === id);
      if (idx >= 0) db.students[idx] = { ...db.students[idx], ...data };
    });
  }

  async archiveStudent(id: ID): Promise<void> {
    await delay();
    mutate((db) => {
      const s = db.students.find((x) => x.id === id);
      if (s) s.status = "withdrawn";
    });
  }
}

export class SupabaseStudentRepository implements StudentRepository {
  async getStudents(): Promise<Student[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("students").select("*");
    if (error) throw error;
    return (data as Student[]) ?? [];
  }

  async getStudent(id: ID): Promise<Student | undefined> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("students")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return undefined;
    return data as Student;
  }

  async createStudent(
    data: Omit<Student, "id" | "admissionNo"> & { admissionNo?: string },
  ): Promise<ID> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: created, error } = await (supabase.from as any)("students")
      .insert(data)
      .select("id")
      .single();
    if (error) throw error;
    return created.id;
  }

  async updateStudent(id: ID, data: Partial<Student>): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("students").update(data).eq("id", id);
    if (error) throw error;
  }

  async archiveStudent(id: ID): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("students")
      .update({ status: "withdrawn" })
      .eq("id", id);
    if (error) throw error;
  }
}
