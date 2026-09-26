import { auditService } from "@/services/auditService";
import { authService } from "@/services/authService";
import { notificationService } from "@/services/notificationService";
import { examinationRepository } from "@/repositories";
import type {
  AssignInvigilatorRequest,
  CreateExamPaperRequest,
  CreateExamSessionRequest,
  ExamConflict,
  ExamStats,
  ExaminationFilter,
  RecordExamAttendanceRequest,
} from "@/repositories/types";
import type {
  ExamCandidateDetail,
  ExamCandidateEligibility,
  ExamInvigilator,
  ExamPaper,
  ExamPaperStatus,
  ExamSessionStatus,
  ExaminationSession,
  ID,
  ExamSchedule,
} from "@/types";

export class ExaminationService {
  private cachedSessions: ExaminationSession[] = [];
  private cachedPapers: ExamPaper[] = [];

  getCachedSessions(): ExaminationSession[] {
    return this.cachedSessions;
  }

  getCachedPapers(): ExamPaper[] {
    return this.cachedPapers;
  }

  async getSessions(filter?: ExaminationFilter): Promise<ExaminationSession[]> {
    const sessions = await examinationRepository.getSessions(filter);
    this.cachedSessions = sessions;
    return sessions;
  }

  async getSession(id: ID): Promise<ExaminationSession | undefined> {
    return examinationRepository.getSession(id);
  }

  async createSession(request: CreateExamSessionRequest): Promise<ExaminationSession> {
    const session = await examinationRepository.createSession(request);
    this.cachedSessions = [session, ...this.cachedSessions.filter((s) => s.id !== session.id)];

    const user = authService.currentUser();
    auditService.record({
      userId: user?.id || "system",
      userName: user?.name || "Administrator",
      action: "EXAMINATION_CREATED",
      entity: "ExaminationSession",
      description: `Created examination session "${session.name}" (${session.examinationType})`,
      after: session,
    });

    notificationService.push({
      title: "New Examination Session Created",
      body: `Examination session "${session.name}" has been drafted (${session.startDate} to ${session.endDate}).`,
      audience: ["administrator", "principal", "exam_officer"],
      category: "system",
    });

    return session;
  }

  async updateSession(
    id: ID,
    request: Partial<CreateExamSessionRequest> & { status?: ExamSessionStatus },
  ): Promise<ExaminationSession> {
    const before = await examinationRepository.getSession(id);
    const session = await examinationRepository.updateSession(id, request);
    this.cachedSessions = this.cachedSessions.map((s) => (s.id === session.id ? session : s));

    const user = authService.currentUser();
    auditService.record({
      userId: user?.id || "system",
      userName: user?.name || "Administrator",
      action: "EXAMINATION_UPDATED",
      entity: "ExaminationSession",
      description: `Updated examination session "${session.name}"`,
      before,
      after: session,
    });

    return session;
  }

  async deleteSession(id: ID): Promise<void> {
    const before = await examinationRepository.getSession(id);
    await examinationRepository.deleteSession(id);
    this.cachedSessions = this.cachedSessions.filter((s) => s.id !== id);

    const user = authService.currentUser();
    auditService.record({
      userId: user?.id || "system",
      userName: user?.name || "Administrator",
      action: "EXAMINATION_DELETED",
      entity: "ExaminationSession",
      description: `Deleted examination session "${before?.name || id}"`,
      before,
    });
  }

  async transitionSessionStatus(id: ID, status: ExamSessionStatus): Promise<void> {
    const before = await examinationRepository.getSession(id);
    await examinationRepository.transitionSessionStatus(id, status);
    this.cachedSessions = this.cachedSessions.map((s) => (s.id === id ? { ...s, status } : s));

    const user = authService.currentUser();
    const action =
      status === "PUBLISHED"
        ? "EXAMINATION_PUBLISHED"
        : status === "LOCKED"
          ? "EXAMINATION_LOCKED"
          : "EXAMINATION_UPDATED";

    auditService.record({
      userId: user?.id || "system",
      userName: user?.name || "Administrator",
      action,
      entity: "ExaminationSession",
      description: `Transitioned examination session "${before?.name || id}" status to ${status}`,
      before,
      after: { status },
    });

    if (status === "PUBLISHED") {
      notificationService.push({
        title: "Examinations Published",
        body: `Examination session "${before?.name || "Term Exam"}" has been published. Schedules and results are now available.`,
        audience: ["teacher", "student", "parent"],
        category: "system",
      });
    }
  }

  async getPapers(filter?: ExaminationFilter): Promise<ExamPaper[]> {
    const papers = await examinationRepository.getPapers(filter);
    this.cachedPapers = papers;
    return papers;
  }

  async getPaper(id: ID): Promise<ExamPaper | undefined> {
    return examinationRepository.getPaper(id);
  }

  async createPaper(request: CreateExamPaperRequest): Promise<ExamPaper> {
    // 1. Pre-flight conflict check
    const conflicts = await this.validateConflicts({
      schoolId: request.schoolId,
      examDate: request.examDate,
      startTime: request.startTime,
      endTime: request.endTime,
      classSectionId: request.classSectionId,
      roomId: request.roomId,
      venueName: request.venueName,
      teacherIds: request.invigilatorTeacherIds,
    });

    if (conflicts.length > 0) {
      throw new Error(conflicts.map((c) => c.message).join(" "));
    }

    const paper = await examinationRepository.createPaper(request);
    this.cachedPapers = [paper, ...this.cachedPapers.filter((p) => p.id !== paper.id)];

    const user = authService.currentUser();
    auditService.record({
      userId: user?.id || "system",
      userName: user?.name || "Administrator",
      action: "EXAMINATION_PAPER_CREATED",
      entity: "ExamPaper",
      description: `Scheduled examination paper "${paper.name}" on ${paper.examDate} (${paper.startTime} - ${paper.endTime})`,
      after: paper,
    });

    notificationService.push({
      title: "Examination Scheduled",
      body: `Examination paper "${paper.name}" scheduled for ${paper.examDate} at ${paper.venueName || "Examination Hall"}.`,
      audience: ["teacher", "exam_officer"],
      category: "system",
    });

    return paper;
  }

  async updatePaper(
    id: ID,
    request: Partial<CreateExamPaperRequest> & { status?: ExamPaperStatus },
  ): Promise<ExamPaper> {
    const before = await examinationRepository.getPaper(id);
    if (!before) throw new Error(`Examination paper ${id} not found.`);

    // If changing schedule times/dates, check conflicts
    if (
      (request.examDate && request.examDate !== before.examDate) ||
      (request.startTime && request.startTime !== before.startTime) ||
      (request.endTime && request.endTime !== before.endTime) ||
      (request.roomId && request.roomId !== before.roomId) ||
      (request.venueName && request.venueName !== before.venueName) ||
      (request.classSectionId && request.classSectionId !== before.classSectionId)
    ) {
      const conflicts = await this.validateConflicts(
        {
          schoolId: request.schoolId || before.schoolId,
          examDate: request.examDate || before.examDate,
          startTime: request.startTime || before.startTime,
          endTime: request.endTime || before.endTime,
          classSectionId: request.classSectionId || before.classSectionId,
          roomId: request.roomId !== undefined ? request.roomId : before.roomId,
          venueName: request.venueName !== undefined ? request.venueName : before.venueName,
          teacherIds: request.invigilatorTeacherIds,
        },
        id,
      );

      if (conflicts.length > 0) {
        throw new Error(conflicts.map((c) => c.message).join(" "));
      }
    }

    const paper = await examinationRepository.updatePaper(id, request);
    this.cachedPapers = this.cachedPapers.map((p) => (p.id === paper.id ? paper : p));

    const user = authService.currentUser();
    auditService.record({
      userId: user?.id || "system",
      userName: user?.name || "Administrator",
      action: "EXAMINATION_PAPER_UPDATED",
      entity: "ExamPaper",
      description: `Updated examination paper "${paper.name}"`,
      before,
      after: paper,
    });

    return paper;
  }

  async deletePaper(id: ID): Promise<void> {
    const before = await examinationRepository.getPaper(id);
    await examinationRepository.deletePaper(id);
    this.cachedPapers = this.cachedPapers.filter((p) => p.id !== id);

    const user = authService.currentUser();
    auditService.record({
      userId: user?.id || "system",
      userName: user?.name || "Administrator",
      action: "EXAMINATION_PAPER_DELETED",
      entity: "ExamPaper",
      description: `Deleted examination paper "${before?.name || id}"`,
      before,
    });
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
    return examinationRepository.validateConflicts(request, excludeExamId);
  }

  async getInvigilators(examId: ID): Promise<ExamInvigilator[]> {
    return examinationRepository.getInvigilators(examId);
  }

  async assignInvigilator(request: AssignInvigilatorRequest): Promise<ExamInvigilator> {
    const inv = await examinationRepository.assignInvigilator(request);

    const user = authService.currentUser();
    auditService.record({
      userId: user?.id || "system",
      userName: user?.name || "Administrator",
      action: "INVIGILATOR_ASSIGNED",
      entity: "ExamInvigilator",
      description: `Assigned teacher ${request.teacherId} as ${request.role || "INVIGILATOR"} to exam ${request.examId}`,
      after: inv,
    });

    notificationService.push({
      title: "Invigilation Duty Assigned",
      body: `You have been assigned to invigilate an upcoming examination. Please review your schedule.`,
      audience: ["teacher"],
      category: "system",
    });

    return inv;
  }

  async removeInvigilator(invigilatorId: ID): Promise<void> {
    await examinationRepository.removeInvigilator(invigilatorId);

    const user = authService.currentUser();
    auditService.record({
      userId: user?.id || "system",
      userName: user?.name || "Administrator",
      action: "INVIGILATOR_REMOVED",
      entity: "ExamInvigilator",
      description: `Removed invigilator assignment ${invigilatorId}`,
    });
  }

  async getCandidates(examId: ID): Promise<ExamCandidateDetail[]> {
    return examinationRepository.getCandidates(examId);
  }

  async registerCandidates(examId: ID, deskPrefix = "DESK"): Promise<number> {
    const count = await examinationRepository.registerCandidates(examId, deskPrefix);

    const user = authService.currentUser();
    auditService.record({
      userId: user?.id || "system",
      userName: user?.name || "Administrator",
      action: "EXAMINATION_UPDATED",
      entity: "ExamCandidate",
      description: `Auto-registered ${count} eligible candidate(s) for examination ${examId}`,
    });

    return count;
  }

  async updateCandidateEligibility(
    candidateId: ID,
    eligibility: ExamCandidateEligibility,
  ): Promise<void> {
    await examinationRepository.updateCandidateEligibility(candidateId, eligibility);

    const user = authService.currentUser();
    auditService.record({
      userId: user?.id || "system",
      userName: user?.name || "Administrator",
      action: "EXAMINATION_UPDATED",
      entity: "ExamCandidate",
      description: `Updated candidate ${candidateId} eligibility status to ${eligibility}`,
    });
  }

  async recordAttendance(request: RecordExamAttendanceRequest): Promise<void> {
    await examinationRepository.recordAttendance(request);

    const user = authService.currentUser();
    auditService.record({
      userId: user?.id || "system",
      userName: user?.name || "Administrator",
      action: "EXAMINATION_ATTENDANCE_UPDATED",
      entity: "ExamAttendance",
      description: `Recorded candidate ${request.candidateId} attendance status as ${request.status}`,
    });
  }

  async getStats(filter?: ExaminationFilter): Promise<ExamStats> {
    return examinationRepository.getStats(filter);
  }

  // --- BACKWARD COMPATIBLE METHODS FOR UI ADAPTATION ---
  async getSchedules(termId?: ID): Promise<ExamSchedule[]> {
    const papers = await this.getPapers(termId ? { termId } : undefined);
    return papers.map((p) => ({
      id: p.id,
      termId: p.termId,
      subjectId: p.subjectId,
      classId: p.classSectionId,
      examDate: p.examDate,
      startTime: p.startTime,
      endTime: p.endTime,
      hall: p.venueName || "Main Examination Hall",
      invigilatorTeacherId: p.invigilators?.[0]?.teacherId || "",
      totalMarks: p.maxMarks,
      instructions: p.notes || undefined,
      schoolId: p.schoolId,
      examinationSessionId: p.examinationSessionId,
      classSectionId: p.classSectionId,
      academicSessionId: p.academicSessionId,
      name: p.name,
      paperCode: p.paperCode,
      status: p.status,
      subjectName: p.subjectName,
      className: p.className,
      sectionName: p.classSectionName,
    }));
  }

  async createSchedule(data: {
    termId: ID;
    subjectId: ID;
    classId: ID;
    examDate: string;
    startTime: string;
    endTime: string;
    hall: string;
    invigilatorTeacherId: ID;
    totalMarks: number;
    instructions?: string;
    academicSessionId?: ID;
    examinationSessionId?: ID | null;
    name?: string;
  }): Promise<{ success: boolean; schedule?: ExamSchedule; error?: string }> {
    try {
      const paper = await this.createPaper({
        termId: data.termId,
        academicSessionId: data.academicSessionId || "00000000-0000-0000-0000-000000000001",
        classSectionId: data.classId,
        subjectId: data.subjectId,
        name: data.name || "Subject Examination",
        examDate: data.examDate,
        startTime: data.startTime,
        endTime: data.endTime,
        venueName: data.hall,
        maxMarks: data.totalMarks,
        notes: data.instructions,
        invigilatorTeacherIds: data.invigilatorTeacherId ? [data.invigilatorTeacherId] : undefined,
        examinationSessionId: data.examinationSessionId,
      });

      return {
        success: true,
        schedule: {
          id: paper.id,
          termId: paper.termId,
          subjectId: paper.subjectId,
          classId: paper.classSectionId,
          examDate: paper.examDate,
          startTime: paper.startTime,
          endTime: paper.endTime,
          hall: paper.venueName || "Main Hall",
          invigilatorTeacherId: data.invigilatorTeacherId,
          totalMarks: paper.maxMarks,
          instructions: paper.notes || undefined,
        },
      };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async bulkAssignCandidates(
    scheduleId: ID,
    _studentIds: ID[],
    seatPrefix = "DESK",
  ): Promise<void> {
    await this.registerCandidates(scheduleId, seatPrefix);
  }

  async updateCandidateAttendance(
    candidateId: ID,
    attendance: "present" | "absent" | "late" | "exempt" | "malpractice",
    notes?: string,
  ): Promise<void> {
    const mappedStatus =
      attendance === "present"
        ? "PRESENT"
        : attendance === "absent"
          ? "ABSENT"
          : attendance === "exempt"
            ? "EXEMPT"
            : attendance === "malpractice"
              ? "MALPRACTICE"
              : "PRESENT";

    await this.recordAttendance({
      candidateId,
      status: mappedStatus,
      notes,
    });
  }
}

export const examinationService = new ExaminationService();
export const examService = examinationService;
