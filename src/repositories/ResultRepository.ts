import { delay, getDb, mutate } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import type { ID, TermResult } from "@/types";
import type { ResultRepository } from "./types";

export class MockResultRepository implements ResultRepository {
  async getResults(): Promise<TermResult[]> {
    return [...getDb().results];
  }

  async getResult(id: ID): Promise<TermResult | undefined> {
    return getDb().results.find((r) => r.id === id);
  }

  async saveResult(result: TermResult): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.results.findIndex((r) => r.id === result.id);
      if (idx >= 0) db.results[idx] = result;
      else db.results.push(result);
    });
  }

  async updateStatus(id: ID, status: TermResult["status"]): Promise<void> {
    await delay();
    mutate((db) => {
      const r = db.results.find((x) => x.id === id);
      if (r) r.status = status;
    });
  }
}

export class SupabaseResultRepository implements ResultRepository {
  async getResults(): Promise<TermResult[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("term_results").select("*");
    if (error) throw error;
    return (data as TermResult[]) ?? [];
  }

  async getResult(id: ID): Promise<TermResult | undefined> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("term_results")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return undefined;
    return data as TermResult;
  }

  async saveResult(result: TermResult): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("term_results").upsert(result);
    if (error) throw error;
  }

  async updateStatus(id: ID, status: TermResult["status"]): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("term_results").update({ status }).eq("id", id);
    if (error) throw error;
  }
}
