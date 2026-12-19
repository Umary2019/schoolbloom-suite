import { mutate } from "@/lib/db";
import {
  schoolRepository,
  studentRepository,
  guardianRepository,
  classRepository,
  subjectRepository,
  teacherRepository,
  assignmentRepository,
  attendanceRepository,
  assessmentRepository,
  scoreRepository,
  resultRepository,
  admissionRepository,
  promotionRepository,
  timetableRepository,
  examinationRepository,
  notificationRepository,
  auditLogRepository,
  userRepository,
} from "@/repositories";
import { authService } from "./authService";

export interface SyncModuleResult {
  module: string;
  status: "succeeded" | "failed";
  recordCount?: number;
  error?: string;
}

export interface SyncReport {
  schoolId: string;
  succeeded: number;
  failed: number;
  modules: SyncModuleResult[];
}

/**
 * Synchronizes core modules, attendance, assessments, scores, results, admissions,
 * promotions, notifications, audit logs, and users from Supabase into the active reactive store.
 */
export async function syncCoreDataFromSupabase(schoolId?: string): Promise<SyncReport> {
  const activeSchool = authService.getActiveSchool();
  const targetSchoolId = schoolId || activeSchool?.id;
  if (!targetSchoolId) {
    throw new Error("No active school is available for synchronization.");
  }

  try {
    const jobs = {
      school: schoolRepository.getSchool(),
      settings: schoolRepository.getSettings(),
      classes: classRepository.getClasses(),
      sections: classRepository.getSections(),
      subjects: subjectRepository.getSubjects(),
      teachers: teacherRepository.getTeachers(),
      assignments: assignmentRepository.getAssignments(),
      guardians: guardianRepository.getGuardians(),
      students: studentRepository.getStudents(),
      attendanceSessions: attendanceRepository.getSessions(),
      attendanceRecords: attendanceRepository.getRecords(),
      schemes: assessmentRepository.getSchemes(),
      components: assessmentRepository.getComponents(),
      submissions: scoreRepository.getSubmissions(),
      scores: scoreRepository.getScores(),
      results: resultRepository.getResults(),
      applications: admissionRepository.getApplications(),
      promotions: promotionRepository.getPromotions(),
      timetables: timetableRepository.getSlots(),
      examinations: examinationRepository.getPapers(),
      notifications: notificationRepository.getNotifications(),
      auditLogs: auditLogRepository.getLogs(),
      users: userRepository.getUsers(),
    } as const;

    const entries = await Promise.allSettled(
      Object.entries(jobs).map(async ([module, promise]) => {
        const value = await promise;
        return [module, value] as const;
      }),
    );

    const syncValues = new Map<string, unknown>();
    const modules: SyncModuleResult[] = [];
    entries.forEach((entry, index) => {
      const module = Object.keys(jobs)[index] ?? `module-${index}`;
      if (entry.status === "fulfilled") {
        const [, value] = entry.value;
        syncValues.set(module, value);
        const recordCount = Array.isArray(value) ? value.length : value ? 1 : 0;
        modules.push({ module, status: "succeeded", recordCount });
      } else {
        const reason =
          entry.reason instanceof Error ? entry.reason.message : "Unknown synchronization failure.";
        modules.push({ module, status: "failed", error: reason });
        console.error(`Failed to synchronize ${module}:`, entry.reason);
      }
    });

    const school = syncValues.get("school") as
      Awaited<ReturnType<typeof schoolRepository.getSchool>> | null | undefined;
    const settings = syncValues.get("settings") as
      Awaited<ReturnType<typeof schoolRepository.getSettings>> | null | undefined;
    const classes =
      (syncValues.get("classes") as Awaited<ReturnType<typeof classRepository.getClasses>>) ?? [];
    const sections =
      (syncValues.get("sections") as Awaited<ReturnType<typeof classRepository.getSections>>) ?? [];
    const subjects =
      (syncValues.get("subjects") as Awaited<ReturnType<typeof subjectRepository.getSubjects>>) ??
      [];
    const teachers =
      (syncValues.get("teachers") as Awaited<ReturnType<typeof teacherRepository.getTeachers>>) ??
      [];
    const assignments =
      (syncValues.get("assignments") as Awaited<
        ReturnType<typeof assignmentRepository.getAssignments>
      >) ?? [];
    const guardians =
      (syncValues.get("guardians") as Awaited<
        ReturnType<typeof guardianRepository.getGuardians>
      >) ?? [];
    const students =
      (syncValues.get("students") as Awaited<ReturnType<typeof studentRepository.getStudents>>) ??
      [];
    const attendanceSessions =
      (syncValues.get("attendanceSessions") as Awaited<
        ReturnType<typeof attendanceRepository.getSessions>
      >) ?? [];
    const attendanceRecords =
      (syncValues.get("attendanceRecords") as Awaited<
        ReturnType<typeof attendanceRepository.getRecords>
      >) ?? [];
    const schemes =
      (syncValues.get("schemes") as Awaited<ReturnType<typeof assessmentRepository.getSchemes>>) ??
      [];
    const components =
      (syncValues.get("components") as Awaited<
        ReturnType<typeof assessmentRepository.getComponents>
      >) ?? [];
    const submissions =
      (syncValues.get("submissions") as Awaited<
        ReturnType<typeof scoreRepository.getSubmissions>
      >) ?? [];
    const scores =
      (syncValues.get("scores") as Awaited<ReturnType<typeof scoreRepository.getScores>>) ?? [];
    const resultsData =
      (syncValues.get("results") as Awaited<ReturnType<typeof resultRepository.getResults>>) ?? [];
    const applications =
      (syncValues.get("applications") as Awaited<
        ReturnType<typeof admissionRepository.getApplications>
      >) ?? [];
    const promotions =
      (syncValues.get("promotions") as Awaited<
        ReturnType<typeof promotionRepository.getPromotions>
      >) ?? [];
    const timetables =
      (syncValues.get("timetables") as Awaited<ReturnType<typeof timetableRepository.getSlots>>) ??
      [];
    const exams =
      (syncValues.get("examinations") as Awaited<
        ReturnType<typeof examinationRepository.getPapers>
      >) ?? [];
    const notifications =
      (syncValues.get("notifications") as Awaited<
        ReturnType<typeof notificationRepository.getNotifications>
      >) ?? [];
    const auditLogs =
      (syncValues.get("auditLogs") as Awaited<ReturnType<typeof auditLogRepository.getLogs>>) ?? [];
    const users =
      (syncValues.get("users") as Awaited<ReturnType<typeof userRepository.getUsers>>) ?? [];

    mutate((db) => {
      if (syncValues.has("school") && school) db.school = school;
      if (syncValues.has("settings") && settings) db.settings = settings;
      if (syncValues.has("classes")) db.classes = classes;
      if (syncValues.has("sections")) db.sections = sections;
      if (syncValues.has("subjects")) db.subjects = subjects;
      if (syncValues.has("teachers")) db.teachers = teachers;
      if (syncValues.has("assignments")) db.assignments = assignments;
      if (syncValues.has("guardians")) db.guardians = guardians;
      if (syncValues.has("students")) db.students = students;
      if (syncValues.has("attendanceSessions")) db.attendanceSessions = attendanceSessions;
      if (syncValues.has("attendanceRecords")) db.attendanceRecords = attendanceRecords;
      if (syncValues.has("schemes")) db.schemes = schemes;
      if (syncValues.has("components")) db.components = components;
      if (syncValues.has("submissions")) db.submissions = submissions;
      if (syncValues.has("scores")) db.scores = scores;
      if (syncValues.has("results")) db.results = resultsData;
      if (syncValues.has("applications")) db.applications = applications;
      if (syncValues.has("promotions")) db.promotions = promotions;
      if (syncValues.has("timetables")) db.timetables = timetables;
      if (syncValues.has("examinations")) {
        db.exams = exams.map((p) => ({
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
        }));
      }
      if (syncValues.has("notifications")) db.notifications = notifications;
      if (syncValues.has("auditLogs")) db.auditLogs = auditLogs;
      if (syncValues.has("users")) db.users = users;
    });

    const succeeded = modules.filter((module) => module.status === "succeeded").length;
    const failed = modules.length - succeeded;
    return { schoolId: targetSchoolId, succeeded, failed, modules };
  } catch (err) {
    console.error("Failed to sync core data from Supabase:", err);
    throw err instanceof Error ? err : new Error("Failed to synchronize school records.");
  }
}
