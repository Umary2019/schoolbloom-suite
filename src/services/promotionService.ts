import { getDb, mutate } from "@/lib/db";
import { promotionRepository, studentRepository, classRepository } from "@/repositories";
import type {
  BatchPromotionRequest,
  BatchPromotionResult,
  PromotionCandidate,
  PromotionFilter,
  PromotionStats,
  SinglePromotionRequest,
} from "@/repositories/types";
import { auditService } from "@/services/auditService";
import { notificationService } from "@/services/notificationService";
import type { ID, PromotionAction, PromotionRecord } from "@/types";

export const promotionService = {
  getPromotions(filter?: PromotionFilter): PromotionRecord[] {
    let list = getDb().promotions;
    if (!filter) return list;

    if (filter.studentId) {
      list = list.filter((p) => p.studentId === filter.studentId);
    }
    if (filter.fromSessionId) {
      list = list.filter((p) => p.fromSessionId === filter.fromSessionId);
    }
    if (filter.toSessionId) {
      list = list.filter((p) => p.toSessionId === filter.toSessionId);
    }
    if (filter.fromSectionId) {
      list = list.filter((p) => p.fromSectionId === filter.fromSectionId);
    }
    if (filter.toSectionId) {
      list = list.filter((p) => p.toSectionId === filter.toSectionId);
    }
    if (filter.status) {
      list = list.filter((p) => p.status === filter.status);
    }

    return list;
  },

  async syncFromSupabase(filter?: PromotionFilter): Promise<PromotionRecord[]> {
    const promotions = await promotionRepository.getPromotions(filter);
    mutate((db) => {
      db.promotions = promotions;
    });
    return promotions;
  },

  async fetchPromotions(filter?: PromotionFilter): Promise<PromotionRecord[]> {
    return this.syncFromSupabase(filter);
  },

  async getPromotion(id: ID): Promise<PromotionRecord | undefined> {
    const promo = await promotionRepository.getPromotion(id);
    if (promo) {
      mutate((db) => {
        const idx = db.promotions.findIndex((p) => p.id === id);
        if (idx >= 0) db.promotions[idx] = promo;
        else db.promotions.unshift(promo);
      });
    }
    return promo;
  },

  async getCandidates(params: {
    fromSectionId: ID;
    fromSessionId: ID;
    termId?: ID;
    passMark?: number;
  }): Promise<PromotionCandidate[]> {
    return promotionRepository.getCandidates(params);
  },

  async promoteStudent(
    studentId: ID,
    fromSectionId: ID,
    toSectionId: ID | undefined,
    fromSessionId: ID,
    toSessionId: ID,
    averageScore: number,
    approvedBy: ID,
    remarks?: string,
    action: PromotionAction = "promoted",
    fromEnrollmentId?: ID,
  ): Promise<PromotionRecord> {
    // If fromEnrollmentId not provided, search in database / store
    let enrollmentId = fromEnrollmentId;
    if (!enrollmentId) {
      const candidates = await this.getCandidates({
        fromSectionId,
        fromSessionId,
      });
      const candidate = candidates.find((c) => c.studentId === studentId);
      enrollmentId = candidate?.enrollmentId;
    }

    if (!enrollmentId) {
      throw new Error(
        `Active enrollment for student ${studentId} not found in session ${fromSessionId}`,
      );
    }

    const req: SinglePromotionRequest = {
      studentId,
      fromEnrollmentId: enrollmentId,
      fromSessionId,
      toSessionId,
      action,
      toSectionId,
      averageScore,
      reason: remarks,
    };

    const record = await promotionRepository.promoteStudent(req);

    // Refresh reactive stores
    await Promise.all([
      this.syncFromSupabase(),
      studentRepository
        .getStudents()
        .then((students) => {
          mutate((db) => {
            db.students = students;
          });
        })
        .catch(() => null),
    ]);

    auditService.log(
      action.toUpperCase(),
      "PromotionRecord",
      `Student ${studentId} progression decision recorded as ${action}${toSectionId ? ` into section ${toSectionId}` : ""}`,
    );

    try {
      await notificationService.push({
        title: `Student ${action.charAt(0).toUpperCase() + action.slice(1)}`,
        body: `Academic progression completed for student ${studentId}: ${action}.`,
        audience: ["administrator", "principal"],
        category: "system",
      });
    } catch {
      // Non-blocking notification
    }

    return record;
  },

  async repeatStudent(
    studentId: ID,
    sectionId: ID,
    fromSessionId: ID,
    toSessionId: ID,
    averageScore: number,
    approvedBy: ID,
    remarks?: string,
    fromEnrollmentId?: ID,
  ): Promise<PromotionRecord> {
    return this.promoteStudent(
      studentId,
      sectionId,
      sectionId,
      fromSessionId,
      toSessionId,
      averageScore,
      approvedBy,
      remarks,
      "repeated",
      fromEnrollmentId,
    );
  },

  async graduateStudent(
    studentId: ID,
    fromSectionId: ID,
    fromSessionId: ID,
    toSessionId: ID,
    averageScore: number,
    approvedBy: ID,
    remarks?: string,
    fromEnrollmentId?: ID,
  ): Promise<PromotionRecord> {
    return this.promoteStudent(
      studentId,
      fromSectionId,
      undefined,
      fromSessionId,
      toSessionId,
      averageScore,
      approvedBy,
      remarks ?? "Graduated upon successful completion of secondary school curriculum.",
      "graduated",
      fromEnrollmentId,
    );
  },

  async bulkPromote(
    records: {
      studentId: ID;
      fromEnrollmentId?: ID;
      fromSectionId: ID;
      toSectionId?: ID;
      fromSessionId: ID;
      toSessionId: ID;
      averageScore: number;
      action?: PromotionAction;
      reason?: string;
    }[],
    approvedBy: ID,
  ): Promise<BatchPromotionResult> {
    if (records.length === 0) {
      return { total: 0, successful: 0, failed: 0, promotions: [] };
    }

    const first = records[0];
    const fromSessionId = first.fromSessionId;
    const toSessionId = first.toSessionId;
    const fromSectionId = first.fromSectionId;

    // Resolve enrollment IDs if missing
    let candidates: PromotionCandidate[] = [];
    const missingEnrollment = records.some((r) => !r.fromEnrollmentId);
    if (missingEnrollment) {
      candidates = await this.getCandidates({ fromSectionId, fromSessionId });
    }

    const batchRequest: BatchPromotionRequest = {
      fromSessionId,
      toSessionId,
      fromSectionId,
      defaultTargetSectionId: first.toSectionId,
      promotions: records.map((r) => {
        const enrId =
          r.fromEnrollmentId ||
          candidates.find((c) => c.studentId === r.studentId)?.enrollmentId ||
          `enr-${r.studentId}-${fromSessionId}`;

        return {
          studentId: r.studentId,
          fromEnrollmentId: enrId,
          action: r.action || "promoted",
          toSectionId: r.toSectionId,
          averageScore: r.averageScore,
          reason: r.reason || "Bulk promotion processed.",
        };
      }),
    };

    const result = await promotionRepository.promoteBatch(batchRequest);

    // Refresh stores
    await Promise.all([
      this.syncFromSupabase(),
      studentRepository
        .getStudents()
        .then((students) => {
          mutate((db) => {
            db.students = students;
          });
        })
        .catch(() => null),
    ]);

    auditService.log(
      "BULK_PROMOTION",
      "PromotionRecord",
      `Batch progression processed: ${result.successful} successful, ${result.failed} failed out of ${result.total}`,
    );

    try {
      await notificationService.push({
        title: "Batch Promotion Completed",
        body: `Processed academic progression for ${result.successful} students from section ${fromSectionId}.`,
        audience: ["administrator", "principal"],
        category: "system",
      });
    } catch {
      // Non-blocking notification
    }

    return result;
  },

  async getStats(filter?: { sessionId?: ID }): Promise<PromotionStats> {
    return promotionRepository.getStats(filter);
  },
};

export default promotionService;
