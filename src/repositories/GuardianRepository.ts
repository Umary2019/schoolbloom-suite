import { delay, getDb, mutate, uid } from "@/lib/db";
import { formatSupabaseError } from "@/lib/errorUtils";
import { supabase } from "@/lib/supabase/client";
import { authService } from "@/services/authService";
import type { Database } from "@/types/database.types";
import type { Guardian, ID } from "@/types";
import type { GuardianRepository } from "./types";

export class MockGuardianRepository implements GuardianRepository {
  async getGuardians(): Promise<Guardian[]> {
    return [...getDb().guardians];
  }

  async getGuardian(id: ID): Promise<Guardian | undefined> {
    return getDb().guardians.find((g) => g.id === id);
  }

  async createGuardian(data: Omit<Guardian, "id">): Promise<ID> {
    await delay();
    const id = uid("grd");
    mutate((db) => {
      db.guardians.push({ ...data, id });
    });
    return id;
  }

  async updateGuardian(id: ID, data: Partial<Guardian>): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.guardians.findIndex((g) => g.id === id);
      if (idx >= 0) db.guardians[idx] = { ...db.guardians[idx], ...data };
    });
  }

  async linkGuardian(studentId: ID, guardianId: ID, isPrimary = true): Promise<void> {
    await delay();
    mutate((db) => {
      const student = db.students.find((s) => s.id === studentId);
      if (student && isPrimary) {
        student.guardianId = guardianId;
      }
    });
  }
}

export class SupabaseGuardianRepository implements GuardianRepository {
  private getSchoolId(): string {
    const school = authService.getActiveSchool();
    if (!school?.id) {
      throw new Error("No active school session found.");
    }
    return school.id;
  }

  async getGuardians(): Promise<Guardian[]> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("guardians")
      .select("*")
      .eq("school_id", schoolId)
      .order("full_name");

    if (error) throw new Error(formatSupabaseError(error));

    return (data || []).map((row) => ({
      id: row.id,
      name: row.full_name,
      phone: row.phone,
      email: row.email || "",
      relationship: (row.relationship as Guardian["relationship"]) || "Guardian",
      occupation: row.occupation || undefined,
      notificationPreference: "Both",
      address: row.address || undefined,
    }));
  }

  async getGuardian(id: ID): Promise<Guardian | undefined> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("guardians")
      .select("*")
      .eq("id", id)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (error) throw new Error(formatSupabaseError(error));
    if (!data) return undefined;

    return {
      id: data.id,
      name: data.full_name,
      phone: data.phone,
      email: data.email || "",
      relationship: (data.relationship as Guardian["relationship"]) || "Guardian",
      occupation: data.occupation || undefined,
      notificationPreference: "Both",
      address: data.address || undefined,
    };
  }

  async createGuardian(data: Omit<Guardian, "id">): Promise<ID> {
    const schoolId = this.getSchoolId();
    const { data: created, error } = await supabase
      .from("guardians")
      .insert({
        school_id: schoolId,
        full_name: data.name,
        phone: data.phone,
        email: data.email || null,
        relationship: data.relationship,
        occupation: data.occupation || null,
        address: data.address || null,
      })
      .select("id")
      .single();

    if (error) throw new Error(formatSupabaseError(error));
    return created.id;
  }

  async updateGuardian(id: ID, data: Partial<Guardian>): Promise<void> {
    const schoolId = this.getSchoolId();
    const updatePayload: Database["public"]["Tables"]["guardians"]["Update"] = {};

    if (data.name !== undefined) updatePayload.full_name = data.name;
    if (data.phone !== undefined) updatePayload.phone = data.phone;
    if (data.email !== undefined) updatePayload.email = data.email || null;
    if (data.relationship !== undefined) updatePayload.relationship = data.relationship;
    if (data.occupation !== undefined) updatePayload.occupation = data.occupation || null;
    if (data.address !== undefined) updatePayload.address = data.address || null;

    if (Object.keys(updatePayload).length > 0) {
      const { error } = await supabase
        .from("guardians")
        .update(updatePayload)
        .eq("id", id)
        .eq("school_id", schoolId);

      if (error) throw new Error(formatSupabaseError(error));
    }
  }

  async linkGuardian(studentId: ID, guardianId: ID, isPrimary = true): Promise<void> {
    // If setting as primary, clear any other primary link for this student
    if (isPrimary) {
      await supabase
        .from("student_guardians")
        .update({ is_primary: false })
        .eq("student_id", studentId);
    }

    // Upsert link
    const { data: existing } = await supabase
      .from("student_guardians")
      .select("id")
      .eq("student_id", studentId)
      .eq("guardian_id", guardianId)
      .maybeSingle();

    if (existing) {
      const { error } = await supabase
        .from("student_guardians")
        .update({
          is_primary: isPrimary,
          receives_notifications: true,
        })
        .eq("id", existing.id);
      if (error) throw new Error(formatSupabaseError(error));
    } else {
      const { error } = await supabase.from("student_guardians").insert({
        student_id: studentId,
        guardian_id: guardianId,
        is_primary: isPrimary,
        receives_notifications: true,
      });
      if (error) throw new Error(formatSupabaseError(error));
    }
  }
}
