/**
 * Central repository exports.
 * Currently backed by Mock repositories using local reactive storage.
 * Ready to switch to Supabase repositories when database tables are created.
 */
import { MockAssessmentRepository } from "./AssessmentRepository";
import { MockAssignmentRepository } from "./AssignmentRepository";
import { MockAttendanceRepository } from "./AttendanceRepository";
import { MockAuditLogRepository } from "./AuditLogRepository";
import { MockClassRepository } from "./ClassRepository";
import { MockNotificationRepository } from "./NotificationRepository";
import { MockReportCardRepository } from "./ReportCardRepository";
import { MockResultRepository } from "./ResultRepository";
import { MockScoreRepository } from "./ScoreRepository";
import { MockStudentRepository } from "./StudentRepository";
import { MockSubjectRepository } from "./SubjectRepository";
import { MockTeacherRepository } from "./TeacherRepository";
import { MockUserRepository } from "./UserRepository";

export * from "./types";
export * from "./StudentRepository";
export * from "./TeacherRepository";
export * from "./ClassRepository";
export * from "./SubjectRepository";
export * from "./AssignmentRepository";
export * from "./AttendanceRepository";
export * from "./AssessmentRepository";
export * from "./ScoreRepository";
export * from "./ResultRepository";
export * from "./ReportCardRepository";
export * from "./NotificationRepository";
export * from "./UserRepository";
export * from "./AuditLogRepository";

// Default active repository singletons
export const studentRepository = new MockStudentRepository();
export const teacherRepository = new MockTeacherRepository();
export const classRepository = new MockClassRepository();
export const subjectRepository = new MockSubjectRepository();
export const assignmentRepository = new MockAssignmentRepository();
export const attendanceRepository = new MockAttendanceRepository();
export const assessmentRepository = new MockAssessmentRepository();
export const scoreRepository = new MockScoreRepository();
export const resultRepository = new MockResultRepository();
export const reportCardRepository = new MockReportCardRepository();
export const notificationRepository = new MockNotificationRepository();
export const userRepository = new MockUserRepository();
export const auditLogRepository = new MockAuditLogRepository();
