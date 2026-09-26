import type { SupabaseClient } from "@supabase/supabase-js";
import { formatSupabaseError } from "@/lib/errorUtils";
import { supabase } from "@/lib/supabase/client";
import { authService } from "@/services/authService";
import type { Database } from "@/types/database.types";
import type {
  ExamCandidateDetail,
  ExamCandidateEligibility,
  ExamCandidateAttendance,
  ExamInvigilator,
  ExamPaper,
  ExamPaperStatus,
  ExamSessionStatus,
  ExaminationSession,
  ID,
} from "@/types";
import type {
  AssignInvigilatorRequest,
  CreateExamPaperRequest,
  CreateExamSessionRequest,
  ExamConflict,
  ExamStats,
  ExaminationFilter,
  ExaminationRepository,
  RecordExamAttendanceRequest,
} from "./types";

interface RawSessionRow {
  id?: string | null;
  school_id?: string | null;
  academic_session_id?: string | null;
  academic_term_id?: string | null;
  name?: string | null;
  examination_type?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  status?: string | null;
  description?: string | null;
  created_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  academic_sessions?: { id: string; name: string } | null;
  terms?: { id: string; name: string } | null;
}

interface RawPaperRow {
  id?: string | null;
  school_id?: string | null;
  examination_session_id?: string | null;
  academic_session_id?: string | null;
  term_id?: string | null;
  class_section_id?: string | null;
  subject_id?: string | null;
  name?: string | null;
  paper_code?: string | null;
  exam_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  room_id?: string | null;
  venue_name?: string | null;
  max_marks?: number | null;
  duration_minutes?: number | null;
  status?: string | null;
  notes?: string | null;
  created_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  subjects?: { id: string; name: string; code: string } | null;
  class_sections?: {
    id: string;
    name: string;
    class_id: string;
    classes?: { id: string; name: string } | null;
  } | null;
  rooms?: { id: string; name: string } | null;
}

interface RawInvigilatorRow {
  id?: string | null;
  exam_id?: string | null;
  teacher_id?: string | null;
  role?: string | null;
  status?: string | null;
  assigned_time?: string | null;
  created_at?: string | null;
  teachers?: {
    id: string;
    staff_number: string;
    user_id?: string | null;
    profiles?: { id: string; full_name: string | null } | null;
  } | null;
}

interface RawCandidateRow {
  id?: string | null;
  exam_id?: string | null;
  student_enrollment_id?: string | null;
  student_id?: string | null;
  desk_number?: string | null;
  eligibility_status?: string | null;
  attendance_status?: string | null;
  notes?: string | null;
  assessment_component_id?: string | null;
  created_at?: string | null;
  students?: {
    id: string;
    first_name: string;
    last_name: string;
    admission_number: string;
  } | null;
  student_enrollments?: {
    id: string;
    class_section_id: string;
    class_sections?: { id: string; name: string } | null;
  } | null;
  exam_attendance?: {
    id: string;
    status: string;
    notes?: string | null;
    recorded_at?: string | null;
    recorded_by?: string | null;
  } | null;
}

function normalizeSessionRow(row: RawSessionRow): ExaminationSession {
  return {
    id: String(row.id ?? ""),
    schoolId: String(row.school_id ?? ""),
    academicSessionId: String(row.academic_session_id ?? ""),
    academicTermId: row.academic_term_id ? String(row.academic_term_id) : null,
    name: String(row.name ?? "Examination Session"),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    examinationType: (row.examination_type?.toUpperCase() as any) ?? "FINAL",
    startDate: String(row.start_date ?? ""),
    endDate: String(row.end_date ?? ""),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    status: (row.status?.toUpperCase() as any) ?? "DRAFT",
    description: row.description ?? null,
    createdBy: row.created_by ? String(row.created_by) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
    sessionName: row.academic_sessions?.name,
    termName: row.terms?.name,
  };
}

function normalizePaperRow(row: RawPaperRow): ExamPaper {
  const subject = row.subjects ?? null;
  const section = row.class_sections ?? null;
  const room = row.rooms ?? null;

  return {
    id: String(row.id ?? ""),
    schoolId: String(row.school_id ?? ""),
    examinationSessionId: row.examination_session_id ? String(row.examination_session_id) : null,
    academicSessionId: String(row.academic_session_id ?? ""),
    termId: String(row.term_id ?? ""),
    classSectionId: String(row.class_section_id ?? ""),
    subjectId: String(row.subject_id ?? ""),
    name: String(row.name ?? (subject ? `${subject.name} Examination` : "Examination")),
    paperCode: row.paper_code ?? null,
    examDate: String(row.exam_date ?? ""),
    startTime: String(row.start_time ?? "09:00").slice(0, 5),
    endTime: String(row.end_time ?? "11:00").slice(0, 5),
    roomId: row.room_id ? String(row.room_id) : null,
    venueName: row.venue_name || room?.name || "Main Examination Hall",
    maxMarks: Number(row.max_marks ?? 60),
    durationMinutes: Number(row.duration_minutes ?? 120),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    status: (row.status?.toUpperCase() as any) ?? "SCHEDULED",
    notes: row.notes ?? null,
    createdBy: row.created_by ? String(row.created_by) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
    subjectName: subject?.name,
    subjectCode: subject?.code,
    classSectionName: section?.name,
    className: section?.classes?.name,
    roomName: room?.name,
  };
}

function normalizeInvigilatorRow(row: RawInvigilatorRow): ExamInvigilator {
  const teacher = row.teachers ?? null;
  const fullName = teacher?.profiles?.full_name ?? `Teacher ${teacher?.staff_number ?? ""}`.trim();

  return {
    id: String(row.id ?? ""),
    examId: String(row.exam_id ?? ""),
    teacherId: String(row.teacher_id ?? ""),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    role: (row.role?.toUpperCase() as any) ?? "INVIGILATOR",
    assignedTime: String(row.assigned_time ?? new Date().toISOString()),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    status: (row.status?.toUpperCase() as any) ?? "ASSIGNED",
    createdAt: String(row.created_at ?? new Date().toISOString()),
    teacherName: fullName,
  };
}

function normalizeCandidateRow(row: RawCandidateRow): ExamCandidateDetail {
  const student = row.students ?? null;
  const fullName = student ? `${student.first_name} ${student.last_name}` : "Student";
  const attendanceRec = row.exam_attendance ?? null;

  return {
    id: String(row.id ?? ""),
    examId: String(row.exam_id ?? ""),
    studentEnrollmentId: String(row.student_enrollment_id ?? ""),
    studentId: String(row.student_id ?? ""),
    deskNumber: row.desk_number ?? null,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    eligibilityStatus: (row.eligibility_status?.toUpperCase() as any) ?? "ELIGIBLE",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    attendanceStatus: (row.attendance_status?.toUpperCase() as any) ?? "PENDING",
    notes: row.notes ?? null,
    assessmentComponentId: row.assessment_component_id ? String(row.assessment_component_id) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    studentName: fullName,
    admissionNumber: student?.admission_number,
    classSectionName: row.student_enrollments?.class_sections?.name,
    attendanceRecord: attendanceRec
      ? {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          status: (attendanceRec.status?.toUpperCase() as any) ?? "PENDING",
          notes: attendanceRec.notes,
          recordedAt: attendanceRec.recorded_at,
          recordedBy: attendanceRec.recorded_by,
        }
      : undefined,
  };
}

export class MockExaminationRepository implements ExaminationRepository {
  private sessions: ExaminationSession[] = [];
  private papers: ExamPaper[] = [];
  private invigilators: ExamInvigilator[] = [];
  private candidates: ExamCandidateDetail[] = [];

  async getSessions(filter?: ExaminationFilter): Promise<ExaminationSession[]> {
    return this.sessions.filter(
      (s) =>
        (!filter?.schoolId || s.schoolId === filter.schoolId) &&
        (!filter?.academicSessionId || s.academicSessionId === filter.academicSessionId) &&
        (!filter?.termId || s.academicTermId === filter.termId) &&
        (!filter?.status || s.status === filter.status),
    );
  }

  async getSession(id: ID): Promise<ExaminationSession | undefined> {
    return this.sessions.find((s) => s.id === id);
  }

  async createSession(request: CreateExamSessionRequest): Promise<ExaminationSession> {
    const session: ExaminationSession = {
      id: `mock-sess-${Date.now()}`,
      schoolId: request.schoolId || "00000000-0000-0000-0000-000000000001",
      academicSessionId: request.academicSessionId,
      academicTermId: request.academicTermId ?? null,
      name: request.name,
      examinationType: request.examinationType,
      startDate: request.startDate,
      endDate: request.endDate,
      status: "DRAFT",
      description: request.description ?? null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.sessions.push(session);
    return session;
  }

  async updateSession(
    id: ID,
    request: Partial<CreateExamSessionRequest> & { status?: ExamSessionStatus },
  ): Promise<ExaminationSession> {
    const idx = this.sessions.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error(`Examination session ${id} not found.`);
    const existing = this.sessions[idx]!;
    const updated: ExaminationSession = {
      ...existing,
      ...request,
      updatedAt: new Date().toISOString(),
    };
    this.sessions[idx] = updated;
    return updated;
  }

  async deleteSession(id: ID): Promise<void> {
    this.sessions = this.sessions.filter((s) => s.id !== id);
    this.papers = this.papers.filter((p) => p.examinationSessionId !== id);
  }

  async transitionSessionStatus(id: ID, status: ExamSessionStatus): Promise<void> {
    const session = await this.getSession(id);
    if (!session) throw new Error(`Examination session ${id} not found.`);
    session.status = status;
    session.updatedAt = new Date().toISOString();
    // Propagate
    this.papers.forEach((p) => {
      if (p.examinationSessionId === id && p.status !== "CANCELLED") {
        p.status = status as unknown as ExamPaperStatus;
      }
    });
  }

  async getPapers(filter?: ExaminationFilter): Promise<ExamPaper[]> {
    return this.papers.filter(
      (p) =>
        (!filter?.schoolId || p.schoolId === filter.schoolId) &&
        (!filter?.examinationSessionId || p.examinationSessionId === filter.examinationSessionId) &&
        (!filter?.academicSessionId || p.academicSessionId === filter.academicSessionId) &&
        (!filter?.termId || p.termId === filter.termId) &&
        (!filter?.classSectionId || p.classSectionId === filter.classSectionId) &&
        (!filter?.subjectId || p.subjectId === filter.subjectId) &&
        (!filter?.status || p.status === filter.status),
    );
  }

  async getPaper(id: ID): Promise<ExamPaper | undefined> {
    return this.papers.find((p) => p.id === id);
  }

  async createPaper(request: CreateExamPaperRequest): Promise<ExamPaper> {
    const paper: ExamPaper = {
      id: `mock-paper-${Date.now()}-${Math.random().toString(36).substring(7)}`,
      schoolId: request.schoolId || "00000000-0000-0000-0000-000000000001",
      examinationSessionId: request.examinationSessionId ?? null,
      academicSessionId: request.academicSessionId,
      termId: request.termId,
      classSectionId: request.classSectionId,
      subjectId: request.subjectId,
      name: request.name,
      paperCode: request.paperCode ?? null,
      examDate: request.examDate,
      startTime: request.startTime,
      endTime: request.endTime,
      roomId: request.roomId ?? null,
      venueName: request.venueName || "Main Examination Hall",
      maxMarks: request.maxMarks ?? 60,
      durationMinutes: request.durationMinutes ?? 120,
      status: "SCHEDULED",
      notes: request.notes ?? null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.papers.push(paper);

    if (request.invigilatorTeacherIds && request.invigilatorTeacherIds.length > 0) {
      for (const tId of request.invigilatorTeacherIds) {
        this.invigilators.push({
          id: `mock-inv-${Date.now()}-${Math.random().toString(36).substring(7)}`,
          examId: paper.id,
          teacherId: tId,
          role: "INVIGILATOR",
          assignedTime: new Date().toISOString(),
          status: "ASSIGNED",
          createdAt: new Date().toISOString(),
        });
      }
    }
    return paper;
  }

  async updatePaper(
    id: ID,
    request: Partial<CreateExamPaperRequest> & { status?: ExamPaperStatus },
  ): Promise<ExamPaper> {
    const idx = this.papers.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error(`Examination paper ${id} not found.`);
    const existing = this.papers[idx]!;
    const updated: ExamPaper = {
      ...existing,
      ...request,
      updatedAt: new Date().toISOString(),
    };
    this.papers[idx] = updated;
    return updated;
  }

  async deletePaper(id: ID): Promise<void> {
    this.papers = this.papers.filter((p) => p.id !== id);
    this.invigilators = this.invigilators.filter((i) => i.examId !== id);
    this.candidates = this.candidates.filter((c) => c.examId !== id);
  }

  async validateConflicts(
    request: {
      schoolId?: ID;
      examDate: string;
      startTime: string;
      endTime: string;
      classSectionId: ID;
      roomId?: ID | null;
      venueName?: string | null;
      teacherIds?: ID[];
    },
    excludeExamId?: ID,
  ): Promise<ExamConflict[]> {
    const conflicts: ExamConflict[] = [];
    if (request.endTime <= request.startTime) {
      conflicts.push({
        type: "time_inversion",
        message: "End time must be after start time.",
      });
    }

    const overlaps = (s1: string, e1: string, s2: string, e2: string) => s1 < e2 && s2 < e1;

    for (const p of this.papers) {
      if (p.id === excludeExamId || p.status === "CANCELLED" || p.examDate !== request.examDate) {
        continue;
      }
      if (!overlaps(request.startTime, request.endTime, p.startTime, p.endTime)) {
        continue;
      }

      if (p.classSectionId === request.classSectionId) {
        conflicts.push({
          type: "class_section",
          message: "Class section already has an examination scheduled during this time window.",
          conflictingId: p.id,
        });
      }

      if (request.roomId && p.roomId === request.roomId) {
        conflicts.push({
          type: "room",
          message: "Room is already booked for another examination during this time window.",
          conflictingId: p.id,
        });
      }

      if (
        request.venueName &&
        p.venueName &&
        request.venueName.trim().toLowerCase() === p.venueName.trim().toLowerCase()
      ) {
        conflicts.push({
          type: "venue",
          message: `Venue "${request.venueName}" is already occupied during this time window.`,
          conflictingId: p.id,
        });
      }
    }

    return conflicts;
  }

  async getInvigilators(examId: ID): Promise<ExamInvigilator[]> {
    return this.invigilators.filter((i) => i.examId === examId);
  }

  async assignInvigilator(request: AssignInvigilatorRequest): Promise<ExamInvigilator> {
    const inv: ExamInvigilator = {
      id: `mock-inv-${Date.now()}-${Math.random().toString(36).substring(7)}`,
      examId: request.examId,
      teacherId: request.teacherId,
      role: request.role ?? "INVIGILATOR",
      assignedTime: new Date().toISOString(),
      status: "ASSIGNED",
      createdAt: new Date().toISOString(),
    };
    this.invigilators.push(inv);
    return inv;
  }

  async removeInvigilator(invigilatorId: ID): Promise<void> {
    this.invigilators = this.invigilators.filter((i) => i.id !== invigilatorId);
  }

  async getCandidates(examId: ID): Promise<ExamCandidateDetail[]> {
    return this.candidates.filter((c) => c.examId === examId);
  }

  async registerCandidates(examId: ID, deskPrefix = "DESK"): Promise<number> {
    const paper = await this.getPaper(examId);
    if (!paper) throw new Error(`Examination paper ${examId} not found.`);
    // Mock candidate creation
    const candidate: ExamCandidateDetail = {
      id: `mock-cand-${Date.now()}`,
      examId,
      studentEnrollmentId: `enr-${Date.now()}`,
      studentId: `std-${Date.now()}`,
      deskNumber: `${deskPrefix}-01`,
      eligibilityStatus: "ELIGIBLE",
      attendanceStatus: "PENDING",
      createdAt: new Date().toISOString(),
      studentName: "Mock Student",
    };
    this.candidates.push(candidate);
    return 1;
  }

  async updateCandidateEligibility(
    candidateId: ID,
    eligibility: ExamCandidateEligibility,
  ): Promise<void> {
    const cand = this.candidates.find((c) => c.id === candidateId);
    if (cand) cand.eligibilityStatus = eligibility;
  }

  async recordAttendance(request: RecordExamAttendanceRequest): Promise<void> {
    const cand = this.candidates.find((c) => c.id === request.candidateId);
    if (cand) {
      cand.attendanceStatus = request.status;
      cand.notes = request.notes ?? cand.notes;
    }
  }

  async getStats(filter?: ExaminationFilter): Promise<ExamStats> {
    const sessions = await this.getSessions(filter);
    const papers = await this.getPapers(filter);
    const scheduled = papers.filter((p) => p.status === "SCHEDULED").length;
    const completed = papers.filter((p) => p.status === "COMPLETED").length;

    return {
      totalSessions: sessions.length,
      totalPapers: papers.length,
      scheduledPapers: scheduled,
      completedPapers: completed,
      totalCandidates: this.candidates.length,
      totalInvigilators: this.invigilators.length,
    };
  }
}

export class SupabaseExaminationRepository implements ExaminationRepository {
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

  async getSessions(filter?: ExaminationFilter): Promise<ExaminationSession[]> {
    try {
      const schoolId = filter?.schoolId || this.getSchoolId();
      let query = this.client
        .from("examination_sessions")
        .select(
          `
          id,
          school_id,
          academic_session_id,
          academic_term_id,
          name,
          examination_type,
          start_date,
          end_date,
          status,
          description,
          created_by,
          created_at,
          updated_at,
          academic_sessions(id, name),
          terms(id, name)
        `,
        )
        .eq("school_id", schoolId)
        .order("start_date", { ascending: false });

      if (filter?.academicSessionId) {
        query = query.eq("academic_session_id", filter.academicSessionId);
      }
      if (filter?.termId) {
        query = query.eq("academic_term_id", filter.termId);
      }
      if (filter?.status) {
        query = query.eq("status", filter.status);
      }

      const { data, error } = await query;
      if (error) throw error;
      if (!data) return [];

      return (data as unknown as RawSessionRow[]).map(normalizeSessionRow);
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async getSession(id: ID): Promise<ExaminationSession | undefined> {
    try {
      const { data, error } = await this.client
        .from("examination_sessions")
        .select(
          `
          id,
          school_id,
          academic_session_id,
          academic_term_id,
          name,
          examination_type,
          start_date,
          end_date,
          status,
          description,
          created_by,
          created_at,
          updated_at,
          academic_sessions(id, name),
          terms(id, name)
        `,
        )
        .eq("id", id)
        .maybeSingle();

      if (error) throw error;
      if (!data) return undefined;
      return normalizeSessionRow(data as unknown as RawSessionRow);
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async createSession(request: CreateExamSessionRequest): Promise<ExaminationSession> {
    try {
      const schoolId = request.schoolId || this.getSchoolId();
      const user = authService.getUser();

      const { data, error } = await this.client
        .from("examination_sessions")
        .insert({
          school_id: schoolId,
          academic_session_id: request.academicSessionId,
          academic_term_id: request.academicTermId || undefined,
          name: request.name,
          examination_type: request.examinationType,
          start_date: request.startDate,
          end_date: request.endDate,
          status: "DRAFT",
          description: request.description || undefined,
          created_by: user?.id || undefined,
        })
        .select(
          `
          id,
          school_id,
          academic_session_id,
          academic_term_id,
          name,
          examination_type,
          start_date,
          end_date,
          status,
          description,
          created_by,
          created_at,
          updated_at,
          academic_sessions(id, name),
          terms(id, name)
        `,
        )
        .single();

      if (error) throw error;
      if (!data) throw new Error("Failed to insert examination session.");
      return normalizeSessionRow(data as unknown as RawSessionRow);
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async updateSession(
    id: ID,
    request: Partial<CreateExamSessionRequest> & { status?: ExamSessionStatus },
  ): Promise<ExaminationSession> {
    try {
      const updateData: Database["public"]["Tables"]["examination_sessions"]["Update"] = {};
      if (request.name !== undefined) updateData.name = request.name;
      if (request.examinationType !== undefined)
        updateData.examination_type = request.examinationType;
      if (request.startDate !== undefined) updateData.start_date = request.startDate;
      if (request.endDate !== undefined) updateData.end_date = request.endDate;
      if (request.description !== undefined) updateData.description = request.description;
      if (request.academicSessionId !== undefined)
        updateData.academic_session_id = request.academicSessionId;
      if (request.academicTermId !== undefined)
        updateData.academic_term_id = request.academicTermId;
      if (request.status !== undefined) updateData.status = request.status;

      const { data, error } = await this.client
        .from("examination_sessions")
        .update(updateData)
        .eq("id", id)
        .select(
          `
          id,
          school_id,
          academic_session_id,
          academic_term_id,
          name,
          examination_type,
          start_date,
          end_date,
          status,
          description,
          created_by,
          created_at,
          updated_at,
          academic_sessions(id, name),
          terms(id, name)
        `,
        )
        .single();

      if (error) throw error;
      if (!data) throw new Error(`Examination session ${id} not found.`);
      return normalizeSessionRow(data as unknown as RawSessionRow);
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async deleteSession(id: ID): Promise<void> {
    try {
      const { error } = await this.client.from("examination_sessions").delete().eq("id", id);
      if (error) throw error;
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async transitionSessionStatus(id: ID, status: ExamSessionStatus): Promise<void> {
    try {
      const { error } = await this.client.rpc("transition_exam_session_status", {
        p_session_id: id,
        p_new_status: status,
      });
      if (error) throw error;
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async getPapers(filter?: ExaminationFilter): Promise<ExamPaper[]> {
    try {
      const schoolId = filter?.schoolId || this.getSchoolId();
      let query = this.client
        .from("examinations")
        .select(
          `
          id,
          school_id,
          examination_session_id,
          academic_session_id,
          term_id,
          class_section_id,
          subject_id,
          name,
          paper_code,
          exam_date,
          start_time,
          end_time,
          room_id,
          venue_name,
          max_marks,
          duration_minutes,
          status,
          notes,
          created_by,
          created_at,
          updated_at,
          subjects(id, name, code),
          class_sections(
            id,
            name,
            class_id,
            classes(id, name)
          ),
          rooms(id, name)
        `,
        )
        .eq("school_id", schoolId)
        .order("exam_date", { ascending: true })
        .order("start_time", { ascending: true });

      if (filter?.examinationSessionId) {
        query = query.eq("examination_session_id", filter.examinationSessionId);
      }
      if (filter?.academicSessionId) {
        query = query.eq("academic_session_id", filter.academicSessionId);
      }
      if (filter?.termId) {
        query = query.eq("term_id", filter.termId);
      }
      if (filter?.classSectionId) {
        query = query.eq("class_section_id", filter.classSectionId);
      }
      if (filter?.subjectId) {
        query = query.eq("subject_id", filter.subjectId);
      }
      if (filter?.status) {
        query = query.eq("status", filter.status);
      }
      if (filter?.fromDate) {
        query = query.gte("exam_date", filter.fromDate);
      }
      if (filter?.toDate) {
        query = query.lte("exam_date", filter.toDate);
      }

      const { data, error } = await query;
      if (error) throw error;
      if (!data) return [];

      return (data as unknown as RawPaperRow[]).map(normalizePaperRow);
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async getPaper(id: ID): Promise<ExamPaper | undefined> {
    try {
      const { data, error } = await this.client
        .from("examinations")
        .select(
          `
          id,
          school_id,
          examination_session_id,
          academic_session_id,
          term_id,
          class_section_id,
          subject_id,
          name,
          paper_code,
          exam_date,
          start_time,
          end_time,
          room_id,
          venue_name,
          max_marks,
          duration_minutes,
          status,
          notes,
          created_by,
          created_at,
          updated_at,
          subjects(id, name, code),
          class_sections(
            id,
            name,
            class_id,
            classes(id, name)
          ),
          rooms(id, name)
        `,
        )
        .eq("id", id)
        .maybeSingle();

      if (error) throw error;
      if (!data) return undefined;
      return normalizePaperRow(data as unknown as RawPaperRow);
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async createPaper(request: CreateExamPaperRequest): Promise<ExamPaper> {
    try {
      const schoolId = request.schoolId || this.getSchoolId();
      const user = authService.getUser();

      const { data, error } = await this.client
        .from("examinations")
        .insert({
          school_id: schoolId,
          examination_session_id: request.examinationSessionId || undefined,
          academic_session_id: request.academicSessionId,
          term_id: request.termId,
          class_section_id: request.classSectionId,
          subject_id: request.subjectId,
          name: request.name,
          paper_code: request.paperCode || undefined,
          exam_date: request.examDate,
          start_time: request.startTime,
          end_time: request.endTime,
          room_id: request.roomId || undefined,
          venue_name: request.venueName || undefined,
          max_marks: request.maxMarks ?? 60,
          duration_minutes: request.durationMinutes ?? 120,
          status: "SCHEDULED",
          notes: request.notes || undefined,
          created_by: user?.id || undefined,
        })
        .select(
          `
          id,
          school_id,
          examination_session_id,
          academic_session_id,
          term_id,
          class_section_id,
          subject_id,
          name,
          paper_code,
          exam_date,
          start_time,
          end_time,
          room_id,
          venue_name,
          max_marks,
          duration_minutes,
          status,
          notes,
          created_by,
          created_at,
          updated_at,
          subjects(id, name, code),
          class_sections(
            id,
            name,
            class_id,
            classes(id, name)
          ),
          rooms(id, name)
        `,
        )
        .single();

      if (error) throw error;
      if (!data) throw new Error("Failed to insert examination paper.");

      const created = normalizePaperRow(data as unknown as RawPaperRow);

      if (request.invigilatorTeacherIds && request.invigilatorTeacherIds.length > 0) {
        for (const teacherId of request.invigilatorTeacherIds) {
          await this.assignInvigilator({
            examId: created.id,
            teacherId,
            role: "INVIGILATOR",
          });
        }
      }

      return created;
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async updatePaper(
    id: ID,
    request: Partial<CreateExamPaperRequest> & { status?: ExamPaperStatus },
  ): Promise<ExamPaper> {
    try {
      const updateData: Database["public"]["Tables"]["examinations"]["Update"] = {};
      if (request.name !== undefined) updateData.name = request.name;
      if (request.paperCode !== undefined) updateData.paper_code = request.paperCode;
      if (request.examDate !== undefined) updateData.exam_date = request.examDate;
      if (request.startTime !== undefined) updateData.start_time = request.startTime;
      if (request.endTime !== undefined) updateData.end_time = request.endTime;
      if (request.classSectionId !== undefined)
        updateData.class_section_id = request.classSectionId;
      if (request.subjectId !== undefined) updateData.subject_id = request.subjectId;
      if (request.academicSessionId !== undefined)
        updateData.academic_session_id = request.academicSessionId;
      if (request.termId !== undefined) updateData.term_id = request.termId;
      if (request.examinationSessionId !== undefined)
        updateData.examination_session_id = request.examinationSessionId;
      if (request.roomId !== undefined) updateData.room_id = request.roomId;
      if (request.venueName !== undefined) updateData.venue_name = request.venueName;
      if (request.maxMarks !== undefined) updateData.max_marks = request.maxMarks;
      if (request.durationMinutes !== undefined)
        updateData.duration_minutes = request.durationMinutes;
      if (request.notes !== undefined) updateData.notes = request.notes;
      if (request.status !== undefined) updateData.status = request.status;

      const { data, error } = await this.client
        .from("examinations")
        .update(updateData)
        .eq("id", id)
        .select(
          `
          id,
          school_id,
          examination_session_id,
          academic_session_id,
          term_id,
          class_section_id,
          subject_id,
          name,
          paper_code,
          exam_date,
          start_time,
          end_time,
          room_id,
          venue_name,
          max_marks,
          duration_minutes,
          status,
          notes,
          created_by,
          created_at,
          updated_at,
          subjects(id, name, code),
          class_sections(
            id,
            name,
            class_id,
            classes(id, name)
          ),
          rooms(id, name)
        `,
        )
        .single();

      if (error) throw error;
      if (!data) throw new Error(`Examination paper ${id} not found.`);
      return normalizePaperRow(data as unknown as RawPaperRow);
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async deletePaper(id: ID): Promise<void> {
    try {
      const { error } = await this.client.from("examinations").delete().eq("id", id);
      if (error) throw error;
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async validateConflicts(
    request: {
      schoolId?: ID;
      examDate: string;
      startTime: string;
      endTime: string;
      classSectionId: ID;
      roomId?: ID | null;
      venueName?: string | null;
      teacherIds?: ID[];
    },
    excludeExamId?: ID,
  ): Promise<ExamConflict[]> {
    try {
      const schoolId = request.schoolId || this.getSchoolId();

      const { data, error } = await this.client.rpc("validate_exam_conflicts", {
        p_school_id: schoolId,
        p_exam_date: request.examDate,
        p_start_time: request.startTime,
        p_end_time: request.endTime,
        p_class_section_id: request.classSectionId,
        p_room_id: request.roomId || undefined,
        p_venue_name: request.venueName || undefined,
        p_teacher_ids:
          request.teacherIds && request.teacherIds.length > 0 ? request.teacherIds : undefined,
        p_exclude_exam_id: excludeExamId || undefined,
      });

      if (error) throw error;
      if (!Array.isArray(data)) return [];

      return data.map(
        (d: { conflict_type: string; message: string; conflicting_id?: string | null }) => ({
          type: d.conflict_type as ExamConflict["type"],
          message: d.message,
          conflictingId: d.conflicting_id || undefined,
        }),
      );
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async getInvigilators(examId: ID): Promise<ExamInvigilator[]> {
    try {
      const { data, error } = await this.client
        .from("exam_invigilators")
        .select(
          `
          id,
          exam_id,
          teacher_id,
          role,
          status,
          assigned_time,
          created_at,
          teachers(
            id,
            staff_number,
            user_id,
            profiles(id, full_name)
          )
        `,
        )
        .eq("exam_id", examId);

      if (error) throw error;
      if (!data) return [];
      return (data as unknown as RawInvigilatorRow[]).map(normalizeInvigilatorRow);
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async assignInvigilator(request: AssignInvigilatorRequest): Promise<ExamInvigilator> {
    try {
      const { data, error } = await this.client
        .from("exam_invigilators")
        .insert({
          exam_id: request.examId,
          teacher_id: request.teacherId,
          role: request.role ?? "INVIGILATOR",
          status: "ASSIGNED",
          assigned_time: new Date().toISOString(),
        })
        .select(
          `
          id,
          exam_id,
          teacher_id,
          role,
          status,
          assigned_time,
          created_at,
          teachers(
            id,
            staff_number,
            user_id,
            profiles(id, full_name)
          )
        `,
        )
        .single();

      if (error) throw error;
      if (!data) throw new Error("Failed to assign invigilator.");
      return normalizeInvigilatorRow(data as unknown as RawInvigilatorRow);
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async removeInvigilator(invigilatorId: ID): Promise<void> {
    try {
      const { error } = await this.client
        .from("exam_invigilators")
        .delete()
        .eq("id", invigilatorId);
      if (error) throw error;
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async getCandidates(examId: ID): Promise<ExamCandidateDetail[]> {
    try {
      const { data, error } = await this.client
        .from("exam_candidates")
        .select(
          `
          id,
          exam_id,
          student_enrollment_id,
          student_id,
          desk_number,
          eligibility_status,
          attendance_status,
          notes,
          assessment_component_id,
          created_at,
          students(id, first_name, last_name, admission_number),
          student_enrollments(
            id,
            class_section_id,
            class_sections(id, name)
          ),
          exam_attendance(id, status, notes, recorded_at, recorded_by)
        `,
        )
        .eq("exam_id", examId)
        .order("desk_number", { ascending: true });

      if (error) throw error;
      if (!data) return [];
      return (data as unknown as RawCandidateRow[]).map(normalizeCandidateRow);
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async registerCandidates(examId: ID, deskPrefix = "DESK"): Promise<number> {
    try {
      const { data, error } = await this.client.rpc("batch_register_exam_candidates", {
        p_exam_id: examId,
        p_desk_prefix: deskPrefix,
      });

      if (error) throw error;
      return Number(data ?? 0);
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async updateCandidateEligibility(
    candidateId: ID,
    eligibility: ExamCandidateEligibility,
  ): Promise<void> {
    try {
      const { error } = await this.client
        .from("exam_candidates")
        .update({ eligibility_status: eligibility })
        .eq("id", candidateId);

      if (error) throw error;
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async recordAttendance(request: RecordExamAttendanceRequest): Promise<void> {
    try {
      const { error } = await this.client.rpc("record_exam_candidate_attendance", {
        p_candidate_id: request.candidateId,
        p_status: request.status,
        p_notes: request.notes || undefined,
      });

      if (error) throw error;
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }

  async getStats(filter?: ExaminationFilter): Promise<ExamStats> {
    try {
      const schoolId = filter?.schoolId || this.getSchoolId();

      const [sessionsRes, papersRes] = await Promise.all([
        this.client
          .from("examination_sessions")
          .select("id, status", { count: "exact" })
          .eq("school_id", schoolId),
        this.client
          .from("examinations")
          .select("id, status", { count: "exact" })
          .eq("school_id", schoolId),
      ]);

      if (sessionsRes.error) throw sessionsRes.error;
      if (papersRes.error) throw papersRes.error;

      const papersData = papersRes.data || [];
      const scheduled = papersData.filter((p) => p.status === "SCHEDULED").length;
      const completed = papersData.filter((p) => p.status === "COMPLETED").length;

      const paperIds = papersData.map((p) => p.id);
      let totalCandidates = 0;
      let totalInvigilators = 0;

      if (paperIds.length > 0) {
        const [candRes, invRes] = await Promise.all([
          this.client
            .from("exam_candidates")
            .select("id", { count: "exact", head: true })
            .in("exam_id", paperIds),
          this.client
            .from("exam_invigilators")
            .select("id", { count: "exact", head: true })
            .in("exam_id", paperIds),
        ]);
        totalCandidates = candRes.count ?? 0;
        totalInvigilators = invRes.count ?? 0;
      }

      return {
        totalSessions: sessionsRes.count ?? 0,
        totalPapers: papersRes.count ?? 0,
        scheduledPapers: scheduled,
        completedPapers: completed,
        totalCandidates,
        totalInvigilators,
      };
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  }
}
