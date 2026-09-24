import { delay, getDb, mutate } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import type { AssessmentComponent, AssessmentScheme, ID } from "@/types";
import type { AssessmentRepository } from "./types";

export class MockAssessmentRepository implements AssessmentRepository {
  async getSchemes(): Promise<AssessmentScheme[]> {
    return [...getDb().schemes];
  }

  async getComponents(schemeId?: ID): Promise<AssessmentComponent[]> {
    if (schemeId) {
      return getDb().components.filter((c) => c.schemeId === schemeId);
    }
    return [...getDb().components];
  }

  async saveScheme(scheme: AssessmentScheme): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.schemes.findIndex((s) => s.id === scheme.id);
      if (idx >= 0) db.schemes[idx] = scheme;
      else db.schemes.push(scheme);
    });
  }
}

export class SupabaseAssessmentRepository implements AssessmentRepository {
  async getSchemes(): Promise<AssessmentScheme[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("assessment_schemes").select("*");
    if (error) throw error;
    return (data as AssessmentScheme[]) ?? [];
  }

  async getComponents(schemeId?: ID): Promise<AssessmentComponent[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let query = (supabase.from as any)("assessment_components").select("*");
    if (schemeId) query = query.eq("scheme_id", schemeId);
    const { data, error } = await query;
    if (error) throw error;
    return (data as AssessmentComponent[]) ?? [];
  }

  async saveScheme(scheme: AssessmentScheme): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("assessment_schemes").upsert(scheme);
    if (error) throw error;
  }
}
