import { delay, getDb, mutate, uid } from "@/lib/db";
import { formatSupabaseError } from "@/lib/errorUtils";
import { supabase } from "@/lib/supabase/client";
import { authService } from "@/services/authService";
import type { Database } from "@/types/database.types";
import type { Gender, ID, Teacher } from "@/types";
import type { TeacherRepository } from "./types";

export class MockTeacherRepository implements TeacherRepository {
  async getTeachers(): Promise<Teacher[]> {
    return [...getDb().teachers];
  }

  async getTeacher(id: ID): Promise<Teacher | undefined> {
    return getDb().teachers.find((t) => t.id === id);
  }

  async createTeacher(data: Omit<Teacher, "id" | "staffNo"> & { staffNo?: string }): Promise<ID> {
    await delay();
    const id = uid("tch");
    const staffNo = data.staffNo || `GISS/STF/${100 + getDb().teachers.length + 1}`;
    mutate((db) => {
      db.teachers.push({ ...data, id, staffNo });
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
  private getSchoolId(): string {
    const school = authService.getActiveSchool();
    if (!school?.id) {
      throw new Error("No active school context found.");
    }
    return school.id;
  }

  async getTeachers(): Promise<Teacher[]> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("teachers")
      .select("*, profiles:user_id(id, full_name, phone)")
      .eq("school_id", schoolId)
      .order("staff_number");

    if (error) throw new Error(formatSupabaseError(error));

    return (data || []).map((row) => {
      const profile = row.profiles as {
        id: string;
        full_name: string;
        phone: string | null;
      } | null;
      return {
        id: row.id,
        staffNo: row.staff_number,
        name: profile?.full_name || `Teacher (${row.staff_number})`,
        gender: "Male" as Gender,
        qualification: row.qualification || "",
        phone: row.phone || profile?.phone || "",
        email: "",
        status: (row.status === "ACTIVE" ? "active" : "inactive") as "active" | "inactive",
        employedOn: row.employment_date,
      };
    });
  }

  async getTeacher(id: ID): Promise<Teacher | undefined> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("teachers")
      .select("*, profiles:user_id(id, full_name, phone)")
      .eq("id", id)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (error) throw new Error(formatSupabaseError(error));
    if (!data) return undefined;

    const profile = data.profiles as { id: string; full_name: string; phone: string | null } | null;
    return {
      id: data.id,
      staffNo: data.staff_number,
      name: profile?.full_name || `Teacher (${data.staff_number})`,
      gender: "Male" as Gender,
      qualification: data.qualification || "",
      phone: data.phone || profile?.phone || "",
      email: "",
      status: (data.status === "ACTIVE" ? "active" : "inactive") as "active" | "inactive",
      employedOn: data.employment_date,
    };
  }

  async createTeacher(data: Omit<Teacher, "id">): Promise<ID> {
    const schoolId = this.getSchoolId();

    let staffNo = data.staffNo;
    if (!staffNo) {
      const { count } = await supabase
        .from("teachers")
        .select("*", { count: "exact", head: true })
        .eq("school_id", schoolId);

      const school = authService.getActiveSchool();
      staffNo = `${school?.code || "SCH"}/TCH/${100 + (count || 0) + 1}`;
    }

    const { data: created, error } = await supabase
      .from("teachers")
      .insert({
        school_id: schoolId,
        staff_number: staffNo,
        phone: data.phone || "+234 800 000 0000",
        qualification: data.qualification || null,
        employment_date: data.employedOn || new Date().toISOString().split("T")[0],
        status: data.status === "active" ? "ACTIVE" : "INACTIVE",
      })
      .select("id")
      .single();

    if (error) throw new Error(formatSupabaseError(error));
    return created.id;
  }

  async updateTeacher(id: ID, data: Partial<Teacher>): Promise<void> {
    const schoolId = this.getSchoolId();

    const updatePayload: Database["public"]["Tables"]["teachers"]["Update"] = {};
    if (data.staffNo !== undefined) updatePayload.staff_number = data.staffNo;
    if (data.phone !== undefined) updatePayload.phone = data.phone;
    if (data.qualification !== undefined) updatePayload.qualification = data.qualification;
    if (data.employedOn !== undefined) updatePayload.employment_date = data.employedOn;
    if (data.status !== undefined) {
      updatePayload.status = data.status === "active" ? "ACTIVE" : "INACTIVE";
    }

    if (Object.keys(updatePayload).length > 0) {
      const { error } = await supabase
        .from("teachers")
        .update(updatePayload)
        .eq("id", id)
        .eq("school_id", schoolId);

      if (error) throw new Error(formatSupabaseError(error));
    }

    // If teacher has a linked profile and name was changed, sync profile name
    if (data.name !== undefined) {
      const { data: tch } = await supabase
        .from("teachers")
        .select("user_id")
        .eq("id", id)
        .maybeSingle();

      if (tch?.user_id) {
        await supabase.from("profiles").update({ full_name: data.name }).eq("id", tch.user_id);
      }
    }
  }

  async deleteTeacher(id: ID): Promise<void> {
    const schoolId = this.getSchoolId();
    const { error } = await supabase
      .from("teachers")
      .update({ status: "INACTIVE" })
      .eq("id", id)
      .eq("school_id", schoolId);

    if (error) throw new Error(formatSupabaseError(error));
  }
}
