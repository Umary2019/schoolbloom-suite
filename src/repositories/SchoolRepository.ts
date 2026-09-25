import { delay, getDb, mutate } from "@/lib/db";
import { formatSupabaseError } from "@/lib/errorUtils";
import { supabase } from "@/lib/supabase/client";
import { authService } from "@/services/authService";
import type { Database } from "@/types/database.types";
import type { School, Settings } from "@/types";
import type { SchoolRepository } from "./types";

export class MockSchoolRepository implements SchoolRepository {
  async getSchool(): Promise<School> {
    return { ...getDb().school };
  }

  async updateSchool(data: Partial<School>): Promise<void> {
    await delay();
    mutate((db) => {
      db.school = { ...db.school, ...data };
    });
  }

  async getSettings(): Promise<Settings> {
    return { ...getDb().settings };
  }

  async updateSettings(data: Partial<Settings>): Promise<void> {
    await delay();
    mutate((db) => {
      db.settings = { ...db.settings, ...data };
    });
  }
}

export class SupabaseSchoolRepository implements SchoolRepository {
  private getSchoolId(): string {
    const school = authService.getActiveSchool();
    if (!school?.id) {
      throw new Error("No active school context found.");
    }
    return school.id;
  }

  async getSchool(): Promise<School> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase.from("schools").select("*").eq("id", schoolId).single();

    if (error) throw new Error(formatSupabaseError(error));

    return {
      id: data.id,
      name: data.name,
      code: data.code,
      address: data.address || "",
      phone: data.phone || "",
      email: data.email || "",
      motto: data.timezone ? `Timezone: ${data.timezone}` : "Knowledge, Discipline and Excellence",
      logoText: data.code || "GISS",
    };
  }

  async updateSchool(data: Partial<School>): Promise<void> {
    const schoolId = this.getSchoolId();
    const updatePayload: Database["public"]["Tables"]["schools"]["Update"] = {};

    if (data.name !== undefined) updatePayload.name = data.name;
    if (data.code !== undefined) updatePayload.code = data.code;
    if (data.address !== undefined) updatePayload.address = data.address || null;
    if (data.phone !== undefined) updatePayload.phone = data.phone || null;
    if (data.email !== undefined) updatePayload.email = data.email || null;

    if (Object.keys(updatePayload).length > 0) {
      const { error } = await supabase.from("schools").update(updatePayload).eq("id", schoolId);
      if (error) throw new Error(formatSupabaseError(error));
    }
  }

  async getSettings(): Promise<Settings> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("school_settings")
      .select("*")
      .eq("school_id", schoolId)
      .maybeSingle();

    if (error) throw new Error(formatSupabaseError(error));

    const defaultSettings = getDb().settings;
    if (!data) return defaultSettings;

    return {
      ...defaultSettings,
      currentSessionId: data.current_session_id || defaultSettings.currentSessionId,
      currentTermId: data.current_term_id || defaultSettings.currentTermId,
      moduleFlags: {
        ...defaultSettings.moduleFlags,
        ...((data.enabled_modules as Record<string, boolean>) || {}),
      },
    };
  }

  async updateSettings(data: Partial<Settings>): Promise<void> {
    const schoolId = this.getSchoolId();
    const updatePayload: Database["public"]["Tables"]["school_settings"]["Update"] = {};

    if (data.currentSessionId !== undefined) {
      updatePayload.current_session_id = data.currentSessionId;
    }
    if (data.currentTermId !== undefined) {
      updatePayload.current_term_id = data.currentTermId;
    }
    if (data.moduleFlags !== undefined) {
      updatePayload.enabled_modules = data.moduleFlags as unknown as Record<string, boolean>;
    }

    if (Object.keys(updatePayload).length > 0) {
      const { error } = await supabase
        .from("school_settings")
        .update(updatePayload)
        .eq("school_id", schoolId);

      if (error) throw new Error(formatSupabaseError(error));
    }
  }
}
