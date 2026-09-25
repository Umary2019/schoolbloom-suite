import { delay, getDb, mutate, nowIso, uid } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import { formatSupabaseError } from "@/lib/errorUtils";
import { averageOf, buildSubjectResult, gradeFor, rank } from "@/lib/engine";
import type { ID, ResultStatus, SubjectResult, TermResult } from "@/types";
import type { Tables } from "@/types/database.types";
import type { ResultRepository } from "./types";

function toDbStatus(status: ResultStatus): string {
  switch (status) {
    case "draft":
      return "DRAFT";
    case "calculated":
      return "CALCULATED";
    case "under_review":
      return "UNDER_REVIEW";
    case "approved":
      return "APPROVED";
    case "published":
      return "PUBLISHED";
    case "locked":
      return "LOCKED";
    case "reopened":
      return "REOPENED";
    case "incomplete":
      return "INCOMPLETE";
    default:
      return (status as string).toUpperCase();
  }
}

function toDomainStatus(dbStatus: string): ResultStatus {
  const s = dbStatus.toLowerCase();
  if (
    s === "draft" ||
    s === "calculated" ||
    s === "under_review" ||
    s === "approved" ||
    s === "published" ||
    s === "locked" ||
    s === "reopened" ||
    s === "incomplete"
  ) {
    return s as ResultStatus;
  }
  return "calculated";
}

export class MockResultRepository implements ResultRepository {
  async getResults(filter?: {
    termId?: ID;
    classSectionId?: ID;
    status?: ResultStatus;
    studentId?: ID;
  }): Promise<TermResult[]> {
    return getDb().results.filter(
      (r) =>
        (!filter?.termId || r.termId === filter.termId) &&
        (!filter?.classSectionId || r.classSectionId === filter.classSectionId) &&
        (!filter?.status || r.status === filter.status) &&
        (!filter?.studentId || r.studentId === filter.studentId),
    );
  }

  async getResult(id: ID): Promise<TermResult | undefined> {
    return getDb().results.find((r) => r.id === id);
  }

  async getClassResults(classSectionId: ID, termId: ID): Promise<TermResult[]> {
    return getDb()
      .results.filter((r) => r.classSectionId === classSectionId && r.termId === termId)
      .sort((a, b) => (a.position ?? 999) - (b.position ?? 999));
  }

  async getStudentResult(studentId: ID, termId: ID): Promise<TermResult | undefined> {
    return getDb().results.find((r) => r.studentId === studentId && r.termId === termId);
  }

  async getStudentResults(studentId: ID): Promise<TermResult[]> {
    return getDb().results.filter((r) => r.studentId === studentId);
  }

  async getSubjectResults(filters: {
    studentId?: ID;
    termId?: ID;
    subjectId?: ID;
    classSectionId?: ID;
  }): Promise<SubjectResult[]> {
    const list = getDb().results.filter(
      (r) =>
        (!filters.studentId || r.studentId === filters.studentId) &&
        (!filters.termId || r.termId === filters.termId) &&
        (!filters.classSectionId || r.classSectionId === filters.classSectionId),
    );
    const subjs: SubjectResult[] = [];
    for (const r of list) {
      for (const s of r.subjects) {
        if (!filters.subjectId || s.subjectId === filters.subjectId) {
          subjs.push(s);
        }
      }
    }
    return subjs;
  }

  async calculateResults(classSectionId: ID, termId: ID): Promise<TermResult[]> {
    await delay(300);
    const db = getDb();
    const settings = db.settings;
    const components = db.components;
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
        attendancePercentage: 100,
        incomplete,
        status: (incomplete ? "incomplete" : "calculated") as ResultStatus,
        calculatedAt: nowIso(),
      };
    });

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
  }

  async saveResult(result: TermResult): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.results.findIndex((r) => r.id === result.id);
      if (idx >= 0) db.results[idx] = result;
      else db.results.push(result);
    });
  }

  async updateStatus(id: ID, status: ResultStatus): Promise<void> {
    await delay();
    mutate((db) => {
      const r = db.results.find((x) => x.id === id);
      if (r) r.status = status;
    });
  }

  async setClassStatus(classSectionId: ID, termId: ID, status: ResultStatus): Promise<void> {
    await delay();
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
  }

  async saveResultComment(
    termResultId: ID,
    role: "TEACHER" | "FORM_MASTER" | "PRINCIPAL" | "EXAM_OFFICER",
    comment: string,
  ): Promise<void> {
    await delay();
    mutate((db) => {
      const r = db.results.find((x) => x.id === termResultId);
      if (r) {
        if (role === "TEACHER") r.teacherComment = comment;
        if (role === "FORM_MASTER") r.formMasterComment = comment;
        if (role === "PRINCIPAL" || role === "EXAM_OFFICER") r.principalComment = comment;
      }
    });
  }

  async getResultComments(termResultId: ID): Promise<
    {
      id: ID;
      termResultId: ID;
      authorId: ID;
      authorRole: string;
      comment: string;
      createdAt: string;
    }[]
  > {
    const r = getDb().results.find((x) => x.id === termResultId);
    if (!r) return [];
    const list = [];
    if (r.teacherComment) {
      list.push({
        id: uid("rc"),
        termResultId,
        authorId: "mock-teacher",
        authorRole: "TEACHER",
        comment: r.teacherComment,
        createdAt: nowIso(),
      });
    }
    if (r.formMasterComment) {
      list.push({
        id: uid("rc"),
        termResultId,
        authorId: "mock-fm",
        authorRole: "FORM_MASTER",
        comment: r.formMasterComment,
        createdAt: nowIso(),
      });
    }
    if (r.principalComment) {
      list.push({
        id: uid("rc"),
        termResultId,
        authorId: "mock-principal",
        authorRole: "PRINCIPAL",
        comment: r.principalComment,
        createdAt: nowIso(),
      });
    }
    return list;
  }
}

export class SupabaseResultRepository implements ResultRepository {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(private client: any = supabase) {}

  private async assembleDomainResults(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    termResults: any[],
    enrollmentMap: Map<string, { studentId: string; classSectionId: string }>,
  ): Promise<TermResult[]> {
    if (termResults.length === 0) return [];

    const termResultIds = termResults.map((tr) => tr.id);
    const enrollmentIds = Array.from(enrollmentMap.keys());
    const termId = termResults[0].term_id;

    // 1. Fetch subject_results
    const { data: subjectRows } = await this.client
      .from("subject_results")
      .select("*")
      .in("student_enrollment_id", enrollmentIds)
      .eq("term_id", termId);

    // 2. Fetch result_comments
    const { data: commentRows } = await this.client
      .from("result_comments")
      .select("*")
      .in("term_result_id", termResultIds);

    // 3. Fetch component scores
    const { data: scoreRows } = await this.client
      .from("scores")
      .select(
        "score, assessment_component_id, student_enrollment_id, teacher_assignments(id, class_subjects(subject_id))",
      )
      .in("student_enrollment_id", enrollmentIds);

    // Group scores by enrollmentId -> subjectId -> componentId: score
    const scoresByStudentSubject = new Map<string, Map<string, Record<string, number | null>>>();
    if (scoreRows) {
      for (const row of scoreRows) {
        const enrId = row.student_enrollment_id;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const subId = (row.teacher_assignments as any)?.class_subjects?.subject_id;
        if (!enrId || !subId) continue;

        if (!scoresByStudentSubject.has(enrId)) {
          scoresByStudentSubject.set(enrId, new Map());
        }
        const subMap = scoresByStudentSubject.get(enrId)!;
        if (!subMap.has(subId)) {
          subMap.set(subId, {});
        }
        const compMap = subMap.get(subId)!;
        compMap[row.assessment_component_id] = row.score !== null ? Number(row.score) : null;
      }
    }

    // Group comments by term_result_id
    const commentsByTermResult = new Map<string, Record<string, string>>();
    if (commentRows) {
      for (const c of commentRows) {
        if (!commentsByTermResult.has(c.term_result_id)) {
          commentsByTermResult.set(c.term_result_id, {});
        }
        commentsByTermResult.get(c.term_result_id)![c.author_role] = c.comment;
      }
    }

    // Group subject_results by enrollmentId
    const subjectsByEnrollment = new Map<string, SubjectResult[]>();
    if (subjectRows) {
      for (const sr of subjectRows) {
        const enrId = sr.student_enrollment_id;
        if (!subjectsByEnrollment.has(enrId)) {
          subjectsByEnrollment.set(enrId, []);
        }
        const compScores = scoresByStudentSubject.get(enrId)?.get(sr.subject_id) ?? {};
        const isInc = sr.status === "INCOMPLETE";

        subjectsByEnrollment.get(enrId)!.push({
          subjectId: sr.subject_id,
          components: compScores,
          caTotal: Number(sr.total_score ?? 0),
          examScore: 0,
          total: Number(sr.total_score ?? 0),
          grade: isInc ? "-" : (sr.grade ?? "-"),
          remark: sr.remark ?? (isInc ? "Incomplete" : "-"),
          position: sr.subject_position,
          incomplete: isInc,
        });
      }
    }

    return termResults.map((tr) => {
      const enr = enrollmentMap.get(tr.student_enrollment_id);
      const studentId = enr?.studentId ?? tr.student_enrollment_id;
      const classSectionId = enr?.classSectionId ?? "";
      const comments = commentsByTermResult.get(tr.id) ?? {};
      const subjects = subjectsByEnrollment.get(tr.student_enrollment_id) ?? [];
      const isInc = tr.status === "INCOMPLETE";

      return {
        id: tr.id,
        studentId,
        classSectionId,
        termId: tr.term_id,
        subjects,
        totalScore: Number(tr.total_score ?? 0),
        average: Number(tr.average_score ?? 0),
        subjectCount: tr.subjects_taken ?? subjects.length,
        passed: tr.subjects_passed ?? 0,
        failed: tr.subjects_failed ?? 0,
        position: tr.overall_position,
        attendancePercentage: Number(tr.attendance_percentage ?? 100),
        incomplete: isInc,
        status: toDomainStatus(tr.status),
        teacherComment: comments["TEACHER"],
        formMasterComment: comments["FORM_MASTER"],
        principalComment: comments["PRINCIPAL"] ?? comments["EXAM_OFFICER"],
        calculatedAt: tr.calculated_at ?? tr.created_at,
      };
    });
  }

  async getResults(filter?: {
    termId?: ID;
    classSectionId?: ID;
    status?: ResultStatus;
    studentId?: ID;
  }): Promise<TermResult[]> {
    // 1. Fetch relevant enrollments
    let enrQuery = this.client
      .from("student_enrollments")
      .select("id, student_id, class_section_id");

    if (filter?.classSectionId) enrQuery = enrQuery.eq("class_section_id", filter.classSectionId);
    if (filter?.studentId) enrQuery = enrQuery.eq("student_id", filter.studentId);

    const { data: enrollments, error: enrErr } = await enrQuery;
    if (enrErr) throw new Error(formatSupabaseError(enrErr));
    if (!enrollments || enrollments.length === 0) return [];

    const enrollmentMap = new Map<string, { studentId: string; classSectionId: string }>();
    for (const e of enrollments) {
      enrollmentMap.set(e.id, { studentId: e.student_id, classSectionId: e.class_section_id });
    }

    // 2. Fetch term_results
    let query = this.client
      .from("term_results")
      .select("*")
      .in("student_enrollment_id", Array.from(enrollmentMap.keys()));

    if (filter?.termId) query = query.eq("term_id", filter.termId);
    if (filter?.status) query = query.eq("status", toDbStatus(filter.status));

    const { data: termResults, error: trErr } = await query;
    if (trErr) throw new Error(formatSupabaseError(trErr));
    if (!termResults || termResults.length === 0) return [];

    return this.assembleDomainResults(termResults, enrollmentMap);
  }

  async getResult(id: ID): Promise<TermResult | undefined> {
    const { data: tr, error } = await this.client
      .from("term_results")
      .select("*, student_enrollments!inner(id, student_id, class_section_id)")
      .eq("id", id)
      .single();

    if (error || !tr) return undefined;

    const enrollmentMap = new Map<string, { studentId: string; classSectionId: string }>();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const se = (tr as any).student_enrollments;
    enrollmentMap.set(tr.student_enrollment_id, {
      studentId: se.student_id,
      classSectionId: se.class_section_id,
    });

    const assembled = await this.assembleDomainResults([tr], enrollmentMap);
    return assembled[0];
  }

  async getClassResults(classSectionId: ID, termId: ID): Promise<TermResult[]> {
    const { data: enrollments, error: enrErr } = await this.client
      .from("student_enrollments")
      .select("id, student_id, class_section_id")
      .eq("class_section_id", classSectionId);

    if (enrErr) throw new Error(formatSupabaseError(enrErr));
    if (!enrollments || enrollments.length === 0) return [];

    const enrollmentMap = new Map<string, { studentId: string; classSectionId: string }>();
    for (const e of enrollments) {
      enrollmentMap.set(e.id, { studentId: e.student_id, classSectionId: e.class_section_id });
    }

    const { data: termResults, error: trErr } = await this.client
      .from("term_results")
      .select("*")
      .eq("term_id", termId)
      .in("student_enrollment_id", Array.from(enrollmentMap.keys()))
      .order("overall_position", { ascending: true, nullsFirst: false });

    if (trErr) throw new Error(formatSupabaseError(trErr));
    if (!termResults || termResults.length === 0) return [];

    const results = await this.assembleDomainResults(termResults, enrollmentMap);
    return results.sort((a, b) => (a.position ?? 999) - (b.position ?? 999));
  }

  async getStudentResult(studentId: ID, termId: ID): Promise<TermResult | undefined> {
    const { data: enrollments } = await this.client
      .from("student_enrollments")
      .select("id, student_id, class_section_id")
      .eq("student_id", studentId);

    if (!enrollments || enrollments.length === 0) return undefined;

    const enrollmentMap = new Map<string, { studentId: string; classSectionId: string }>();
    for (const e of enrollments) {
      enrollmentMap.set(e.id, { studentId: e.student_id, classSectionId: e.class_section_id });
    }

    const { data: termResults, error } = await this.client
      .from("term_results")
      .select("*")
      .eq("term_id", termId)
      .in("student_enrollment_id", Array.from(enrollmentMap.keys()));

    if (error || !termResults || termResults.length === 0) return undefined;

    const assembled = await this.assembleDomainResults(termResults, enrollmentMap);
    return assembled[0];
  }

  async getStudentResults(studentId: ID): Promise<TermResult[]> {
    const { data: enrollments } = await this.client
      .from("student_enrollments")
      .select("id, student_id, class_section_id")
      .eq("student_id", studentId);

    if (!enrollments || enrollments.length === 0) return [];

    const enrollmentMap = new Map<string, { studentId: string; classSectionId: string }>();
    for (const e of enrollments) {
      enrollmentMap.set(e.id, { studentId: e.student_id, classSectionId: e.class_section_id });
    }

    const { data: termResults, error } = await this.client
      .from("term_results")
      .select("*")
      .in("student_enrollment_id", Array.from(enrollmentMap.keys()))
      .order("created_at", { ascending: false });

    if (error || !termResults || termResults.length === 0) return [];

    return this.assembleDomainResults(termResults, enrollmentMap);
  }

  async getSubjectResults(filters: {
    studentId?: ID;
    termId?: ID;
    subjectId?: ID;
    classSectionId?: ID;
  }): Promise<SubjectResult[]> {
    let enrQuery = this.client.from("student_enrollments").select("id");

    if (filters.studentId) enrQuery = enrQuery.eq("student_id", filters.studentId);
    if (filters.classSectionId) enrQuery = enrQuery.eq("class_section_id", filters.classSectionId);

    const { data: enrollments } = await enrQuery;
    if (!enrollments || enrollments.length === 0) return [];

    const enrIds = enrollments.map((e: { id: string }) => e.id);

    let query = this.client.from("subject_results").select("*").in("student_enrollment_id", enrIds);

    if (filters.termId) query = query.eq("term_id", filters.termId);
    if (filters.subjectId) query = query.eq("subject_id", filters.subjectId);

    const { data, error } = await query;
    if (error) throw new Error(formatSupabaseError(error));

    return (data ?? []).map((sr: Tables<"subject_results">) => ({
      subjectId: sr.subject_id,
      components: {},
      caTotal: Number(sr.total_score ?? 0),
      examScore: 0,
      total: Number(sr.total_score ?? 0),
      grade: sr.grade ?? "-",
      remark: sr.remark ?? "-",
      position: sr.subject_position,
      incomplete: sr.status === "INCOMPLETE",
    }));
  }

  async calculateResults(classSectionId: ID, termId: ID): Promise<TermResult[]> {
    const { data: rpcRes, error: rpcErr } = await this.client.rpc("calculate_class_results", {
      p_class_section_id: classSectionId,
      p_term_id: termId,
    });

    if (rpcErr) throw new Error(formatSupabaseError(rpcErr));
    return this.getClassResults(classSectionId, termId);
  }

  async saveResult(result: TermResult): Promise<void> {
    const { data: enrollments } = await this.client
      .from("student_enrollments")
      .select("id, school_id")
      .eq("student_id", result.studentId)
      .eq("class_section_id", result.classSectionId)
      .single();

    if (!enrollments) throw new Error("Student enrollment not found");

    const schoolId = enrollments.school_id;
    const enrollmentId = enrollments.id;

    const { error: trErr } = await this.client.from("term_results").upsert(
      {
        id: result.id,
        school_id: schoolId,
        student_enrollment_id: enrollmentId,
        term_id: result.termId,
        total_score: result.totalScore,
        average_score: result.average,
        overall_position: result.position,
        subjects_taken: result.subjectCount,
        subjects_passed: result.passed,
        subjects_failed: result.failed,
        attendance_percentage: result.attendancePercentage,
        status: toDbStatus(result.status),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "student_enrollment_id, term_id" },
    );

    if (trErr) throw new Error(formatSupabaseError(trErr));
  }

  async updateStatus(id: ID, status: ResultStatus): Promise<void> {
    const dbStatus = toDbStatus(status);
    const { error } = await this.client
      .from("term_results")
      .update({
        status: dbStatus,
        approved_at: dbStatus === "APPROVED" ? new Date().toISOString() : undefined,
        published_at: dbStatus === "PUBLISHED" ? new Date().toISOString() : undefined,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) throw new Error(formatSupabaseError(error));
  }

  async setClassStatus(
    classSectionId: ID,
    termId: ID,
    status: ResultStatus,
    reason?: string,
  ): Promise<void> {
    const dbStatus = toDbStatus(status);
    const { error } = await this.client.rpc("set_class_result_status", {
      p_class_section_id: classSectionId,
      p_term_id: termId,
      p_status: dbStatus,
      p_reason: reason ?? null,
    });

    if (error) throw new Error(formatSupabaseError(error));
  }

  async saveResultComment(
    termResultId: ID,
    role: "TEACHER" | "FORM_MASTER" | "PRINCIPAL" | "EXAM_OFFICER",
    comment: string,
  ): Promise<void> {
    const { data: tr, error: trErr } = await this.client
      .from("term_results")
      .select("school_id")
      .eq("id", termResultId)
      .single();

    if (trErr || !tr)
      throw new Error(formatSupabaseError(trErr ?? new Error("Term result not found")));

    const { data: authData } = await this.client.auth.getUser();
    if (!authData?.user?.id) throw new Error("Authenticated user required to save comment");

    const { error } = await this.client.from("result_comments").upsert(
      {
        school_id: tr.school_id,
        term_result_id: termResultId,
        author_id: authData.user.id,
        author_role: role,
        comment,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "term_result_id, author_role" },
    );

    if (error) throw new Error(formatSupabaseError(error));
  }

  async getResultComments(termResultId: ID): Promise<
    {
      id: ID;
      termResultId: ID;
      authorId: ID;
      authorRole: string;
      comment: string;
      createdAt: string;
    }[]
  > {
    const { data, error } = await this.client
      .from("result_comments")
      .select("*")
      .eq("term_result_id", termResultId);

    if (error) throw new Error(formatSupabaseError(error));

    return (data ?? []).map((r: Tables<"result_comments">) => ({
      id: r.id,
      termResultId: r.term_result_id,
      authorId: r.author_id,
      authorRole: r.author_role,
      comment: r.comment,
      createdAt: r.created_at,
    }));
  }
}
