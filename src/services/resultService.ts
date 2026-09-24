import { delay, getDb, mutate, nowIso, uid } from "@/lib/db";
import { averageOf, buildSubjectResult, gradeFor, rank } from "@/lib/engine";
import type { ID, ResultStatus, TermResult } from "@/types";
import { assessmentService } from "./assessmentService";
import { attendanceService } from "./attendanceService";

export const resultService = {
  /**
   * Recomputes every result for a class section + term from the raw scores.
   * Subject positions and overall positions are derived here — never stored by hand.
   */
  async calculateResults(classSectionId: ID, termId: ID): Promise<TermResult[]> {
    await delay(500);
    const db = getDb();
    const settings = db.settings;
    const components = assessmentService.getComponents();
    const students = db.students.filter(
      (s) => s.classSectionId === classSectionId && s.status === "active",
    );
    const submissions = db.submissions.filter(
      (s) => s.classSectionId === classSectionId && s.termId === termId,
    );

    const drafts: TermResult[] = students.map((student) => {
      const subjects = submissions.map((submission) => {
        const values =
          db.scores.find((s) => s.submissionId === submission.id && s.studentId === student.id)
            ?.values ?? {};
        return buildSubjectResult(submission.subjectId, values, components, settings.gradeBands);
      });
      const counted = subjects.filter((s) => {
        const subject = db.subjects.find((x) => x.id === s.subjectId);
        return subject?.countsToOverall !== false;
      });
      const totalScore = counted.reduce((sum, s) => sum + s.total, 0);
      const incomplete = subjects.some((s) => s.incomplete);
      return {
        id: uid("res"),
        studentId: student.id,
        classSectionId,
        termId,
        subjects,
        totalScore,
        average: averageOf(totalScore, counted.length),
        subjectCount: subjects.length,
        passed: subjects.filter((s) => !s.incomplete && s.total >= settings.passMark).length,
        failed: subjects.filter((s) => !s.incomplete && s.total < settings.passMark).length,
        position: null,
        attendancePercentage: attendanceService.getStudentAttendance(student.id).percentage,
        incomplete,
        status: "calculated" as ResultStatus,
        calculatedAt: nowIso(),
      };
    });

    // Subject positions across the class
    for (const submission of submissions) {
      const entries = drafts
        .map((d) => ({ d, s: d.subjects.find((x) => x.subjectId === submission.subjectId) }))
        .filter((e) => e.s && !e.s.incomplete);
      const positions = rank(
        entries.map((e) => e.s!.total),
        settings.rankingMethod,
      );
      entries.forEach((e, i) => {
        e.s!.position = positions[i] ?? null;
      });
    }

    // Overall positions — incomplete results are excluded unless the school allows them.
    const rankable = drafts.filter((d) => settings.includeIncompleteInRanking || !d.incomplete);
    const overall = rank(
      rankable.map((d) => d.totalScore),
      settings.rankingMethod,
    );
    rankable.forEach((d, i) => {
      d.position = overall[i] ?? null;
    });

    for (const d of drafts) {
      const band = gradeFor(d.average, settings.gradeBands);
      d.formMasterComment = d.incomplete
        ? "Result is incomplete. Outstanding scores must be submitted."
        : `${band.remark} performance this term. Keep it up.`;
      d.principalComment = d.incomplete
        ? "Awaiting complete records."
        : d.average >= 50
          ? "A commendable result. Promoted to the next term."
          : "More effort is required next term.";
      d.teacherComment = d.incomplete ? "Incomplete assessment." : band.remark;
    }

    mutate((database) => {
      const previous = database.results.filter(
        (r) => !(r.classSectionId === classSectionId && r.termId === termId),
      );
      const kept = database.results.filter(
        (r) => r.classSectionId === classSectionId && r.termId === termId,
      );
      const locked = new Set(kept.filter((r) => r.status === "locked").map((r) => r.studentId));
      database.results = [
        ...previous,
        ...kept.filter((r) => locked.has(r.studentId)),
        ...drafts.filter((d) => !locked.has(d.studentId)),
      ];
    });

    return drafts;
  },

  getClassResults(classSectionId: ID, termId: ID): TermResult[] {
    return getDb()
      .results.filter((r) => r.classSectionId === classSectionId && r.termId === termId)
      .sort((a, b) => (a.position ?? 999) - (b.position ?? 999));
  },

  getResults(filter?: { termId?: ID; classSectionId?: ID; status?: ResultStatus }): TermResult[] {
    return getDb().results.filter(
      (r) =>
        (!filter?.termId || r.termId === filter.termId) &&
        (!filter?.classSectionId || r.classSectionId === filter.classSectionId) &&
        (!filter?.status || r.status === filter.status),
    );
  },

  getStudentResult(studentId: ID, termId: ID): TermResult | undefined {
    return getDb().results.find((r) => r.studentId === studentId && r.termId === termId);
  },

  getStudentResults(studentId: ID): TermResult[] {
    return getDb().results.filter((r) => r.studentId === studentId);
  },

  /** Bulk status change for a whole class — approve / publish / lock / reopen. */
  async setClassStatus(classSectionId: ID, termId: ID, status: ResultStatus) {
    await delay(320);
    mutate((db) => {
      db.results.forEach((r) => {
        if (r.classSectionId === classSectionId && r.termId === termId) r.status = status;
      });
    });
  },

  async updateComments(
    resultId: ID,
    comments: Partial<
      Pick<TermResult, "teacherComment" | "formMasterComment" | "principalComment">
    >,
  ) {
    await delay();
    mutate((db) => {
      const r = db.results.find((x) => x.id === resultId);
      if (r) Object.assign(r, comments);
    });
  },
};
