import { delay, getDb, mutate, uid } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import type { ID, User } from "@/types";
import type { UserRepository } from "./types";

export class MockUserRepository implements UserRepository {
  async getUsers(): Promise<User[]> {
    return [...getDb().users];
  }

  async getUser(id: ID): Promise<User | undefined> {
    return getDb().users.find((u) => u.id === id);
  }

  async createUser(data: Omit<User, "id">): Promise<ID> {
    await delay();
    const id = uid("usr");
    mutate((db) => {
      db.users.push({ ...data, id });
    });
    return id;
  }

  async updateUser(id: ID, data: Partial<User>): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.users.findIndex((u) => u.id === id);
      if (idx >= 0) db.users[idx] = { ...db.users[idx], ...data };
    });
  }
}

function mapRole(dbRole: string | null | undefined): User["role"] {
  if (!dbRole) return "administrator";
  const normalized = dbRole.toUpperCase().replace(/\s+/g, "_");
  switch (normalized) {
    case "SUPER_ADMIN":
    case "SCHOOL_ADMIN":
    case "ADMINISTRATOR":
    case "ADMIN":
      return "administrator";
    case "PRINCIPAL":
      return "principal";
    case "EXAM_OFFICER":
    case "EXAMINATION_OFFICER":
      return "exam_officer";
    case "TEACHER":
      return "teacher";
    case "FORM_MASTER":
      return "form_master";
    case "ACCOUNTANT":
    case "BURSAR":
      return "accountant";
    case "LIBRARIAN":
      return "librarian";
    case "PARENT":
    case "GUARDIAN":
      return "parent";
    case "STUDENT":
      return "student";
    default:
      return "administrator";
  }
}

export class SupabaseUserRepository implements UserRepository {
  async getUsers(): Promise<User[]> {
    const { authService } = await import("@/services/authService");
    const school = authService.getActiveSchool();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let query = (supabase.from as any)("school_memberships").select(
      "id, role, status, user_id, profiles(id, full_name, phone, avatar_url)",
    );

    if (school?.id) {
      query = query.eq("school_id", school.id);
    }

    const { data, error } = await query;
    if (error) {
      console.warn("SupabaseUserRepository.getUsers warning:", error.message);
      return [];
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (data || []).map((row: any) => {
      const profile = row.profiles || {};
      return {
        id: profile.id || row.user_id,
        name: profile.full_name || "User",
        email: "",
        role: mapRole(row.role),
        phone: profile.phone || undefined,
        status: (row.status?.toLowerCase() === "active" ? "active" : "suspended") as
          "active" | "suspended",
      };
    });
  }

  async getUser(id: ID): Promise<User | undefined> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("school_memberships")
      .select("id, role, status, user_id, profiles(id, full_name, phone, avatar_url)")
      .eq("user_id", id)
      .maybeSingle();

    if (error || !data) return undefined;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const row = data as any;
    const profile = row.profiles || {};
    return {
      id: profile.id || row.user_id,
      name: profile.full_name || "User",
      email: "",
      role: mapRole(row.role),
      phone: profile.phone || undefined,
      status: (row.status?.toLowerCase() === "active" ? "active" : "suspended") as
        "active" | "suspended",
    };
  }

  async createUser(_data: Omit<User, "id">): Promise<ID> {
    return uid("usr");
  }

  async updateUser(id: ID, data: Partial<User>): Promise<void> {
    const updates: { full_name?: string; phone?: string | null } = {};
    if (data.name !== undefined) updates.full_name = data.name;
    if (data.phone !== undefined) updates.phone = data.phone;
    if (Object.keys(updates).length > 0) {
      await supabase.from("profiles").update(updates).eq("id", id);
    }
  }
}
