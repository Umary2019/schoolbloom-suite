import type {
  AcademicSession,
  AdmissionApplication,
  AdmissionApplicationStatus,
  AppNotification,
  AssessmentComponent,
  AssessmentScheme,
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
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
  SubmissionStatus,
  Subject,
  SubjectResult,
  Teacher,
  TeacherAssignment,
  Term,
  TermResult,
  ResultStatus,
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

export interface AdmissionFilter {
  status?: AdmissionApplicationStatus;
  classId?: ID;
  sessionId?: ID;
  termId?: ID;
  search?: string;
}

export interface AdmissionStats {
  total: number;
  draft: number;
  submitted: number;
  underReview: number;
  approved: number;
  rejected: number;
  enrolled: number;
}

export interface AdmissionRepository {
  getApplications(filter?: AdmissionFilter): Promise<AdmissionApplication[]>;
  getApplication(id: ID): Promise<AdmissionApplication | undefined>;
  createApplication(
    data: Omit<AdmissionApplication, "id" | "applicationNo" | "appliedDate" | "status"> & {
      status?: AdmissionApplicationStatus;
      applicationNo?: string;
      appliedDate?: string;
    },
  ): Promise<AdmissionApplication>;
  updateApplication(id: ID, data: Partial<AdmissionApplication>): Promise<void>;
  submitApplication(id: ID): Promise<void>;
  decideApplication(
    id: ID,
    status: "approved" | "rejected" | "under_review",
    reviewNotes?: string,
    rejectionReason?: string,
  ): Promise<void>;
  enrollApplicant(
    id: ID,
    classSectionId: ID,
    options?: {
      academicSessionId?: ID;
      academicTermId?: ID;
      admissionNumber?: string;
    },
  ): Promise<ID>;
  deleteApplication(id: ID): Promise<void>;
  getStats(filter?: { sessionId?: ID; termId?: ID }): Promise<AdmissionStats>;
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

export interface StudentAttendanceSummary {
  records: (AttendanceRecord & { date: string; mode: "daily" | "period" })[];
  percentage: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  total: number;
}

export interface ClassAttendanceSummary {
  percentage: number;
  days: {
    date: string;
    present: number;
    absent: number;
    late: number;
    total: number;
    percentage: number;
  }[];
  records: AttendanceRecord[];
}

export interface AttendanceReportFilter {
  date?: string;
  termId?: ID;
  classSectionId?: ID;
  studentId?: ID;
  status?: AttendanceStatus;
}

export interface AttendanceReportData {
  dailySummary: {
    date: string;
    present: number;
    absent: number;
    late: number;
    excused: number;
    total: number;
    percentage: number;
  };
  classBreakdowns: {
    id: ID;
    name: string;
    percentage: number;
    recordedDays: number;
  }[];
  studentBreakdowns: {
    id: ID;
    name: string;
    admissionNo: string;
    percentage: number;
    present: number;
    absent: number;
    late: number;
    excused: number;
    total: number;
  }[];
}

export interface AttendanceRepository {
  getSessions(filters?: {
    classSectionId?: ID;
    date?: string;
    mode?: "daily" | "period";
    termId?: ID;
  }): Promise<AttendanceSession[]>;
  getSession(id: ID): Promise<AttendanceSession | undefined>;
  createSession(data: Omit<AttendanceSession, "id">): Promise<ID>;
  updateSession(id: ID, data: Partial<AttendanceSession>): Promise<void>;
  getRecords(sessionId?: ID): Promise<AttendanceRecord[]>;
  saveRecords(
    sessionId: ID,
    records: { studentId: ID; status: AttendanceStatus; note?: string }[],
  ): Promise<void>;
  updateRecord(id: ID, data: Partial<AttendanceRecord>): Promise<void>;
  saveSession(
    session: Omit<AttendanceSession, "id">,
    records: Omit<AttendanceRecord, "id" | "sessionId">[],
  ): Promise<ID>;
  getStudentAttendance(studentId: ID): Promise<StudentAttendanceSummary>;
  getClassAttendance(classSectionId: ID): Promise<ClassAttendanceSummary>;
  getAttendanceReports(params: AttendanceReportFilter): Promise<AttendanceReportData>;
}

export interface AssessmentRepository {
  getSchemes(schoolId?: ID): Promise<AssessmentScheme[]>;
  getScheme(id: ID): Promise<AssessmentScheme | undefined>;
  createScheme(data: Omit<AssessmentScheme, "id">, schoolId?: ID): Promise<ID>;
  updateScheme(id: ID, data: Partial<AssessmentScheme>): Promise<void>;
  archiveScheme(id: ID): Promise<void>;
  saveScheme(scheme: AssessmentScheme): Promise<void>;
  getComponents(schemeId?: ID): Promise<AssessmentComponent[]>;
  getComponent(id: ID): Promise<AssessmentComponent | undefined>;
  addComponent(data: Omit<AssessmentComponent, "id">): Promise<ID>;
  updateComponent(id: ID, data: Partial<AssessmentComponent>): Promise<void>;
  deleteComponent(id: ID): Promise<void>;
  reorder(id: ID, direction: "up" | "down"): Promise<void>;
}

export interface ScoreRepository {
  getSubmissions(filters?: {
    teacherId?: ID;
    classSectionId?: ID;
    termId?: ID;
    subjectId?: ID;
    status?: SubmissionStatus;
  }): Promise<ScoreSubmission[]>;
  getScores(submissionId?: ID): Promise<Score[]>;
  saveScores(
    paramsOrSubmission:
      { classSectionId: ID; subjectId: ID; termId: ID; teacherId?: ID } | ScoreSubmission,
    rowsOrScores: { studentId: ID; values: Record<ID, number | null> }[] | Score[],
    options?: { status?: SubmissionStatus; comment?: string; enteredBy?: ID },
  ): Promise<void>;
  setStatus(submissionId: ID, status: SubmissionStatus, reason?: string): Promise<void>;
}

export interface ResultRepository {
  getResults(filter?: {
    termId?: ID;
    classSectionId?: ID;
    status?: ResultStatus;
    studentId?: ID;
  }): Promise<TermResult[]>;
  getResult(id: ID): Promise<TermResult | undefined>;
  getClassResults(classSectionId: ID, termId: ID): Promise<TermResult[]>;
  getStudentResult(studentId: ID, termId: ID): Promise<TermResult | undefined>;
  getStudentResults(studentId: ID): Promise<TermResult[]>;
  getSubjectResults(filters: {
    studentId?: ID;
    termId?: ID;
    subjectId?: ID;
    classSectionId?: ID;
  }): Promise<SubjectResult[]>;
  calculateResults(classSectionId: ID, termId: ID): Promise<TermResult[]>;
  saveResult(result: TermResult): Promise<void>;
  updateStatus(id: ID, status: ResultStatus, reason?: string): Promise<void>;
  setClassStatus(
    classSectionId: ID,
    termId: ID,
    status: ResultStatus,
    reason?: string,
  ): Promise<void>;
  saveResultComment(
    termResultId: ID,
    role: "TEACHER" | "FORM_MASTER" | "PRINCIPAL" | "EXAM_OFFICER",
    comment: string,
  ): Promise<void>;
  getResultComments(termResultId: ID): Promise<
    {
      id: ID;
      termResultId: ID;
      authorId: ID;
      authorRole: string;
      comment: string;
      createdAt: string;
    }[]
  >;
}

export interface ReportCardRepository {
  getReportCards(filters?: {
    schoolId?: ID;
    studentId?: ID;
    termId?: ID;
    classSectionId?: ID;
    status?: string;
  }): Promise<ReportCard[]>;
  getReportCard(idOrStudentId: ID, termId?: ID): Promise<ReportCard | undefined>;
  getStudentReportCards(studentId: ID): Promise<ReportCard[]>;
  getTermReportCard(studentEnrollmentId: ID, termId: ID): Promise<ReportCard | undefined>;
  createReportCard(card: ReportCard): Promise<ReportCard>;
  updateReportCard(card: ReportCard): Promise<void>;
  publishReportCard(id: ID): Promise<void>;
  archiveReportCard(id: ID): Promise<void>;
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
