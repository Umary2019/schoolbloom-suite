import { delay, getDb, mutate, uid } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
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
  async getAssignments(): Promise<TeacherAssignment[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("teacher_assignments").select("*");
    if (error) throw error;
    return (data as TeacherAssignment[]) ?? [];
  }

  async assign(data: Omit<TeacherAssignment, "id">): Promise<ID> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: created, error } = await (supabase.from as any)("teacher_assignments")
      .insert(data)
      .select("id")
      .single();
    if (error) throw error;
    return created.id;
  }

  async unassign(id: ID): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("teacher_assignments").delete().eq("id", id);
    if (error) throw error;
  }
}
