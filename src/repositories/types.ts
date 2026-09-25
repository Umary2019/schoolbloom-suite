import type {
  AcademicSession,
  AppNotification,
  AssessmentComponent,
  AssessmentScheme,
  AttendanceRecord,
  AttendanceSession,
  AuditLog,
  ClassSection,
  ID,
  Guardian,
  ReportCard,
  School,
  SchoolClass,
  Score,
  ScoreSubmission,
  Settings,
  Student,
  Subject,
  Teacher,
  TeacherAssignment,
  Term,
  TermResult,
  User,
} from "@/types";

export interface SchoolRepository {
  getSchool(): Promise<School>;
  updateSchool(data: Partial<School>): Promise<void>;
  getSettings(): Promise<Settings>;
  updateSettings(data: Partial<Settings>): Promise<void>;
}

export interface GuardianRepository {
  getGuardians(): Promise<Guardian[]>;
  getGuardian(id: ID): Promise<Guardian | undefined>;
  createGuardian(data: Omit<Guardian, "id">): Promise<ID>;
  updateGuardian(id: ID, data: Partial<Guardian>): Promise<void>;
  linkGuardian(studentId: ID, guardianId: ID, isPrimary?: boolean): Promise<void>;
}

export interface StudentEnrollmentHistoryItem {
  id: string;
  sectionName: string;
  className: string;
  sessionName: string;
  startDate: string;
  endDate?: string;
  status: string;
}

export interface StudentRepository {
  getStudents(): Promise<Student[]>;
  getStudent(id: ID): Promise<Student | undefined>;
  getEnrollmentHistory(studentId: ID): Promise<StudentEnrollmentHistoryItem[]>;
  createStudent(data: Omit<Student, "id" | "admissionNo"> & { admissionNo?: string }): Promise<ID>;
  updateStudent(id: ID, data: Partial<Student>): Promise<void>;
  archiveStudent(id: ID): Promise<void>;
}

export type { ID } from "@/types";

export interface TeacherRepository {
  getTeachers(): Promise<Teacher[]>;
  getTeacher(id: ID): Promise<Teacher | undefined>;
  createTeacher(data: Omit<Teacher, "id" | "staffNo"> & { staffNo?: string }): Promise<ID>;
  updateTeacher(id: ID, data: Partial<Teacher>): Promise<void>;
  deleteTeacher(id: ID): Promise<void>;
}

export interface ClassRepository {
  getClasses(): Promise<SchoolClass[]>;
  getSections(): Promise<ClassSection[]>;
  getClass(id: ID): Promise<SchoolClass | undefined>;
  getSection(id: ID): Promise<ClassSection | undefined>;
  createClass(data: Omit<SchoolClass, "id">): Promise<ID>;
  createSection(data: Omit<ClassSection, "id">): Promise<ID>;
  updateSection(id: ID, data: Partial<ClassSection>): Promise<void>;
}

export interface SubjectRepository {
  getSubjects(): Promise<Subject[]>;
  getSubject(id: ID): Promise<Subject | undefined>;
  createSubject(data: Omit<Subject, "id">): Promise<ID>;
  updateSubject(id: ID, data: Partial<Subject>): Promise<void>;
  deleteSubject(id: ID): Promise<void>;
}

export interface AssignmentRepository {
  getAssignments(): Promise<TeacherAssignment[]>;
  assign(data: Omit<TeacherAssignment, "id">): Promise<ID>;
  unassign(id: ID): Promise<void>;
}

export interface AttendanceRepository {
  getSessions(): Promise<AttendanceSession[]>;
  getRecords(sessionId?: ID): Promise<AttendanceRecord[]>;
  saveSession(
    session: Omit<AttendanceSession, "id">,
    records: Omit<AttendanceRecord, "id" | "sessionId">[],
  ): Promise<ID>;
}

export interface AssessmentRepository {
  getSchemes(): Promise<AssessmentScheme[]>;
  getComponents(schemeId?: ID): Promise<AssessmentComponent[]>;
  saveScheme(scheme: AssessmentScheme): Promise<void>;
}

export interface ScoreRepository {
  getSubmissions(): Promise<ScoreSubmission[]>;
  getScores(submissionId: ID): Promise<Score[]>;
  saveScores(submission: ScoreSubmission, scores: Score[]): Promise<void>;
}

export interface ResultRepository {
  getResults(): Promise<TermResult[]>;
  getResult(id: ID): Promise<TermResult | undefined>;
  saveResult(result: TermResult): Promise<void>;
  updateStatus(id: ID, status: TermResult["status"]): Promise<void>;
}

export interface ReportCardRepository {
  getReportCards(): Promise<ReportCard[]>;
  getReportCard(studentId: ID, termId: ID): Promise<ReportCard | undefined>;
  saveReportCard(card: ReportCard): Promise<void>;
}

export interface NotificationRepository {
  getNotifications(): Promise<AppNotification[]>;
  markAsRead(id: ID): Promise<void>;
  createNotification(data: Omit<AppNotification, "id" | "createdAt">): Promise<ID>;
}

export interface UserRepository {
  getUsers(): Promise<User[]>;
  getUser(id: ID): Promise<User | undefined>;
  createUser(data: Omit<User, "id">): Promise<ID>;
  updateUser(id: ID, data: Partial<User>): Promise<void>;
}

export interface AuditLogRepository {
  getLogs(): Promise<AuditLog[]>;
  record(log: Omit<AuditLog, "id" | "date">): Promise<void>;
}
