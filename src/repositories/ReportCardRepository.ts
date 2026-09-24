import { delay, getDb, mutate } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import type { ID, ReportCard } from "@/types";
import type { ReportCardRepository } from "./types";

export class MockReportCardRepository implements ReportCardRepository {
  async getReportCards(): Promise<ReportCard[]> {
    return [...getDb().reportCards];
  }

  async getReportCard(studentId: ID, termId: ID): Promise<ReportCard | undefined> {
    return getDb().reportCards.find((r) => r.studentId === studentId && r.termId === termId);
  }

  async saveReportCard(card: ReportCard): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.reportCards.findIndex((r) => r.id === card.id);
      if (idx >= 0) db.reportCards[idx] = card;
      else db.reportCards.push(card);
    });
  }
}

export class SupabaseReportCardRepository implements ReportCardRepository {
  async getReportCards(): Promise<ReportCard[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("report_cards").select("*");
    if (error) throw error;
    return (data as ReportCard[]) ?? [];
  }

  async getReportCard(studentId: ID, termId: ID): Promise<ReportCard | undefined> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("report_cards")
      .select("*")
      .eq("student_id", studentId)
      .eq("term_id", termId)
      .single();
    if (error) return undefined;
    return data as ReportCard;
  }

  async saveReportCard(card: ReportCard): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("report_cards").upsert(card);
    if (error) throw error;
  }
}
