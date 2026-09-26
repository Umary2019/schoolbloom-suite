import { delay, getDb, mutate } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import type { ID, ReportCard } from "@/types";
import type { ReportCardRepository } from "./types";

export class MockReportCardRepository implements ReportCardRepository {
  async getReportCards(filters?: {
    schoolId?: ID;
    studentId?: ID;
    termId?: ID;
    classSectionId?: ID;
    status?: string;
  }): Promise<ReportCard[]> {
    return getDb()
      .reportCards.filter(
        (r) =>
          (!filters?.schoolId || r.classSectionId === filters.schoolId) &&
          (!filters?.studentId || r.studentId === filters.studentId) &&
          (!filters?.termId || r.termId === filters.termId) &&
          (!filters?.classSectionId || r.classSectionId === filters.classSectionId) &&
          (!filters?.status || r.status === filters.status),
      )
      .slice();
  }

  async getReportCard(idOrStudentId: ID, termId?: ID): Promise<ReportCard | undefined> {
    if (termId) {
      return getDb().reportCards.find(
        (r) => r.studentId === idOrStudentId && r.termId === termId,
      );
    }
    return getDb().reportCards.find((r) => r.id === idOrStudentId);
  }

  async getStudentReportCards(studentId: ID): Promise<ReportCard[]> {
    return getDb().reportCards.filter((r) => r.studentId === studentId);
  }

  async getTermReportCard(studentEnrollmentId: ID, termId: ID): Promise<ReportCard | undefined> {
    return getDb().reportCards.find(
      (r) => r.studentId === studentEnrollmentId && r.termId === termId,
    );
  }

  async createReportCard(card: ReportCard): Promise<ReportCard> {
    await this.saveReportCard(card);
    return card;
  }

  async updateReportCard(card: ReportCard): Promise<void> {
    await this.saveReportCard(card);
  }

  async publishReportCard(id: ID): Promise<void> {
    const card = getDb().reportCards.find((r) => r.id === id);
    if (!card) return;
    await this.saveReportCard({ ...card, status: "published" });
  }

  async archiveReportCard(id: ID): Promise<void> {
    const card = getDb().reportCards.find((r) => r.id === id);
    if (!card) return;
    await this.saveReportCard({ ...card, status: "generated" });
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

function normalizeReportCardRow(row: Record<string, unknown>): ReportCard {
  const studentEnrollment =
    typeof row["student_enrollments"] === "object" && row["student_enrollments"]
      ? (row["student_enrollments"] as Record<string, unknown>)
      : null;

  const studentId = (studentEnrollment?.["student_id"] as string | undefined) ?? "";
  const classSectionId =
    (studentEnrollment?.["class_section_id"] as string | undefined) ?? "";
  const status = String(row["status"] ?? "GENERATED");

  return {
    id: String(row["id"] ?? ""),
    studentId,
    termId: String(row["term_id"] ?? ""),
    classSectionId,
    generatedAt: String(
      row["generated_at"] ?? row["created_at"] ?? new Date().toISOString(),
    ),
    status: status === "PUBLISHED" ? "published" : "generated",
  };
}

export class SupabaseReportCardRepository implements ReportCardRepository {
  async getReportCards(filters?: {
    schoolId?: ID;
    studentId?: ID;
    termId?: ID;
    classSectionId?: ID;
    status?: string;
  }): Promise<ReportCard[]> {
    let query = supabase
      .from("report_cards")
      .select("*, student_enrollments!inner(id, student_id, class_section_id)");

    if (filters?.schoolId) query = query.eq("school_id", filters.schoolId);
    if (filters?.termId) query = query.eq("term_id", filters.termId);
    if (filters?.status) query = query.eq("status", filters.status.toUpperCase());

    const { data, error } = await query;
    if (error) throw error;

    const rows = (data ?? []) as Record<string, unknown>[];
    let cards = rows.map(normalizeReportCardRow);

    if (filters?.studentId) {
      cards = cards.filter((card) => card.studentId === filters.studentId);
    }
    if (filters?.classSectionId) {
      cards = cards.filter((card) => card.classSectionId === filters.classSectionId);
    }

    return cards;
  }

  async getReportCard(idOrStudentId: ID, termId?: ID): Promise<ReportCard | undefined> {
    if (termId) {
      return this.getTermReportCard(idOrStudentId, termId);
    }

    const { data, error } = await supabase
      .from("report_cards")
      .select("*, student_enrollments!inner(id, student_id, class_section_id)")
      .eq("id", idOrStudentId)
      .maybeSingle();

    if (error && error.code !== "PGRST116") throw error;
    if (!data) return undefined;

    return normalizeReportCardRow(data as Record<string, unknown>);
  }

  async getStudentReportCards(studentId: ID): Promise<ReportCard[]> {
    const { data, error } = await supabase
      .from("report_cards")
      .select("*, student_enrollments!inner(id, student_id, class_section_id)")
      .eq("student_enrollments.student_id", studentId)
      .order("generated_at", { ascending: false });

    if (error) throw error;
    return ((data ?? []) as Record<string, unknown>[]).map(normalizeReportCardRow);
  }

  async getTermReportCard(studentEnrollmentId: ID, termId: ID): Promise<ReportCard | undefined> {
    const { data, error } = await supabase
      .from("report_cards")
      .select("*, student_enrollments!inner(id, student_id, class_section_id)")
      .eq("student_enrollment_id", studentEnrollmentId)
      .eq("term_id", termId)
      .maybeSingle();

    if (error && error.code !== "PGRST116") throw error;
    if (!data) return undefined;

    return normalizeReportCardRow(data as Record<string, unknown>);
  }

  async createReportCard(card: ReportCard): Promise<ReportCard> {
    await this.saveReportCard(card);
    return card;
  }

  async updateReportCard(card: ReportCard): Promise<void> {
    await this.saveReportCard(card);
  }

  async publishReportCard(id: ID): Promise<void> {
    const { error } = await supabase
      .from("report_cards")
      .update({
        status: "PUBLISHED",
        published_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) throw error;
  }

  async archiveReportCard(id: ID): Promise<void> {
    const { error } = await supabase
      .from("report_cards")
      .update({
        status: "ARCHIVED",
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) throw error;
  }

  async saveReportCard(card: ReportCard): Promise<void> {
    const { data: enrollment, error: enrollmentError } = await supabase
      .from("student_enrollments")
      .select("id, school_id")
      .eq("student_id", card.studentId)
      .eq("class_section_id", card.classSectionId)
      .maybeSingle();

    if (enrollmentError) throw enrollmentError;
    if (!enrollment) throw new Error("Student enrollment not found for report card generation.");

    const { data: authData } = await supabase.auth.getUser();
    const { error } = await supabase.from("report_cards").upsert(
      {
        id: card.id,
        school_id: enrollment.school_id,
        student_enrollment_id: enrollment.id,
        term_id: card.termId,
        status: card.status === "published" ? "PUBLISHED" : "GENERATED",
        generated_by: authData.user?.id ?? null,
        generated_at: card.generatedAt ?? new Date().toISOString(),
        published_at: card.status === "published" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "student_enrollment_id, term_id" },
    );

    if (error) throw error;
  }
}
