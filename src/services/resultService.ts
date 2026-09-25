import { getDb, mutate } from "@/lib/db";
import { resultRepository } from "@/repositories";
import type { ID, ResultStatus, TermResult } from "@/types";

export const resultService = {
  /**
   * Calculates official term results from real Supabase score data and assessment schemes.
   * Derives subject positions, overall averages, positions, and incomplete flags.
   */
  async calculateResults(classSectionId: ID, termId: ID): Promise<TermResult[]> {
    const results = await resultRepository.calculateResults(classSectionId, termId);

    mutate((database) => {
      const remaining = database.results.filter(
        (r) => !(r.classSectionId === classSectionId && r.termId === termId),
      );
      database.results = [...remaining, ...results];
    });

    return results;
  },

  getClassResults(classSectionId: ID, termId: ID): TermResult[] {
    return getDb()
      .results.filter((r) => r.classSectionId === classSectionId && r.termId === termId)
      .sort((a, b) => (a.position ?? 999) - (b.position ?? 999));
  },

  async getClassResultsAsync(classSectionId: ID, termId: ID): Promise<TermResult[]> {
    const results = await resultRepository.getClassResults(classSectionId, termId);
    mutate((db) => {
      const remaining = db.results.filter(
        (r) => !(r.classSectionId === classSectionId && r.termId === termId),
      );
      db.results = [...remaining, ...results];
    });
    return results;
  },

  getResults(filter?: {
    termId?: ID;
    classSectionId?: ID;
    status?: ResultStatus;
    studentId?: ID;
  }): TermResult[] {
    return getDb().results.filter(
      (r) =>
        (!filter?.termId || r.termId === filter.termId) &&
        (!filter?.classSectionId || r.classSectionId === filter.classSectionId) &&
        (!filter?.status || r.status === filter.status) &&
        (!filter?.studentId || r.studentId === filter.studentId),
    );
  },

  async getResultsAsync(filter?: {
    termId?: ID;
    classSectionId?: ID;
    status?: ResultStatus;
    studentId?: ID;
  }): Promise<TermResult[]> {
    return resultRepository.getResults(filter);
  },

  getStudentResult(studentId: ID, termId: ID): TermResult | undefined {
    return getDb().results.find((r) => r.studentId === studentId && r.termId === termId);
  },

  async getStudentResultAsync(studentId: ID, termId: ID): Promise<TermResult | undefined> {
    const res = await resultRepository.getStudentResult(studentId, termId);
    if (res) {
      mutate((db) => {
        const idx = db.results.findIndex((r) => r.id === res.id);
        if (idx >= 0) db.results[idx] = res;
        else db.results.push(res);
      });
    }
    return res;
  },

  getStudentResults(studentId: ID): TermResult[] {
    return getDb().results.filter((r) => r.studentId === studentId);
  },

  async getStudentResultsAsync(studentId: ID): Promise<TermResult[]> {
    const results = await resultRepository.getStudentResults(studentId);
    mutate((db) => {
      const existingIds = new Set(results.map((r: TermResult) => r.id));
      const remaining = db.results.filter((r) => !existingIds.has(r.id));
      db.results = [...remaining, ...results];
    });
    return results;
  },

  /** Bulk status change for a whole class — approve / publish / lock / reopen. */
  async setClassStatus(
    classSectionId: ID,
    termId: ID,
    status: ResultStatus,
    reason?: string,
  ): Promise<void> {
    await resultRepository.setClassStatus(classSectionId, termId, status, reason);

    mutate((db) => {
      db.results.forEach((r) => {
        if (r.classSectionId === classSectionId && r.termId === termId) {
          if (["published", "approved"].includes(status) && r.status === "incomplete") {
            return;
          }
          r.status = status;
        }
      });
    });
  },

  async updateStatus(id: ID, status: ResultStatus, reason?: string): Promise<void> {
    await resultRepository.updateStatus(id, status, reason);
    mutate((db) => {
      const r = db.results.find((x) => x.id === id);
      if (r) r.status = status;
    });
  },

  async updateComments(
    resultId: ID,
    comments: Partial<
      Pick<TermResult, "teacherComment" | "formMasterComment" | "principalComment">
    >,
  ): Promise<void> {
    if (comments.teacherComment !== undefined) {
      await resultRepository.saveResultComment(resultId, "TEACHER", comments.teacherComment);
    }
    if (comments.formMasterComment !== undefined) {
      await resultRepository.saveResultComment(resultId, "FORM_MASTER", comments.formMasterComment);
    }
    if (comments.principalComment !== undefined) {
      await resultRepository.saveResultComment(resultId, "PRINCIPAL", comments.principalComment);
    }

    mutate((db) => {
      const r = db.results.find((x) => x.id === resultId);
      if (r) Object.assign(r, comments);
    });
  },
};
