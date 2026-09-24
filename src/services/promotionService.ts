import { getDb, mutate, uid, nowIso } from "@/lib/db";
import { auditService } from "@/services/auditService";
import type { ID, PromotionRecord } from "@/types";

export const promotionService = {
  getPromotions(): PromotionRecord[] {
    return getDb().promotions;
  },

  promoteStudent(
    studentId: ID,
    fromSectionId: ID,
    toSectionId: ID,
    fromSessionId: ID,
    toSessionId: ID,
    averageScore: number,
    approvedBy: ID,
    remarks?: string,
  ): PromotionRecord {
    const record: PromotionRecord = {
      id: uid("prom"),
      studentId,
      fromSectionId,
      toSectionId,
      fromSessionId,
      toSessionId,
      status: "promoted",
      averageScore,
      decisionDate: nowIso().slice(0, 10),
      approvedBy,
      remarks,
    };

    mutate((db) => {
      db.promotions.unshift(record);
      const student = db.students.find((s) => s.id === studentId);
      if (student) {
        student.classSectionId = toSectionId;
      }
    });

    auditService.log(
      "Student Promoted",
      "PromotionRecord",
      `Student ${studentId} promoted to section ${toSectionId}`,
    );

    return record;
  },

  repeatStudent(
    studentId: ID,
    sectionId: ID,
    fromSessionId: ID,
    toSessionId: ID,
    averageScore: number,
    approvedBy: ID,
    remarks?: string,
  ): PromotionRecord {
    const record: PromotionRecord = {
      id: uid("prom"),
      studentId,
      fromSectionId: sectionId,
      toSectionId: sectionId,
      fromSessionId,
      toSessionId,
      status: "repeated",
      averageScore,
      decisionDate: nowIso().slice(0, 10),
      approvedBy,
      remarks,
    };

    mutate((db) => {
      db.promotions.unshift(record);
    });

    auditService.log(
      "Student Repeated",
      "PromotionRecord",
      `Student ${studentId} retained in section ${sectionId}`,
    );

    return record;
  },

  graduateStudent(
    studentId: ID,
    fromSectionId: ID,
    fromSessionId: ID,
    toSessionId: ID,
    averageScore: number,
    approvedBy: ID,
    remarks?: string,
  ): PromotionRecord {
    const record: PromotionRecord = {
      id: uid("prom"),
      studentId,
      fromSectionId,
      toSectionId: undefined,
      fromSessionId,
      toSessionId,
      status: "graduated",
      averageScore,
      decisionDate: nowIso().slice(0, 10),
      approvedBy,
      remarks: remarks ?? "Graduated upon successful completion of secondary school curriculum.",
    };

    mutate((db) => {
      db.promotions.unshift(record);
      const student = db.students.find((s) => s.id === studentId);
      if (student) {
        student.status = "graduated";
      }
    });

    auditService.log("Student Graduated", "PromotionRecord", `Student ${studentId} graduated`);

    return record;
  },

  bulkPromote(
    records: {
      studentId: ID;
      fromSectionId: ID;
      toSectionId: ID;
      fromSessionId: ID;
      toSessionId: ID;
      averageScore: number;
    }[],
    approvedBy: ID,
  ): void {
    const today = nowIso().slice(0, 10);
    mutate((db) => {
      records.forEach((r) => {
        const promo: PromotionRecord = {
          id: uid("prom"),
          studentId: r.studentId,
          fromSectionId: r.fromSectionId,
          toSectionId: r.toSectionId,
          fromSessionId: r.fromSessionId,
          toSessionId: r.toSessionId,
          status: "promoted",
          averageScore: r.averageScore,
          decisionDate: today,
          approvedBy,
          remarks: "Bulk promotion approved.",
        };
        db.promotions.unshift(promo);
        const student = db.students.find((s) => s.id === r.studentId);
        if (student) {
          student.classSectionId = r.toSectionId;
        }
      });
    });

    auditService.log(
      "Bulk Promotion",
      "PromotionRecord",
      `Bulk promoted ${records.length} students to new sections`,
    );
  },
};
