import { delay, getDb, mutate, nowIso, uid } from "@/lib/db";
import { reportCardRepository } from "@/repositories";
import type { ID, ReportCard } from "@/types";
import { resultService } from "./resultService";

export const reportCardService = {
  list(filter?: { termId?: ID; classSectionId?: ID; studentId?: ID }): ReportCard[] {
    const items = getDb()
      .reportCards.filter(
        (r) =>
          (!filter?.termId || r.termId === filter.termId) &&
          (!filter?.classSectionId || r.classSectionId === filter.classSectionId) &&
          (!filter?.studentId || r.studentId === filter.studentId),
      )
      .sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));

    if (items.length === 0) {
      void reportCardService.syncFromSupabase().catch(() => undefined);
    }

    return items;
  },

  async syncFromSupabase() {
    const cards = await reportCardRepository.getReportCards();
    mutate((db) => {
      db.reportCards = cards;
    });
    return cards;
  },

  async generateReportCard(studentId: ID, termId: ID) {
    await delay(280);
    const result = await resultService.getStudentResultAsync(studentId, termId);
    if (!result) throw new Error("Results have not been calculated for this student yet.");

    const id = uid("rpt");
    const card: ReportCard = {
      id,
      studentId,
      termId,
      classSectionId: result.classSectionId,
      generatedAt: nowIso(),
      status: result.status === "published" ? "published" : "generated",
    };

    await reportCardRepository.saveReportCard(card);
    mutate((db) => {
      const existing = db.reportCards.find((r) => r.studentId === studentId && r.termId === termId);
      if (existing) {
        Object.assign(existing, card);
        return;
      }
      db.reportCards.push(card);
    });

    await reportCardService.syncFromSupabase();
    return id;
  },

  async generateForClass(classSectionId: ID, termId: ID) {
    const results = await resultService.getClassResultsAsync(classSectionId, termId);
    if (results.length === 0) throw new Error("Calculate the class results first.");
    for (const r of results) {
      await reportCardService.generateReportCard(r.studentId, termId);
    }
    return results.length;
  },
};
