import { getDb, mutate, uid } from "@/lib/db";
import { auditService } from "@/services/auditService";
import type { ExamCandidate, ExamSchedule, ID } from "@/types";

export interface ExamConflict {
  type: "invigilator" | "hall";
  message: string;
  conflictingExam: ExamSchedule;
}

export const examService = {
  getSchedules(termId?: ID): ExamSchedule[] {
    const list = getDb().exams;
    return termId ? list.filter((e) => e.termId === termId) : list;
  },

  getCandidates(scheduleId: ID): ExamCandidate[] {
    return getDb().examCandidates.filter((c) => c.examScheduleId === scheduleId);
  },

  findConflicts(schedule: Omit<ExamSchedule, "id">, excludeId?: ID): ExamConflict[] {
    const existing = getDb().exams.filter(
      (e) => e.id !== excludeId && e.examDate === schedule.examDate,
    );
    const conflicts: ExamConflict[] = [];

    // Helper: test if time ranges overlap [s1, e1] and [s2, e2]
    const overlaps = (s1: string, e1: string, s2: string, e2: string) => s1 < e2 && s2 < e1;

    for (const ex of existing) {
      if (!overlaps(schedule.startTime, schedule.endTime, ex.startTime, ex.endTime)) {
        continue;
      }

      if (ex.invigilatorTeacherId === schedule.invigilatorTeacherId) {
        conflicts.push({
          type: "invigilator",
          message: `Invigilator is already scheduled for another exam in hall "${ex.hall}" between ${ex.startTime} and ${ex.endTime}.`,
          conflictingExam: ex,
        });
      }

      if (schedule.hall && ex.hall.trim().toLowerCase() === schedule.hall.trim().toLowerCase()) {
        conflicts.push({
          type: "hall",
          message: `Hall "${schedule.hall}" is already occupied between ${ex.startTime} and ${ex.endTime}.`,
          conflictingExam: ex,
        });
      }
    }

    return conflicts;
  },

  createSchedule(data: Omit<ExamSchedule, "id">): {
    success: boolean;
    schedule?: ExamSchedule;
    error?: string;
  } {
    const conflicts = this.findConflicts(data);
    if (conflicts.length > 0) {
      return { success: false, error: conflicts.map((c) => c.message).join(" ") };
    }

    const id = uid("ex");
    const newSchedule: ExamSchedule = { ...data, id };
    mutate((db) => {
      db.exams.push(newSchedule);
    });

    auditService.log(
      "Exam Scheduled",
      "ExamSchedule",
      `Scheduled exam for subject ${data.subjectId} on ${data.examDate} in ${data.hall}`,
    );

    return { success: true, schedule: newSchedule };
  },

  updateSchedule(id: ID, data: Omit<ExamSchedule, "id">): { success: boolean; error?: string } {
    const conflicts = this.findConflicts(data, id);
    if (conflicts.length > 0) {
      return { success: false, error: conflicts.map((c) => c.message).join(" ") };
    }

    mutate((db) => {
      const idx = db.exams.findIndex((e) => e.id === id);
      if (idx !== -1) {
        db.exams[idx] = { ...data, id };
      }
    });

    auditService.log("Exam Updated", "ExamSchedule", `Updated exam schedule ${id}`);
    return { success: true };
  },

  deleteSchedule(id: ID): void {
    mutate((db) => {
      db.exams = db.exams.filter((e) => e.id !== id);
      db.examCandidates = db.examCandidates.filter((c) => c.examScheduleId !== id);
    });
    auditService.log("Exam Deleted", "ExamSchedule", `Deleted exam schedule ${id}`);
  },

  bulkAssignCandidates(scheduleId: ID, studentIds: ID[], seatPrefix = "SEAT"): void {
    mutate((db) => {
      // Remove any existing candidates for these students in this exam
      const existingCandidateStudentIds = new Set(
        db.examCandidates.filter((c) => c.examScheduleId === scheduleId).map((c) => c.studentId),
      );

      let count = existingCandidateStudentIds.size;
      studentIds.forEach((stId) => {
        if (!existingCandidateStudentIds.has(stId)) {
          count += 1;
          db.examCandidates.push({
            id: uid("exc"),
            examScheduleId: scheduleId,
            studentId: stId,
            seatNumber: `${seatPrefix}-${String(count).padStart(2, "0")}`,
            attendance: "present",
          });
        }
      });
    });

    auditService.log(
      "Candidates Assigned",
      "ExamCandidate",
      `Assigned ${studentIds.length} candidate seats to exam ${scheduleId}`,
    );
  },

  updateCandidateAttendance(
    candidateId: ID,
    attendance: ExamCandidate["attendance"],
    notes?: string,
  ): void {
    mutate((db) => {
      const cand = db.examCandidates.find((c) => c.id === candidateId);
      if (cand) {
        cand.attendance = attendance;
        if (notes !== undefined) cand.notes = notes;
      }
    });
  },
};
