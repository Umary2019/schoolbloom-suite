import { delay, getDb, mutate, nowIso, uid } from "@/lib/db";
import { buildSubjectResult, completionPercentage } from "@/lib/engine";
import { scoreRepository } from "@/repositories";
import type { ID, Score, ScoreSubmission, SubmissionStatus } from "@/types";
import { assessmentService } from "./assessmentService";

export interface ScoreRow {
  studentId: ID;
  name: string;
  admissionNo: string;
  values: Record<ID, number | null>;
  total: number;
  grade: string;
  incomplete: boolean;
}

export interface ScoreSheet {
  submission?: ScoreSubmission | undefined;
  classSectionId: ID;
  subjectId: ID;
  termId: ID;
  rows: ScoreRow[];
  status: SubmissionStatus | "none";
}

export const scoreService = {
  getSubmissions(filter?: {
    teacherId?: ID;
    sectionId?: ID;
    termId?: ID;
    status?: SubmissionStatus;
  }): ScoreSubmission[] {
    return getDb().submissions.filter(
      (s) =>
        (!filter?.teacherId || s.teacherId === filter.teacherId) &&
        (!filter?.sectionId || s.classSectionId === filter.sectionId) &&
        (!filter?.termId || s.termId === filter.termId) &&
        (!filter?.status || s.status === filter.status),
    );
  },

  getSubmissionSummary(submission: ScoreSubmission) {
    const db = getDb();
    const students = db.students.filter(
      (s) => s.classSectionId === submission.classSectionId && s.status === "active",
    );
    const scores = db.scores.filter((s) => s.submissionId === submission.id);
    const components = assessmentService.getComponents();
    return {
      submission,
      section: db.sections.find((s) => s.id === submission.classSectionId),
      subject: db.subjects.find((s) => s.id === submission.subjectId),
      teacher: db.teachers.find((t) => t.id === submission.teacherId),
      studentCount: students.length,
      completion: completionPercentage(scores, components, students.length),
    };
  },

  getScores(params: { classSectionId: ID; subjectId: ID; termId: ID }): ScoreSheet {
    const db = getDb();
    const components = assessmentService.getComponents();
    const submission = db.submissions.find(
      (s) =>
        s.classSectionId === params.classSectionId &&
        s.subjectId === params.subjectId &&
        s.termId === params.termId,
    );
    const students = db.students
      .filter((s) => s.classSectionId === params.classSectionId && s.status === "active")
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
    const scores = submission ? db.scores.filter((s) => s.submissionId === submission.id) : [];
    return {
      submission,
      ...params,
      status: submission?.status ?? "none",
      rows: students.map((student) => {
        const values = scores.find((s) => s.studentId === student.id)?.values ?? {};
        const result = buildSubjectResult(
          params.subjectId,
          values,
          components,
          db.settings.gradeBands,
        );
        return {
          studentId: student.id,
          name: `${student.firstName} ${student.lastName}`,
          admissionNo: student.admissionNo,
          values: result.components,
          total: result.total,
          grade: result.grade,
          incomplete: result.incomplete,
        };
      }),
    };
  },

  async saveScores(
    params: { classSectionId: ID; subjectId: ID; termId: ID; teacherId: ID },
    rows: { studentId: ID; values: Record<ID, number | null> }[],
  ) {
    // 1. Persist to active repository (Supabase in real mode, Mock in demo mode)
    await scoreRepository.saveScores(params, rows, { status: "draft" });

    // 2. Update reactive store immediately
    mutate((db) => {
      let submission = db.submissions.find(
        (s) =>
          s.classSectionId === params.classSectionId &&
          s.subjectId === params.subjectId &&
          s.termId === params.termId,
      );
      if (!submission) {
        const assignment = db.assignments.find(
          (a) =>
            a.classSectionId === params.classSectionId &&
            a.subjectId === params.subjectId &&
            a.termId === params.termId,
        );
        submission = {
          id: assignment?.id || uid("sub"),
          classSectionId: params.classSectionId,
          subjectId: params.subjectId,
          termId: params.termId,
          teacherId: params.teacherId || assignment?.teacherId || uid("tch"),
          status: "draft",
        };
        db.submissions.push(submission);
      } else {
        submission.status = "draft";
        delete submission.rejectionReason;
      }
      const submissionId = submission.id;
      for (const row of rows) {
        const existing = db.scores.find(
          (s) => s.submissionId === submissionId && s.studentId === row.studentId,
        );
        if (existing) {
          existing.values = row.values;
          existing.updatedAt = nowIso();
        } else {
          const created: Score = {
            id: uid("scr"),
            submissionId,
            studentId: row.studentId,
            values: row.values,
            updatedAt: nowIso(),
          };
          db.scores.push(created);
        }
      }
    });
  },

  async setStatus(submissionId: ID, status: SubmissionStatus, reason?: string) {
    // 1. Persist to active repository
    await scoreRepository.setStatus(submissionId, status, reason);

    // 2. Update reactive store
    mutate((db) => {
      const submission = db.submissions.find((s) => s.id === submissionId);
      if (!submission) return;
      submission.status = status;
      if (status === "submitted") submission.submittedAt = nowIso();
      if (status === "verified" || status === "rejected") submission.reviewedAt = nowIso();
      if (status === "rejected") submission.rejectionReason = reason;
      else delete submission.rejectionReason;
    });
  },

  async submitScores(params: { classSectionId: ID; subjectId: ID; termId: ID }) {
    const db = getDb();
    const submission = db.submissions.find(
      (s) =>
        s.classSectionId === params.classSectionId &&
        s.subjectId === params.subjectId &&
        s.termId === params.termId,
    );
    if (!submission) throw new Error("Save the score sheet before submitting it.");
    const sheet = scoreService.getScores(params);
    if (sheet.rows.some((r) => r.incomplete)) {
      throw new Error("Every student must have a score for each component before submission.");
    }
    await scoreService.setStatus(submission.id, "submitted");
  },
};
