/**
 * Central repository exports.
 * Core modules (1-7) are backed by Supabase with fallback to Mock repository for demo mode.
 * Unmigrated modules (Attendance, Assessments, Scores, Results, Reports, etc.) remain on Mock.
 */
import { authService } from "@/services/authService";
import type {
  AssignmentRepository,
  ClassRepository,
  GuardianRepository,
  ID,
  SchoolRepository,
  StudentRepository,
  SubjectRepository,
  TeacherRepository,
} from "./types";

import { MockAssessmentRepository } from "./AssessmentRepository";
import { MockAssignmentRepository, SupabaseAssignmentRepository } from "./AssignmentRepository";
import { MockAttendanceRepository } from "./AttendanceRepository";
import { MockAuditLogRepository } from "./AuditLogRepository";
import { MockClassRepository, SupabaseClassRepository } from "./ClassRepository";
import { MockGuardianRepository, SupabaseGuardianRepository } from "./GuardianRepository";
import { MockNotificationRepository } from "./NotificationRepository";
import { MockReportCardRepository } from "./ReportCardRepository";
import { MockResultRepository } from "./ResultRepository";
import { MockSchoolRepository, SupabaseSchoolRepository } from "./SchoolRepository";
import { MockScoreRepository } from "./ScoreRepository";
import { MockStudentRepository, SupabaseStudentRepository } from "./StudentRepository";
import { MockSubjectRepository, SupabaseSubjectRepository } from "./SubjectRepository";
import { MockTeacherRepository, SupabaseTeacherRepository } from "./TeacherRepository";
import { MockUserRepository } from "./UserRepository";

export * from "./types";
export * from "./SchoolRepository";
export * from "./GuardianRepository";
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

// Specific instances
export const mockSchoolRepository = new MockSchoolRepository();
export const supabaseSchoolRepository = new SupabaseSchoolRepository();

export const mockGuardianRepository = new MockGuardianRepository();
export const supabaseGuardianRepository = new SupabaseGuardianRepository();

export const mockStudentRepository = new MockStudentRepository();
export const supabaseStudentRepository = new SupabaseStudentRepository();

export const mockClassRepository = new MockClassRepository();
export const supabaseClassRepository = new SupabaseClassRepository();

export const mockSubjectRepository = new MockSubjectRepository();
export const supabaseSubjectRepository = new SupabaseSubjectRepository();

export const mockTeacherRepository = new MockTeacherRepository();
export const supabaseTeacherRepository = new SupabaseTeacherRepository();

export const mockAssignmentRepository = new MockAssignmentRepository();
export const supabaseAssignmentRepository = new SupabaseAssignmentRepository();

// Delegating active singletons (delegates to Supabase in authenticated mode, Mock in demo mode)
class DelegatingSchoolRepository implements SchoolRepository {
  private get active(): SchoolRepository {
    return authService.isDemoMode() ? mockSchoolRepository : supabaseSchoolRepository;
  }
  getSchool() {
    return this.active.getSchool();
  }
  updateSchool(data: Parameters<SchoolRepository["updateSchool"]>[0]) {
    return this.active.updateSchool(data);
  }
  getSettings() {
    return this.active.getSettings();
  }
  updateSettings(data: Parameters<SchoolRepository["updateSettings"]>[0]) {
    return this.active.updateSettings(data);
  }
}

class DelegatingGuardianRepository implements GuardianRepository {
  private get active(): GuardianRepository {
    return authService.isDemoMode() ? mockGuardianRepository : supabaseGuardianRepository;
  }
  getGuardians() {
    return this.active.getGuardians();
  }
  getGuardian(id: ID) {
    return this.active.getGuardian(id);
  }
  createGuardian(data: Parameters<GuardianRepository["createGuardian"]>[0]) {
    return this.active.createGuardian(data);
  }
  updateGuardian(id: ID, data: Parameters<GuardianRepository["updateGuardian"]>[1]) {
    return this.active.updateGuardian(id, data);
  }
  linkGuardian(studentId: ID, guardianId: ID, isPrimary?: boolean) {
    return this.active.linkGuardian(studentId, guardianId, isPrimary);
  }
}

class DelegatingStudentRepository implements StudentRepository {
  private get active(): StudentRepository {
    return authService.isDemoMode() ? mockStudentRepository : supabaseStudentRepository;
  }
  getStudents() {
    return this.active.getStudents();
  }
  getStudent(id: ID) {
    return this.active.getStudent(id);
  }
  getEnrollmentHistory(studentId: ID) {
    return this.active.getEnrollmentHistory(studentId);
  }
  createStudent(data: Parameters<StudentRepository["createStudent"]>[0]) {
    return this.active.createStudent(data);
  }
  updateStudent(id: ID, data: Parameters<StudentRepository["updateStudent"]>[1]) {
    return this.active.updateStudent(id, data);
  }
  archiveStudent(id: ID) {
    return this.active.archiveStudent(id);
  }
}

class DelegatingClassRepository implements ClassRepository {
  private get active(): ClassRepository {
    return authService.isDemoMode() ? mockClassRepository : supabaseClassRepository;
  }
  getClasses() {
    return this.active.getClasses();
  }
  getSections() {
    return this.active.getSections();
  }
  getClass(id: ID) {
    return this.active.getClass(id);
  }
  getSection(id: ID) {
    return this.active.getSection(id);
  }
  createClass(data: Parameters<ClassRepository["createClass"]>[0]) {
    return this.active.createClass(data);
  }
  createSection(data: Parameters<ClassRepository["createSection"]>[0]) {
    return this.active.createSection(data);
  }
  updateSection(id: ID, data: Parameters<ClassRepository["updateSection"]>[1]) {
    return this.active.updateSection(id, data);
  }
}

class DelegatingSubjectRepository implements SubjectRepository {
  private get active(): SubjectRepository {
    return authService.isDemoMode() ? mockSubjectRepository : supabaseSubjectRepository;
  }
  getSubjects() {
    return this.active.getSubjects();
  }
  getSubject(id: ID) {
    return this.active.getSubject(id);
  }
  createSubject(data: Parameters<SubjectRepository["createSubject"]>[0]) {
    return this.active.createSubject(data);
  }
  updateSubject(id: ID, data: Parameters<SubjectRepository["updateSubject"]>[1]) {
    return this.active.updateSubject(id, data);
  }
  deleteSubject(id: ID) {
    return this.active.deleteSubject(id);
  }
}

class DelegatingTeacherRepository implements TeacherRepository {
  private get active(): TeacherRepository {
    return authService.isDemoMode() ? mockTeacherRepository : supabaseTeacherRepository;
  }
  getTeachers() {
    return this.active.getTeachers();
  }
  getTeacher(id: ID) {
    return this.active.getTeacher(id);
  }
  createTeacher(data: Parameters<TeacherRepository["createTeacher"]>[0]) {
    return this.active.createTeacher(data);
  }
  updateTeacher(id: ID, data: Parameters<TeacherRepository["updateTeacher"]>[1]) {
    return this.active.updateTeacher(id, data);
  }
  deleteTeacher(id: ID) {
    return this.active.deleteTeacher(id);
  }
}

class DelegatingAssignmentRepository implements AssignmentRepository {
  private get active(): AssignmentRepository {
    return authService.isDemoMode() ? mockAssignmentRepository : supabaseAssignmentRepository;
  }
  getAssignments() {
    return this.active.getAssignments();
  }
  assign(data: Parameters<AssignmentRepository["assign"]>[0]) {
    return this.active.assign(data);
  }
  unassign(id: ID) {
    return this.active.unassign(id);
  }
}

// Export active singletons
export const schoolRepository = new DelegatingSchoolRepository();
export const guardianRepository = new DelegatingGuardianRepository();
export const studentRepository = new DelegatingStudentRepository();
export const classRepository = new DelegatingClassRepository();
export const subjectRepository = new DelegatingSubjectRepository();
export const teacherRepository = new DelegatingTeacherRepository();
export const assignmentRepository = new DelegatingAssignmentRepository();

// Non-migrated modules remain on Mock repositories
export const attendanceRepository = new MockAttendanceRepository();
export const assessmentRepository = new MockAssessmentRepository();
export const scoreRepository = new MockScoreRepository();
export const resultRepository = new MockResultRepository();
export const reportCardRepository = new MockReportCardRepository();
export const notificationRepository = new MockNotificationRepository();
export const userRepository = new MockUserRepository();
export const auditLogRepository = new MockAuditLogRepository();
