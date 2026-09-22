import { delay, getDb, mutate, nowIso, uid } from "@/lib/db";
import type { ID, ReportCard } from "@/types";
import { resultService } from "./resultService";

export const reportCardService = {
  list(filter?: { termId?: ID; classSectionId?: ID; studentId?: ID }): ReportCard[] {
    return getDb()
      .reportCards.filter(
        (r) =>
          (!filter?.termId || r.termId === filter.termId) &&
          (!filter?.classSectionId || r.classSectionId === filter.classSectionId) &&
          (!filter?.studentId || r.studentId === filter.studentId),
      )
      .sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
  },

  async generateReportCard(studentId: ID, termId: ID) {
    await delay(280);
    const result = resultService.getStudentResult(studentId, termId);
    if (!result) throw new Error("Results have not been calculated for this student yet.");
    const id = uid("rpt");
    mutate((db) => {
      const existing = db.reportCards.find(
        (r) => r.studentId === studentId && r.termId === termId,
      );
      if (existing) {
        existing.generatedAt = nowIso();
        existing.status = result.status === "published" ? "published" : "generated";
        return;
      }
      db.reportCards.push({
        id,
        studentId,
        termId,
        classSectionId: result.classSectionId,
        generatedAt: nowIso(),
        status: result.status === "published" ? "published" : "generated",
      });
    });
    return id;
  },

  async generateForClass(classSectionId: ID, termId: ID) {
    const results = resultService.getClassResults(classSectionId, termId);
    if (results.length === 0) throw new Error("Calculate the class results first.");
    for (const r of results) {
      await reportCardService.generateReportCard(r.studentId, termId);
    }
    return results.length;
  },
};
