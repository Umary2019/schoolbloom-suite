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

/**
 * Synchronizes core modules, attendance, assessments, scores, results, admissions,
 * promotions, notifications, audit logs, and users from Supabase into the active reactive store.
 */
export async function syncCoreDataFromSupabase(schoolId?: string): Promise<void> {
  const activeSchool = authService.getActiveSchool();
  const targetSchoolId = schoolId || activeSchool?.id;
  if (!targetSchoolId) return;

  try {
    const [
      school,
      settings,
      classes,
      sections,
      subjects,
      teachers,
      assignments,
      guardians,
      students,
      attendanceSessions,
      attendanceRecords,
      schemes,
      components,
      submissions,
      scores,
      results,
      applications,
      promotions,
      timetables,
      exams,
      notifications,
      auditLogs,
      users,
    ] = await Promise.all([
      schoolRepository.getSchool().catch(() => null),
      schoolRepository.getSettings().catch(() => null),
      classRepository.getClasses().catch(() => []),
      classRepository.getSections().catch(() => []),
      subjectRepository.getSubjects().catch(() => []),
      teacherRepository.getTeachers().catch(() => []),
      assignmentRepository.getAssignments().catch(() => []),
      guardianRepository.getGuardians().catch(() => []),
      studentRepository.getStudents().catch(() => []),
      attendanceRepository.getSessions().catch(() => []),
      attendanceRepository.getRecords().catch(() => []),
      assessmentRepository.getSchemes().catch(() => []),
      assessmentRepository.getComponents().catch(() => []),
      scoreRepository.getSubmissions().catch(() => []),
      scoreRepository.getScores().catch(() => []),
      resultRepository.getResults().catch(() => []),
      admissionRepository.getApplications().catch(() => []),
      promotionRepository.getPromotions().catch(() => []),
      timetableRepository.getSlots().catch(() => []),
      examinationRepository.getPapers().catch(() => []),
      notificationRepository.getNotifications().catch(() => []),
      auditLogRepository.getLogs().catch(() => []),
      userRepository.getUsers().catch(() => []),
    ]);

    mutate((db) => {
      if (school) db.school = school;
      if (settings) db.settings = settings;
      if (classes) db.classes = classes;
      if (sections) db.sections = sections;
      if (subjects) db.subjects = subjects;
      if (teachers) db.teachers = teachers;
      if (assignments) db.assignments = assignments;
      if (guardians) db.guardians = guardians;
      if (students) db.students = students;
      if (attendanceSessions) db.attendanceSessions = attendanceSessions;
      if (attendanceRecords) db.attendanceRecords = attendanceRecords;
      if (schemes && schemes.length > 0) db.schemes = schemes;
      if (components && components.length > 0) db.components = components;
      if (submissions) db.submissions = submissions;
      if (scores) db.scores = scores;
      if (results) db.results = results;
      if (applications) db.applications = applications;
      if (promotions) db.promotions = promotions;
      if (timetables) db.timetables = timetables;
      if (exams) {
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
      if (notifications) db.notifications = notifications;
      if (auditLogs) db.auditLogs = auditLogs;
      if (users && users.length > 0) db.users = users;
    });
  } catch (err) {
    console.error("Failed to sync core data from Supabase:", err);
  }
}
