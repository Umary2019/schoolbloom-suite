/**
 * Central repository exports.
 * Core modules (1-7) are backed by Supabase with fallback to Mock repository for demo mode.
 * Unmigrated modules (Attendance, Assessments, Scores, Results, Reports, etc.) remain on Mock.
 */
import { authService } from "@/services/authService";
import type {
  AdmissionRepository,
  AssessmentRepository,
  AssignmentRepository,
  AttendanceRepository,
  ClassRepository,
  GuardianRepository,
  ID,
  ReportCardRepository,
  SchoolRepository,
  StudentRepository,
  ScoreRepository,
  ResultRepository,
  SubjectRepository,
  TeacherRepository,
} from "./types";

import {
  MockAdmissionRepository,
  SupabaseAdmissionRepository,
  mockAdmissionRepository,
  supabaseAdmissionRepository,
} from "./AdmissionRepository";

import { MockAssessmentRepository, SupabaseAssessmentRepository } from "./AssessmentRepository";
import { MockAssignmentRepository, SupabaseAssignmentRepository } from "./AssignmentRepository";
import { MockAttendanceRepository, SupabaseAttendanceRepository } from "./AttendanceRepository";
import { MockAuditLogRepository } from "./AuditLogRepository";
import { MockClassRepository, SupabaseClassRepository } from "./ClassRepository";
import { MockGuardianRepository, SupabaseGuardianRepository } from "./GuardianRepository";
import { MockNotificationRepository } from "./NotificationRepository";
import { MockReportCardRepository, SupabaseReportCardRepository } from "./ReportCardRepository";
import { MockResultRepository, SupabaseResultRepository } from "./ResultRepository";
import { MockSchoolRepository, SupabaseSchoolRepository } from "./SchoolRepository";
import { MockScoreRepository, SupabaseScoreRepository } from "./ScoreRepository";
import { MockStudentRepository, SupabaseStudentRepository } from "./StudentRepository";
import { MockSubjectRepository, SupabaseSubjectRepository } from "./SubjectRepository";
import { MockTeacherRepository, SupabaseTeacherRepository } from "./TeacherRepository";
import { MockUserRepository } from "./UserRepository";

export * from "./types";
export * from "./AdmissionRepository";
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

export const mockAttendanceRepository = new MockAttendanceRepository();
export const supabaseAttendanceRepository = new SupabaseAttendanceRepository();

export const mockAssessmentRepository = new MockAssessmentRepository();
export const supabaseAssessmentRepository = new SupabaseAssessmentRepository();

export const mockScoreRepository = new MockScoreRepository();
export const supabaseScoreRepository = new SupabaseScoreRepository();

export const mockResultRepository = new MockResultRepository();
export const supabaseResultRepository = new SupabaseResultRepository();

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

class DelegatingAttendanceRepository implements AttendanceRepository {
  private get active(): AttendanceRepository {
    return authService.isDemoMode() ? mockAttendanceRepository : supabaseAttendanceRepository;
  }
  getSessions(filters?: Parameters<AttendanceRepository["getSessions"]>[0]) {
    return this.active.getSessions(filters);
  }
  getSession(id: ID) {
    return this.active.getSession(id);
  }
  createSession(data: Parameters<AttendanceRepository["createSession"]>[0]) {
    return this.active.createSession(data);
  }
  updateSession(id: ID, data: Parameters<AttendanceRepository["updateSession"]>[1]) {
    return this.active.updateSession(id, data);
  }
  getRecords(sessionId?: ID) {
    return this.active.getRecords(sessionId);
  }
  saveRecords(sessionId: ID, records: Parameters<AttendanceRepository["saveRecords"]>[1]) {
    return this.active.saveRecords(sessionId, records);
  }
  updateRecord(id: ID, data: Parameters<AttendanceRepository["updateRecord"]>[1]) {
    return this.active.updateRecord(id, data);
  }
  saveSession(
    session: Parameters<AttendanceRepository["saveSession"]>[0],
    records: Parameters<AttendanceRepository["saveSession"]>[1],
  ) {
    return this.active.saveSession(session, records);
  }
  getStudentAttendance(studentId: ID) {
    return this.active.getStudentAttendance(studentId);
  }
  getClassAttendance(classSectionId: ID) {
    return this.active.getClassAttendance(classSectionId);
  }
  getAttendanceReports(params: Parameters<AttendanceRepository["getAttendanceReports"]>[0]) {
    return this.active.getAttendanceReports(params);
  }
}

class DelegatingAssessmentRepository implements AssessmentRepository {
  private get active(): AssessmentRepository {
    return authService.isDemoMode() ? mockAssessmentRepository : supabaseAssessmentRepository;
  }
  getSchemes(schoolId?: ID) {
    return this.active.getSchemes(schoolId);
  }
  getScheme(id: ID) {
    return this.active.getScheme(id);
  }
  createScheme(data: Parameters<AssessmentRepository["createScheme"]>[0], schoolId?: ID) {
    return this.active.createScheme(data, schoolId);
  }
  updateScheme(id: ID, data: Parameters<AssessmentRepository["updateScheme"]>[1]) {
    return this.active.updateScheme(id, data);
  }
  archiveScheme(id: ID) {
    return this.active.archiveScheme(id);
  }
  saveScheme(scheme: Parameters<AssessmentRepository["saveScheme"]>[0]) {
    return this.active.saveScheme(scheme);
  }
  getComponents(schemeId?: ID) {
    return this.active.getComponents(schemeId);
  }
  getComponent(id: ID) {
    return this.active.getComponent(id);
  }
  addComponent(data: Parameters<AssessmentRepository["addComponent"]>[0]) {
    return this.active.addComponent(data);
  }
  updateComponent(id: ID, data: Parameters<AssessmentRepository["updateComponent"]>[1]) {
    return this.active.updateComponent(id, data);
  }
  deleteComponent(id: ID) {
    return this.active.deleteComponent(id);
  }
  reorder(id: ID, direction: Parameters<AssessmentRepository["reorder"]>[1]) {
    return this.active.reorder(id, direction);
  }
}

class DelegatingScoreRepository implements ScoreRepository {
  private get active(): ScoreRepository {
    return authService.isDemoMode() ? mockScoreRepository : supabaseScoreRepository;
  }
  getSubmissions(filters?: Parameters<ScoreRepository["getSubmissions"]>[0]) {
    return this.active.getSubmissions(filters);
  }
  getScores(submissionId?: ID) {
    return this.active.getScores(submissionId);
  }
  saveScores(
    paramsOrSubmission: Parameters<ScoreRepository["saveScores"]>[0],
    rowsOrScores: Parameters<ScoreRepository["saveScores"]>[1],
    options?: Parameters<ScoreRepository["saveScores"]>[2],
  ) {
    return this.active.saveScores(paramsOrSubmission, rowsOrScores, options);
  }
  setStatus(
    submissionId: ID,
    status: Parameters<ScoreRepository["setStatus"]>[1],
    reason?: string,
  ) {
    return this.active.setStatus(submissionId, status, reason);
  }
}

class DelegatingResultRepository implements ResultRepository {
  private get active(): ResultRepository {
    return authService.isDemoMode() ? mockResultRepository : supabaseResultRepository;
  }
  getResults(filter?: Parameters<ResultRepository["getResults"]>[0]) {
    return this.active.getResults(filter);
  }
  getResult(id: ID) {
    return this.active.getResult(id);
  }
  getClassResults(classSectionId: ID, termId: ID) {
    return this.active.getClassResults(classSectionId, termId);
  }
  getStudentResult(studentId: ID, termId: ID) {
    return this.active.getStudentResult(studentId, termId);
  }
  getStudentResults(studentId: ID) {
    return this.active.getStudentResults(studentId);
  }
  getSubjectResults(filters: Parameters<ResultRepository["getSubjectResults"]>[0]) {
    return this.active.getSubjectResults(filters);
  }
  calculateResults(classSectionId: ID, termId: ID) {
    return this.active.calculateResults(classSectionId, termId);
  }
  saveResult(result: Parameters<ResultRepository["saveResult"]>[0]) {
    return this.active.saveResult(result);
  }
  updateStatus(id: ID, status: Parameters<ResultRepository["updateStatus"]>[1], reason?: string) {
    return this.active.updateStatus(id, status, reason);
  }
  setClassStatus(
    classSectionId: ID,
    termId: ID,
    status: Parameters<ResultRepository["setClassStatus"]>[2],
    reason?: string,
  ) {
    return this.active.setClassStatus(classSectionId, termId, status, reason);
  }
  saveResultComment(
    termResultId: ID,
    role: Parameters<ResultRepository["saveResultComment"]>[1],
    comment: string,
  ) {
    return this.active.saveResultComment(termResultId, role, comment);
  }
  getResultComments(termResultId: ID) {
    return this.active.getResultComments(termResultId);
  }
}

class DelegatingReportCardRepository implements ReportCardRepository {
  private get active(): ReportCardRepository {
    return authService.isDemoMode() ? mockReportCardRepository : supabaseReportCardRepository;
  }
  getReportCards(filters?: Parameters<ReportCardRepository["getReportCards"]>[0]) {
    return this.active.getReportCards(filters);
  }
  getReportCard(idOrStudentId: ID, termId?: ID) {
    return this.active.getReportCard(idOrStudentId, termId);
  }
  getStudentReportCards(studentId: ID) {
    return this.active.getStudentReportCards(studentId);
  }
  getTermReportCard(studentEnrollmentId: ID, termId: ID) {
    return this.active.getTermReportCard(studentEnrollmentId, termId);
  }
  createReportCard(card: Parameters<ReportCardRepository["createReportCard"]>[0]) {
    return this.active.createReportCard(card);
  }
  updateReportCard(card: Parameters<ReportCardRepository["updateReportCard"]>[0]) {
    return this.active.updateReportCard(card);
  }
  publishReportCard(id: ID) {
    return this.active.publishReportCard(id);
  }
  archiveReportCard(id: ID) {
    return this.active.archiveReportCard(id);
  }
  saveReportCard(card: Parameters<ReportCardRepository["saveReportCard"]>[0]) {
    return this.active.saveReportCard(card);
  }
}

class DelegatingAdmissionRepository implements AdmissionRepository {
  private get active(): AdmissionRepository {
    return authService.isDemoMode() ? mockAdmissionRepository : supabaseAdmissionRepository;
  }
  getApplications(filter?: Parameters<AdmissionRepository["getApplications"]>[0]) {
    return this.active.getApplications(filter);
  }
  getApplication(id: ID) {
    return this.active.getApplication(id);
  }
  createApplication(data: Parameters<AdmissionRepository["createApplication"]>[0]) {
    return this.active.createApplication(data);
  }
  updateApplication(id: ID, data: Parameters<AdmissionRepository["updateApplication"]>[1]) {
    return this.active.updateApplication(id, data);
  }
  submitApplication(id: ID) {
    return this.active.submitApplication(id);
  }
  decideApplication(
    id: ID,
    status: Parameters<AdmissionRepository["decideApplication"]>[1],
    reviewNotes?: string,
    rejectionReason?: string,
  ) {
    return this.active.decideApplication(id, status, reviewNotes, rejectionReason);
  }
  enrollApplicant(
    id: ID,
    classSectionId: ID,
    options?: Parameters<AdmissionRepository["enrollApplicant"]>[2],
  ) {
    return this.active.enrollApplicant(id, classSectionId, options);
  }
  deleteApplication(id: ID) {
    return this.active.deleteApplication(id);
  }
  getStats(filter?: Parameters<AdmissionRepository["getStats"]>[0]) {
    return this.active.getStats(filter);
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
export const attendanceRepository = new DelegatingAttendanceRepository();
export const assessmentRepository = new DelegatingAssessmentRepository();
export const scoreRepository = new DelegatingScoreRepository();
export const resultRepository = new DelegatingResultRepository();
export const reportCardRepository = new DelegatingReportCardRepository();
export const admissionRepository = new DelegatingAdmissionRepository();

// Non-migrated modules remain on Mock repositories
export const mockReportCardRepository = new MockReportCardRepository();
export const supabaseReportCardRepository = new SupabaseReportCardRepository();
export const notificationRepository = new MockNotificationRepository();
export const userRepository = new MockUserRepository();
export const auditLogRepository = new MockAuditLogRepository();
