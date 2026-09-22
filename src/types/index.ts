/**
 * Domain models for the School Management System.
 * These shapes are intentionally aligned with a future relational (PostgreSQL)
 * backend: every entity has a stable `id` and references others by id.
 */

export type ID = string;

export type Role =
  | "administrator"
  | "principal"
  | "exam_officer"
  | "teacher"
  | "form_master"
  | "parent"
  | "student";

export const ROLE_LABELS: Record<Role, string> = {
  administrator: "Administrator",
  principal: "Principal",
  exam_officer: "Examination Officer",
  teacher: "Teacher",
  form_master: "Form Master",
  parent: "Parent",
  student: "Student",
};

export interface School {
  id: ID;
  name: string;
  code: string;
  address: string;
  phone: string;
  email: string;
  motto: string;
  logoText: string;
}

export interface User {
  id: ID;
  name: string;
  email: string;
  role: Role;
  phone?: string | undefined;
  status: "active" | "suspended";
  /** Linked domain record (teacher.id, guardian.id or student.id) */
  linkedId?: ID | undefined;
  lastLogin?: string | undefined;
}

export type Gender = "Male" | "Female";
export type StudentStatus = "active" | "withdrawn" | "graduated";

export interface Student {
  id: ID;
  admissionNo: string;
  firstName: string;
  lastName: string;
  otherName?: string | undefined;
  gender: Gender;
  dateOfBirth: string;
  admissionDate: string;
  classSectionId: ID;
  guardianId: ID;
  status: StudentStatus;
  photoUrl?: string | undefined;
  address?: string | undefined;
}

export interface Guardian {
  id: ID;
  name: string;
  phone: string;
  email: string;
  relationship: "Father" | "Mother" | "Uncle" | "Aunt" | "Guardian";
  occupation?: string | undefined;
  notificationPreference: "SMS" | "Email" | "Both";
  address?: string | undefined;
}

export interface Teacher {
  id: ID;
  staffNo: string;
  name: string;
  gender: Gender;
  qualification: string;
  phone: string;
  email: string;
  status: "active" | "inactive";
  employedOn: string;
}

export type ClassLevel = "JSS" | "SSS";

export interface SchoolClass {
  id: ID;
  name: string; // JSS 1
  level: ClassLevel;
  order: number;
}

export interface ClassSection {
  id: ID;
  classId: ID;
  name: string; // JSS 1A
  arm: string; // A / Science
  formMasterId?: ID | undefined;
  capacity: number;
}

export interface Subject {
  id: ID;
  code: string;
  name: string;
  compulsory: boolean;
  countsToOverall: boolean;
  countsToPosition: boolean;
  classIds: ID[];
}

export interface TeacherAssignment {
  id: ID;
  teacherId: ID;
  subjectId: ID;
  classSectionId: ID;
  termId: ID;
}

export interface AcademicSession {
  id: ID;
  name: string; // 2026/2027
  startDate: string;
  endDate: string;
  status: "open" | "closed" | "archived";
  current: boolean;
}

export interface Term {
  id: ID;
  sessionId: ID;
  name: "First Term" | "Second Term" | "Third Term";
  startDate: string;
  endDate: string;
  status: "open" | "closed" | "archived";
  current: boolean;
}

export interface AssessmentComponent {
  id: ID;
  schemeId: ID;
  name: string; // CA 1
  shortName: string;
  maxScore: number;
  order: number;
  isExam: boolean;
}

export interface AssessmentScheme {
  id: ID;
  name: string;
  description?: string | undefined;
  active: boolean;
}

export type AttendanceStatus =
  | "present"
  | "absent"
  | "late"
  | "excused"
  | "medical"
  | "authorized";

export const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  "present",
  "absent",
  "late",
  "excused",
  "medical",
  "authorized",
];

export interface AttendanceSession {
  id: ID;
  date: string; // yyyy-mm-dd
  classSectionId: ID;
  termId: ID;
  mode: "daily" | "period";
  subjectId?: ID | undefined;
  period?: number | undefined;
  status: "draft" | "submitted";
  markedBy?: ID | undefined;
  markedAt?: string | undefined;
}

export interface AttendanceRecord {
  id: ID;
  sessionId: ID;
  studentId: ID;
  status: AttendanceStatus;
  note?: string | undefined;
}

export type SubmissionStatus =
  | "draft"
  | "submitted"
  | "verified"
  | "rejected"
  | "locked"
  | "published";

/** One teacher's score sheet for a (class section, subject, term). */
export interface ScoreSubmission {
  id: ID;
  classSectionId: ID;
  subjectId: ID;
  termId: ID;
  teacherId: ID;
  status: SubmissionStatus;
  submittedAt?: string | undefined;
  reviewedAt?: string | undefined;
  rejectionReason?: string | undefined;
}

export interface Score {
  id: ID;
  submissionId: ID;
  studentId: ID;
  /** componentId -> score. Missing key means not yet entered. */
  values: Record<ID, number | null>;
  updatedAt: string;
}

export type ResultStatus =
  | "draft"
  | "calculated"
  | "under_review"
  | "approved"
  | "published"
  | "locked";

export interface SubjectResult {
  subjectId: ID;
  components: Record<ID, number | null>;
  caTotal: number;
  examScore: number;
  total: number;
  grade: string;
  remark: string;
  position: number | null;
  incomplete: boolean;
}

export interface TermResult {
  id: ID;
  studentId: ID;
  classSectionId: ID;
  termId: ID;
  subjects: SubjectResult[];
  totalScore: number;
  average: number;
  subjectCount: number;
  passed: number;
  failed: number;
  position: number | null;
  attendancePercentage: number;
  incomplete: boolean;
  status: ResultStatus;
  teacherComment?: string | undefined;
  formMasterComment?: string | undefined;
  principalComment?: string | undefined;
  calculatedAt?: string | undefined;
}

export interface ReportCard {
  id: ID;
  studentId: ID;
  termId: ID;
  classSectionId: ID;
  generatedAt: string;
  status: "generated" | "published";
}

export interface AppNotification {
  id: ID;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  audience: Role[];
  category: "result" | "attendance" | "score" | "system";
}

export interface AuditLog {
  id: ID;
  date: string;
  userId: ID;
  userName: string;
  action: string;
  entity: string;
  description: string;
  status: "success" | "failed";
  reason?: string | undefined;
  before?: unknown | undefined;
  after?: unknown | undefined;
}

export interface GradeBand {
  grade: string;
  min: number;
  max: number;
  remark: string;
}

export type RankingMethod = "competition" | "dense";

export interface Settings {
  gradeBands: GradeBand[];
  rankingMethod: RankingMethod;
  includeIncompleteInRanking: boolean;
  passMark: number;
  defaultAttendanceMode: "daily" | "period";
  allowedAttendanceStatuses: AttendanceStatus[];
  currentSessionId: ID;
  currentTermId: ID;
}

export interface Database {
  school: School;
  users: User[];
  students: Student[];
  guardians: Guardian[];
  teachers: Teacher[];
  classes: SchoolClass[];
  sections: ClassSection[];
  subjects: Subject[];
  assignments: TeacherAssignment[];
  sessions: AcademicSession[];
  terms: Term[];
  schemes: AssessmentScheme[];
  components: AssessmentComponent[];
  attendanceSessions: AttendanceSession[];
  attendanceRecords: AttendanceRecord[];
  submissions: ScoreSubmission[];
  scores: Score[];
  results: TermResult[];
  reportCards: ReportCard[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
  settings: Settings;
}
