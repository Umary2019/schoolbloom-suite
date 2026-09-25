import type { SupabaseClient } from "@supabase/supabase-js";
import { delay, getDb, mutate, nowIso, uid } from "@/lib/db";
import { formatSupabaseError } from "@/lib/errorUtils";
import { supabase } from "@/lib/supabase/client";
import { authService } from "@/services/authService";
import type { Database } from "@/types/database.types";
import type { ID, Score, ScoreSubmission, SubmissionStatus } from "@/types";
import type { ScoreRepository } from "./types";

export class MockScoreRepository implements ScoreRepository {
  async getSubmissions(filters?: {
    teacherId?: ID;
    classSectionId?: ID;
    termId?: ID;
    subjectId?: ID;
    status?: SubmissionStatus;
  }): Promise<ScoreSubmission[]> {
    return getDb().submissions.filter(
      (s) =>
        (!filters?.teacherId || s.teacherId === filters.teacherId) &&
        (!filters?.classSectionId || s.classSectionId === filters.classSectionId) &&
        (!filters?.termId || s.termId === filters.termId) &&
        (!filters?.subjectId || s.subjectId === filters.subjectId) &&
        (!filters?.status || s.status === filters.status),
    );
  }

  async getScores(submissionId?: ID): Promise<Score[]> {
    if (!submissionId) return [...getDb().scores];
    return getDb().scores.filter((s) => s.submissionId === submissionId);
  }

  async saveScores(
    paramsOrSubmission:
      { classSectionId: ID; subjectId: ID; termId: ID; teacherId?: ID } | ScoreSubmission,
    rowsOrScores: { studentId: ID; values: Record<ID, number | null> }[] | Score[],
    options?: { status?: SubmissionStatus; comment?: string; enteredBy?: ID },
  ): Promise<void> {
    await delay();
    mutate((db) => {
      const isOldSubmission = "id" in paramsOrSubmission && "classSectionId" in paramsOrSubmission;
      let submission: ScoreSubmission | undefined;

      if (isOldSubmission) {
        submission = paramsOrSubmission as ScoreSubmission;
        const subIdx = db.submissions.findIndex((s) => s.id === submission!.id);
        if (subIdx >= 0) db.submissions[subIdx] = submission;
        else db.submissions.push(submission);
      } else {
        const params = paramsOrSubmission as {
          classSectionId: ID;
          subjectId: ID;
          termId: ID;
          teacherId?: ID;
        };
        submission = db.submissions.find(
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
            status: options?.status || "draft",
          };
          db.submissions.push(submission);
        } else {
          if (options?.status) submission.status = options.status;
          if (options?.comment) submission.rejectionReason = options.comment;
        }
      }

      const submissionId = submission.id;
      for (const item of rowsOrScores) {
        const existing = db.scores.find(
          (s) => s.submissionId === submissionId && s.studentId === item.studentId,
        );
        if (existing) {
          existing.values = item.values;
          existing.updatedAt = nowIso();
        } else {
          db.scores.push({
            id: uid("scr"),
            submissionId,
            studentId: item.studentId,
            values: item.values,
            updatedAt: nowIso(),
          });
        }
      }
    });
  }

  async setStatus(submissionId: ID, status: SubmissionStatus, reason?: string): Promise<void> {
    await delay();
    mutate((db) => {
      const submission = db.submissions.find((s) => s.id === submissionId);
      if (!submission) return;
      submission.status = status;
      if (status === "submitted") submission.submittedAt = nowIso();
      if (status === "verified" || status === "rejected") submission.reviewedAt = nowIso();
      if (status === "rejected") submission.rejectionReason = reason;
      else delete submission.rejectionReason;
    });
  }
}

export class SupabaseScoreRepository implements ScoreRepository {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(private client: SupabaseClient<Database> = supabase as any) {}

  async getSubmissions(filters?: {
    teacherId?: ID;
    classSectionId?: ID;
    termId?: ID;
    subjectId?: ID;
    status?: SubmissionStatus;
  }): Promise<ScoreSubmission[]> {
    try {
      let query = this.client.from("teacher_assignments").select(`
          id,
          school_id,
          teacher_id,
          term_id,
          academic_session_id,
          class_subjects!inner(
            id,
            class_section_id,
            subject_id
          )
        `);

      if (filters?.teacherId) {
        query = query.eq("teacher_id", filters.teacherId);
      }
      if (filters?.termId) {
        query = query.eq("term_id", filters.termId);
      }
      if (filters?.classSectionId) {
        query = query.eq("class_subjects.class_section_id", filters.classSectionId);
      }
      if (filters?.subjectId) {
        query = query.eq("class_subjects.subject_id", filters.subjectId);
      }

      const { data: assignments, error: asgErr } = await query;
      if (asgErr) throw asgErr;
      if (!assignments || assignments.length === 0) return [];

      const assignmentIds = assignments.map((a) => a.id);
      const { data: scoreMeta, error: scoreErr } = await this.client
        .from("scores")
        .select("teacher_assignment_id, status, submitted_at, verified_at, comment")
        .in("teacher_assignment_id", assignmentIds);

      if (scoreErr) throw scoreErr;

      const submissions: ScoreSubmission[] = assignments.map((asg) => {
        const classSubject = asg.class_subjects as unknown as {
          id: string;
          class_section_id: string;
          subject_id: string;
        };

        const rows = (scoreMeta || []).filter((s) => s.teacher_assignment_id === asg.id);

        let status: SubmissionStatus = "draft";
        let submittedAt: string | undefined = undefined;
        let reviewedAt: string | undefined = undefined;
        let rejectionReason: string | undefined = undefined;

        if (rows.length > 0) {
          const statuses = rows.map((r) => r.status.toUpperCase());
          if (statuses.every((st) => st === "LOCKED")) {
            status = "locked";
          } else if (statuses.every((st) => st === "VERIFIED")) {
            status = "verified";
          } else if (statuses.some((st) => st === "REJECTED")) {
            status = "rejected";
            const rejRow = rows.find((r) => r.status.toUpperCase() === "REJECTED" && r.comment);
            rejectionReason = rejRow?.comment || undefined;
          } else if (statuses.some((st) => st === "SUBMITTED")) {
            status = "submitted";
          } else {
            status = "draft";
          }

          // Pick latest timestamps
          const submittedDates = rows
            .map((r) => r.submitted_at)
            .filter((d): d is string => Boolean(d))
            .sort()
            .reverse();
          if (submittedDates.length > 0) submittedAt = submittedDates[0];

          const verifiedDates = rows
            .map((r) => r.verified_at)
            .filter((d): d is string => Boolean(d))
            .sort()
            .reverse();
          if (verifiedDates.length > 0) reviewedAt = verifiedDates[0];
        }

        return {
          id: asg.id,
          classSectionId: classSubject.class_section_id,
          subjectId: classSubject.subject_id,
          termId: asg.term_id,
          teacherId: asg.teacher_id,
          status,
          submittedAt,
          reviewedAt,
          rejectionReason,
        };
      });

      if (filters?.status) {
        return submissions.filter((s) => s.status === filters.status);
      }
      return submissions;
    } catch (err) {
      throw new Error(formatSupabaseError(err, "Failed to load score submissions"));
    }
  }

  async getScores(submissionId?: ID): Promise<Score[]> {
    try {
      let query = this.client.from("scores").select(`
          id,
          school_id,
          student_enrollment_id,
          teacher_assignment_id,
          assessment_component_id,
          score,
          comment,
          status,
          updated_at,
          student_enrollments!inner(
            id,
            student_id
          )
        `);

      if (submissionId) {
        query = query.eq("teacher_assignment_id", submissionId);
      }

      const { data: scoreRows, error } = await query;
      if (error) throw error;
      if (!scoreRows || scoreRows.length === 0) return [];

      const map = new Map<string, Score>();
      for (const row of scoreRows) {
        const studentEnrollment = row.student_enrollments as unknown as {
          id: string;
          student_id: string;
        };
        const studentId = studentEnrollment?.student_id;
        if (!studentId) continue;

        const key = `${row.teacher_assignment_id}_${studentId}`;
        let item = map.get(key);
        if (!item) {
          item = {
            id: `scr-${key}`,
            submissionId: row.teacher_assignment_id,
            studentId,
            values: {},
            updatedAt: row.updated_at,
          };
          map.set(key, item);
        }
        item.values[row.assessment_component_id] = row.score !== null ? Number(row.score) : null;
        if (row.updated_at > item.updatedAt) {
          item.updatedAt = row.updated_at;
        }
      }

      return Array.from(map.values());
    } catch (err) {
      throw new Error(formatSupabaseError(err, "Failed to load scores"));
    }
  }

  async saveScores(
    paramsOrSubmission:
      { classSectionId: ID; subjectId: ID; termId: ID; teacherId?: ID } | ScoreSubmission,
    rowsOrScores: { studentId: ID; values: Record<ID, number | null> }[] | Score[],
    options?: { status?: SubmissionStatus; comment?: string; enteredBy?: ID },
  ): Promise<void> {
    try {
      const classSectionId = paramsOrSubmission.classSectionId;
      const subjectId = paramsOrSubmission.subjectId;
      const termId = paramsOrSubmission.termId;
      const teacherId = paramsOrSubmission.teacherId;
      const targetStatus =
        options?.status || ("status" in paramsOrSubmission ? paramsOrSubmission.status : "draft");
      const targetComment =
        options?.comment ||
        ("rejectionReason" in paramsOrSubmission ? paramsOrSubmission.rejectionReason : undefined);

      // 1. Resolve teacher_assignment_id
      let assignmentId: string | undefined;
      let schoolId: string | undefined;

      if ("id" in paramsOrSubmission && paramsOrSubmission.id.length > 20) {
        const { data: directAsg } = await this.client
          .from("teacher_assignments")
          .select("id, school_id")
          .eq("id", paramsOrSubmission.id)
          .maybeSingle();
        if (directAsg) {
          assignmentId = directAsg.id;
          schoolId = directAsg.school_id;
        }
      }

      if (!assignmentId) {
        let asgQuery = this.client
          .from("teacher_assignments")
          .select(
            `
            id,
            school_id,
            teacher_id,
            term_id,
            class_subjects!inner(
              id,
              class_section_id,
              subject_id
            )
          `,
          )
          .eq("class_subjects.class_section_id", classSectionId)
          .eq("class_subjects.subject_id", subjectId);

        if (termId) asgQuery = asgQuery.eq("term_id", termId);
        if (teacherId) asgQuery = asgQuery.eq("teacher_id", teacherId);

        const { data: asgs, error: asgErr } = await asgQuery;
        if (asgErr) throw asgErr;
        const matchingAsg = asgs?.[0];
        if (!matchingAsg) {
          throw new Error("No teacher assignment found for this class section and subject.");
        }
        assignmentId = matchingAsg.id;
        schoolId = matchingAsg.school_id;
      }

      // 2. Fetch student_enrollments for the section
      const { data: enrollments, error: enrErr } = await this.client
        .from("student_enrollments")
        .select("id, student_id")
        .eq("class_section_id", classSectionId);

      if (enrErr) throw enrErr;
      const enrollmentMap = new Map<string, string>();
      enrollments?.forEach((e) => enrollmentMap.set(e.student_id, e.id));

      // 3. Fetch assessment components to validate scores
      const { data: components, error: compErr } = await this.client
        .from("assessment_components")
        .select("id, name, max_score");
      if (compErr) throw compErr;
      const compMap = new Map<string, number>();
      components?.forEach((c) => compMap.set(c.id, Number(c.max_score)));

      // 4. Validate all score values
      for (const row of rowsOrScores) {
        for (const [compId, rawVal] of Object.entries(row.values)) {
          if (rawVal === null || rawVal === undefined) continue;
          const num = Number(rawVal);
          if (Number.isNaN(num)) {
            throw new Error("Score must be a number.");
          }
          if (num < 0) {
            throw new Error("Score cannot be negative.");
          }
          const max = compMap.get(compId);
          if (max !== undefined && num > max) {
            throw new Error(`Score cannot exceed maximum score of ${max}.`);
          }
        }
      }

      // 5. Determine entered_by profile id
      const { data: authData } = await this.client.auth.getUser();
      const enteredBy = options?.enteredBy || authData?.user?.id || null;

      // 6. Build bulk score payloads
      const now = new Date().toISOString();
      const dbStatus = (targetStatus || "draft").toUpperCase();
      const records: Database["public"]["Tables"]["scores"]["Insert"][] = [];

      for (const row of rowsOrScores) {
        const enrollmentId = enrollmentMap.get(row.studentId);
        if (!enrollmentId) continue;

        for (const [compId, rawVal] of Object.entries(row.values)) {
          const scoreVal =
            rawVal === null || rawVal === undefined || Number.isNaN(Number(rawVal))
              ? null
              : Number(rawVal);

          records.push({
            school_id: schoolId!,
            student_enrollment_id: enrollmentId,
            teacher_assignment_id: assignmentId!,
            assessment_component_id: compId,
            score: scoreVal,
            status: dbStatus,
            entered_by: enteredBy,
            submitted_at: dbStatus === "SUBMITTED" ? now : null,
            comment: targetComment || null,
            updated_at: now,
          });
        }
      }

      if (records.length === 0) return;

      const { error: upsertErr } = await this.client.from("scores").upsert(records, {
        onConflict: "student_enrollment_id,teacher_assignment_id,assessment_component_id",
      });

      if (upsertErr) throw upsertErr;
    } catch (err) {
      throw new Error(formatSupabaseError(err, "Failed to save scores"));
    }
  }

  async setStatus(submissionId: ID, status: SubmissionStatus, reason?: string): Promise<void> {
    try {
      const now = new Date().toISOString();
      const dbStatus = status.toUpperCase();

      const payload: Database["public"]["Tables"]["scores"]["Update"] = {
        status: dbStatus,
        updated_at: now,
      };

      if (dbStatus === "SUBMITTED") {
        payload.submitted_at = now;
      } else if (dbStatus === "VERIFIED") {
        payload.verified_at = now;
      } else if (dbStatus === "LOCKED") {
        payload.locked_at = now;
      } else if (dbStatus === "REJECTED") {
        payload.comment = reason || "Scores rejected by examination officer";
      }

      const { error } = await this.client
        .from("scores")
        .update(payload)
        .eq("teacher_assignment_id", submissionId);

      if (error) throw error;
    } catch (err) {
      throw new Error(formatSupabaseError(err, `Failed to update score status to ${status}`));
    }
  }
}
