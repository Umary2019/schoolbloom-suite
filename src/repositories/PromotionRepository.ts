import type { SupabaseClient } from "@supabase/supabase-js";
import { getDb, mutate, nowIso, uid } from "@/lib/db";
import { formatSupabaseError } from "@/lib/errorUtils";
import { supabase } from "@/lib/supabase/client";
import { authService } from "@/services/authService";
import type { ID, PromotionAction, PromotionRecord } from "@/types";
import type { Database } from "@/types/database.types";
import type {
  BatchPromotionRequest,
  BatchPromotionResult,
  PromotionCandidate,
  PromotionFilter,
  PromotionRepository,
  PromotionStats,
  SinglePromotionRequest,
} from "./types";

export function normalizePromotionAction(rawAction: string): PromotionAction {
  const upper = (rawAction || "").toUpperCase().trim();
  switch (upper) {
    case "PROMOTED":
      return "promoted";
    case "REPEATED":
    case "REPEATING":
      return "repeated";
    case "GRADUATED":
      return "graduated";
    case "WITHDRAWN":
      return "withdrawn";
    case "TRANSFERRED":
      return "transferred";
    case "NOT_PROMOTED":
    case "HELD":
      return "not_promoted";
    default:
      return "promoted";
  }
}

export function toDbAction(action: PromotionAction): string {
  switch (action) {
    case "promoted":
      return "PROMOTED";
    case "repeated":
      return "REPEATED";
    case "graduated":
      return "GRADUATED";
    case "withdrawn":
      return "WITHDRAWN";
    case "transferred":
      return "TRANSFERRED";
    case "not_promoted":
      return "NOT_PROMOTED";
    default:
      return "PROMOTED";
  }
}

export function normalizePromotionRow(row: Record<string, unknown>): PromotionRecord {
  const status = normalizePromotionAction(String(row["action"] ?? "PROMOTED"));
  const avg =
    row["average_score"] !== undefined && row["average_score"] !== null
      ? Number(row["average_score"])
      : 0;

  return {
    id: String(row["id"] ?? ""),
    schoolId: row["school_id"] ? String(row["school_id"]) : undefined,
    studentId: String(row["student_id"] ?? ""),
    fromEnrollmentId: row["from_enrollment_id"] ? String(row["from_enrollment_id"]) : undefined,
    toEnrollmentId: row["to_enrollment_id"] ? String(row["to_enrollment_id"]) : undefined,
    fromSectionId: String(row["from_section_id"] ?? ""),
    toSectionId: row["to_section_id"] ? String(row["to_section_id"]) : undefined,
    fromSessionId: String(row["from_session_id"] ?? ""),
    toSessionId: String(row["to_session_id"] ?? ""),
    status,
    averageScore: isNaN(avg) ? 0 : avg,
    decisionDate: String(
      row["decision_date"] ?? row["created_at"] ?? new Date().toISOString().slice(0, 10),
    ),
    approvedBy: String(row["approved_by"] ?? ""),
    remarks: row["reason"] ? String(row["reason"]) : undefined,
    createdAt: row["created_at"] ? String(row["created_at"]) : undefined,
  };
}

export class MockPromotionRepository implements PromotionRepository {
  async getPromotions(filter?: PromotionFilter): Promise<PromotionRecord[]> {
    let list = [...getDb().promotions];

    if (filter?.studentId) {
      list = list.filter((p) => p.studentId === filter.studentId);
    }
    if (filter?.fromSessionId) {
      list = list.filter((p) => p.fromSessionId === filter.fromSessionId);
    }
    if (filter?.toSessionId) {
      list = list.filter((p) => p.toSessionId === filter.toSessionId);
    }
    if (filter?.fromSectionId) {
      list = list.filter((p) => p.fromSectionId === filter.fromSectionId);
    }
    if (filter?.toSectionId) {
      list = list.filter((p) => p.toSectionId === filter.toSectionId);
    }
    if (filter?.status) {
      list = list.filter((p) => p.status === filter.status);
    }

    return list;
  }

  async getPromotion(id: ID): Promise<PromotionRecord | undefined> {
    return getDb().promotions.find((p) => p.id === id);
  }

  async getCandidates(params: {
    fromSectionId: ID;
    fromSessionId: ID;
    termId?: ID;
    passMark?: number;
  }): Promise<PromotionCandidate[]> {
    const db = getDb();
    const sec = db.sections.find((s) => s.id === params.fromSectionId);
    const cls = db.classes.find((c) => c.id === sec?.classId);
    const passMark = params.passMark ?? db.settings.passMark ?? 50;

    const students = db.students.filter(
      (s) => s.classSectionId === params.fromSectionId && s.status === "active",
    );

    return students.map((s) => {
      const termRes = db.results.find(
        (r) =>
          r.studentId === s.id &&
          r.classSectionId === params.fromSectionId &&
          (!params.termId || r.termId === params.termId),
      );

      const isOfficial =
        termRes?.status === "approved" ||
        termRes?.status === "published" ||
        termRes?.status === "locked";

      const average = termRes?.average ?? 0;
      let recommended: PromotionAction = average >= passMark ? "promoted" : "repeated";
      if (cls?.name?.includes("SS 3") && average >= passMark) {
        recommended = "graduated";
      }

      const existingPromo = db.promotions.find(
        (p) => p.studentId === s.id && p.fromSessionId === params.fromSessionId,
      );

      const existingTargetSec = existingPromo?.toSectionId
        ? db.sections.find((x) => x.id === existingPromo.toSectionId)?.name
        : undefined;

      return {
        studentId: s.id,
        enrollmentId: `enr-${s.id}-${params.fromSessionId}`,
        admissionNo: s.admissionNo,
        studentName: `${s.firstName} ${s.lastName}`,
        gender: s.gender,
        currentClassId: cls?.id ?? "",
        currentClassName: cls?.name ?? "",
        currentSectionId: sec?.id ?? "",
        currentSectionName: sec?.name ?? "",
        currentSessionId: params.fromSessionId,
        termResult: termRes
          ? {
              termId: termRes.termId,
              termName: "Term Result",
              totalScore: termRes.totalScore,
              averageScore: termRes.average,
              overallPosition: termRes.position,
              subjectsTaken: termRes.subjects.length,
              subjectsPassed: termRes.subjects.filter((sub) => (sub.total ?? 0) >= passMark).length,
              subjectsFailed: termRes.subjects.filter((sub) => (sub.total ?? 0) < passMark).length,
              status: termRes.status,
              isOfficial,
            }
          : undefined,
        recommendedDecision: recommended,
        existingDecision: existingPromo?.status,
        existingTargetSectionName: existingTargetSec,
      };
    });
  }

  async promoteStudent(request: SinglePromotionRequest): Promise<PromotionRecord> {
    const db = getDb();
    const student = db.students.find((s) => s.id === request.studentId);

    const promo: PromotionRecord = {
      id: uid("prom"),
      studentId: request.studentId,
      fromEnrollmentId: request.fromEnrollmentId,
      fromSectionId: student?.classSectionId || "sec-default",
      toSectionId: request.toSectionId,
      fromSessionId: request.fromSessionId,
      toSessionId: request.toSessionId,
      status: request.action,
      averageScore: request.averageScore ?? 0,
      decisionDate: nowIso().slice(0, 10),
      approvedBy: "usr-admin",
      remarks: request.reason,
    };

    mutate((draft) => {
      draft.promotions.unshift(promo);
      const st = draft.students.find((s) => s.id === request.studentId);
      if (st) {
        if (request.action === "promoted" || request.action === "repeated") {
          if (request.toSectionId) st.classSectionId = request.toSectionId;
          st.status = "active";
        } else if (request.action === "graduated") {
          st.status = "graduated";
        } else if (request.action === "withdrawn" || request.action === "transferred") {
          st.status = "withdrawn";
        }
      }
    });

    return promo;
  }

  async promoteBatch(request: BatchPromotionRequest): Promise<BatchPromotionResult> {
    const results: PromotionRecord[] = [];
    const errors: { studentId: ID; message: string }[] = [];

    for (const item of request.promotions) {
      try {
        const promo = await this.promoteStudent({
          studentId: item.studentId,
          fromEnrollmentId: item.fromEnrollmentId,
          fromSessionId: request.fromSessionId,
          toSessionId: request.toSessionId,
          action: item.action,
          toSectionId: item.toSectionId ?? request.defaultTargetSectionId,
          averageScore: item.averageScore,
          reason: item.reason,
        });
        results.push(promo);
      } catch (err) {
        errors.push({
          studentId: item.studentId,
          message: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return {
      total: request.promotions.length,
      successful: results.length,
      failed: errors.length,
      promotions: results,
      errors: errors.length > 0 ? errors : undefined,
    };
  }

  async getStats(filter?: { sessionId?: ID }): Promise<PromotionStats> {
    let list = [...getDb().promotions];
    if (filter?.sessionId) {
      list = list.filter(
        (p) => p.toSessionId === filter.sessionId || p.fromSessionId === filter.sessionId,
      );
    }

    return {
      total: list.length,
      promoted: list.filter((p) => p.status === "promoted").length,
      repeated: list.filter((p) => p.status === "repeated").length,
      graduated: list.filter((p) => p.status === "graduated").length,
      withdrawn: list.filter((p) => p.status === "withdrawn").length,
      transferred: list.filter((p) => p.status === "transferred").length,
      notPromoted: list.filter((p) => p.status === "not_promoted").length,
    };
  }
}

export class SupabasePromotionRepository implements PromotionRepository {
  private client: SupabaseClient<Database>;
  private explicitSchoolId?: string;

  constructor(client: SupabaseClient<Database> = supabase, explicitSchoolId?: string) {
    this.client = client;
    this.explicitSchoolId = explicitSchoolId;
  }

  private getSchoolId(): string {
    if (this.explicitSchoolId) return this.explicitSchoolId;
    const school = authService.getActiveSchool();
    if (!school?.id) {
      throw new Error("No active school context found.");
    }
    return school.id;
  }

  async getPromotions(filter?: PromotionFilter): Promise<PromotionRecord[]> {
    const schoolId = this.getSchoolId();
    let query = this.client
      .from("promotions")
      .select("*, students(first_name, last_name, admission_number)")
      .eq("school_id", schoolId);

    if (filter?.studentId) {
      query = query.eq("student_id", filter.studentId);
    }
    if (filter?.fromSessionId) {
      query = query.eq("from_session_id", filter.fromSessionId);
    }
    if (filter?.toSessionId) {
      query = query.eq("to_session_id", filter.toSessionId);
    }
    if (filter?.fromSectionId) {
      query = query.eq("from_section_id", filter.fromSectionId);
    }
    if (filter?.toSectionId) {
      query = query.eq("to_section_id", filter.toSectionId);
    }
    if (filter?.status) {
      query = query.eq("action", toDbAction(filter.status));
    }

    const { data, error } = await query.order("created_at", { ascending: false });

    if (error) throw new Error(formatSupabaseError(error));

    return (data || []).map((row) => normalizePromotionRow(row as Record<string, unknown>));
  }

  async getPromotion(id: ID): Promise<PromotionRecord | undefined> {
    const schoolId = this.getSchoolId();
    const { data, error } = await this.client
      .from("promotions")
      .select("*, students(first_name, last_name, admission_number)")
      .eq("id", id)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (error && error.code !== "PGRST116") throw new Error(formatSupabaseError(error));
    if (!data) return undefined;

    return normalizePromotionRow(data as Record<string, unknown>);
  }

  async getCandidates(params: {
    fromSectionId: ID;
    fromSessionId: ID;
    termId?: ID;
    passMark?: number;
  }): Promise<PromotionCandidate[]> {
    const schoolId = this.getSchoolId();
    const passMark = params.passMark ?? 50;

    // 1. Fetch section and class info
    const { data: sectionData, error: sectionErr } = await this.client
      .from("class_sections")
      .select("id, name, class_id, classes(id, name, level_order)")
      .eq("id", params.fromSectionId)
      .eq("school_id", schoolId)
      .single();

    if (sectionErr) throw new Error(formatSupabaseError(sectionErr));

    const cls = sectionData?.classes as { id: string; name: string; level_order?: number } | null;
    const isFinalClass = cls?.name?.includes("SS 3") ?? false;

    // 2. Fetch active enrollments in this section & session
    const { data: enrollments, error: enrErr } = await this.client
      .from("student_enrollments")
      .select(
        "id, student_id, class_section_id, academic_session_id, status, students(id, admission_number, first_name, last_name, gender, status)",
      )
      .eq("school_id", schoolId)
      .eq("class_section_id", params.fromSectionId)
      .eq("academic_session_id", params.fromSessionId);

    if (enrErr) throw new Error(formatSupabaseError(enrErr));

    if (!enrollments || enrollments.length === 0) return [];

    const enrollmentIds = enrollments.map((e) => e.id);
    const studentIds = enrollments.map((e) => e.student_id);

    // 3. Fetch term results for these enrollments
    let trQuery = this.client
      .from("term_results")
      .select("*, terms(name)")
      .in("student_enrollment_id", enrollmentIds);

    if (params.termId) {
      trQuery = trQuery.eq("term_id", params.termId);
    }

    const { data: termResults, error: trErr } = await trQuery.order("created_at", {
      ascending: false,
    });

    if (trErr) throw new Error(formatSupabaseError(trErr));

    // 4. Fetch existing promotions from this session
    const { data: existingPromos, error: promoErr } = await this.client
      .from("promotions")
      .select("*, to_section:class_sections!promotions_to_section_id_fkey(name)")
      .eq("school_id", schoolId)
      .eq("from_session_id", params.fromSessionId)
      .in("student_id", studentIds);

    if (promoErr) throw new Error(formatSupabaseError(promoErr));

    // 5. Map candidates with authoritative results
    return enrollments.map((enr) => {
      const student = enr.students as {
        id: string;
        admission_number: string;
        first_name: string;
        last_name: string;
        gender: string;
        status: string;
      };

      // Match latest or selected term result
      const tr = termResults?.find((r) => r.student_enrollment_id === enr.id);
      const isOfficial =
        tr?.status === "APPROVED" || tr?.status === "PUBLISHED" || tr?.status === "LOCKED";

      const averageScore =
        tr?.average_score !== null && tr?.average_score !== undefined
          ? Number(tr.average_score)
          : undefined;

      let recommended: PromotionAction = "promoted";
      if (averageScore !== undefined) {
        if (averageScore >= passMark) {
          recommended = isFinalClass ? "graduated" : "promoted";
        } else {
          recommended = "repeated";
        }
      }

      const existingPromo = existingPromos?.find((p) => p.student_id === enr.student_id);
      const existingAction = existingPromo?.action
        ? normalizePromotionAction(existingPromo.action)
        : undefined;
      const targetSecObj = existingPromo?.to_section as { name?: string } | null;

      return {
        studentId: student.id,
        enrollmentId: enr.id,
        admissionNo: student.admission_number,
        studentName: `${student.first_name} ${student.last_name}`.trim(),
        gender: student.gender,
        currentClassId: cls?.id ?? "",
        currentClassName: cls?.name ?? "",
        currentSectionId: sectionData.id,
        currentSectionName: sectionData.name,
        currentSessionId: params.fromSessionId,
        termResult: tr
          ? {
              termId: tr.term_id,
              termName: (tr.terms as { name?: string })?.name ?? "Term Result",
              totalScore: tr.total_score !== null ? Number(tr.total_score) : undefined,
              averageScore,
              overallPosition: tr.overall_position ?? undefined,
              subjectsTaken: tr.subjects_taken ?? 0,
              subjectsPassed: tr.subjects_passed ?? 0,
              subjectsFailed: tr.subjects_failed ?? 0,
              status: tr.status,
              isOfficial,
            }
          : undefined,
        recommendedDecision: recommended,
        existingDecision: existingAction,
        existingTargetSectionName: targetSecObj?.name,
      };
    });
  }

  async promoteStudent(request: SinglePromotionRequest): Promise<PromotionRecord> {
    const dbAction = toDbAction(request.action);

    const { data, error } = await this.client.rpc("execute_student_promotion", {
      p_student_id: request.studentId,
      p_from_enrollment_id: request.fromEnrollmentId,
      p_from_session_id: request.fromSessionId,
      p_to_session_id: request.toSessionId,
      p_action: dbAction,
      p_to_section_id: request.toSectionId || undefined,
      p_average_score: request.averageScore !== undefined ? request.averageScore : undefined,
      p_reason: request.reason || undefined,
    });

    if (error) throw new Error(formatSupabaseError(error));

    const result = data as { promotion_id?: string };
    if (!result?.promotion_id) {
      throw new Error("Promotion RPC failed to return a promotion ID");
    }

    const promo = await this.getPromotion(result.promotion_id);
    if (!promo) {
      throw new Error(`Promotion record ${result.promotion_id} could not be retrieved`);
    }

    return promo;
  }

  async promoteBatch(request: BatchPromotionRequest): Promise<BatchPromotionResult> {
    const payload = request.promotions.map((p) => ({
      student_id: p.studentId,
      from_enrollment_id: p.fromEnrollmentId,
      from_session_id: request.fromSessionId,
      to_session_id: request.toSessionId,
      action: toDbAction(p.action),
      to_section_id: p.toSectionId || request.defaultTargetSectionId || null,
      average_score: p.averageScore ?? null,
      reason: p.reason || null,
    }));

    const { data, error } = await this.client.rpc("execute_batch_promotions", {
      p_promotions: payload,
    });

    if (error) throw new Error(formatSupabaseError(error));

    const rpcRes = data as unknown as {
      total: number;
      successful: number;
      failed: number;
      results: Array<{
        status?: string;
        student_id?: string;
        message?: string;
        promotion_id?: string;
      }>;
    };

    const promotions: PromotionRecord[] = [];
    const errors: { studentId: ID; message: string }[] = [];

    for (const item of rpcRes.results || []) {
      if (item.status === "error") {
        errors.push({
          studentId: String(item.student_id),
          message: String(item.message),
        });
      } else if (item.promotion_id) {
        const promo = await this.getPromotion(String(item.promotion_id));
        if (promo) promotions.push(promo);
      }
    }

    return {
      total: rpcRes.total,
      successful: rpcRes.successful,
      failed: rpcRes.failed,
      promotions,
      errors: errors.length > 0 ? errors : undefined,
    };
  }

  async getStats(filter?: { sessionId?: ID }): Promise<PromotionStats> {
    const promos = await this.getPromotions(
      filter ? { fromSessionId: filter.sessionId } : undefined,
    );
    return {
      total: promos.length,
      promoted: promos.filter((p) => p.status === "promoted").length,
      repeated: promos.filter((p) => p.status === "repeated").length,
      graduated: promos.filter((p) => p.status === "graduated").length,
      withdrawn: promos.filter((p) => p.status === "withdrawn").length,
      transferred: promos.filter((p) => p.status === "transferred").length,
      notPromoted: promos.filter((p) => p.status === "not_promoted").length,
    };
  }
}

export const mockPromotionRepository = new MockPromotionRepository();
export const supabasePromotionRepository = new SupabasePromotionRepository();
