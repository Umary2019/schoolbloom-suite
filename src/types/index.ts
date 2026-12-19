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
  | "student"
  | "accountant"
  | "librarian";

export type DatabaseRole =
  | "SUPER_ADMIN"
  | "SCHOOL_ADMIN"
  | "PRINCIPAL"
  | "EXAM_OFFICER"
  | "TEACHER"
  | "FORM_MASTER"
  | "PARENT"
  | "STUDENT"
  | "ACCOUNTANT"
  | "LIBRARIAN";

export const DATABASE_ROLES: readonly DatabaseRole[] = [
  "SUPER_ADMIN",
  "SCHOOL_ADMIN",
  "PRINCIPAL",
  "EXAM_OFFICER",
  "TEACHER",
  "FORM_MASTER",
  "PARENT",
  "STUDENT",
  "ACCOUNTANT",
  "LIBRARIAN",
] as const;

export function isDatabaseRole(value: unknown): value is DatabaseRole {
  return typeof value === "string" && DATABASE_ROLES.includes(value as DatabaseRole);
}

export const ROLE_LABELS: Record<Role, string> = {
  administrator: "Administrator",
  principal: "Principal",
  exam_officer: "Examination Officer",
  teacher: "Teacher",
  form_master: "Form Master",
  parent: "Parent",
  student: "Student",
  accountant: "Accountant / Bursar",
  librarian: "Librarian",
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
  serviceNumber?: string | undefined;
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
  schoolId?: ID | undefined;
  academicSessionId?: ID | undefined;
  termId?: ID | undefined;
  totalMarks?: number | undefined;
}

export type AttendanceStatus = "present" | "absent" | "late" | "excused" | "medical" | "authorized";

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
  "draft" | "submitted" | "verified" | "rejected" | "locked" | "published";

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
  | "locked"
  | "reopened"
  | "incomplete";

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

export interface ModuleFlags {
  admissions: boolean;
  promotion: boolean;
  timetable: boolean;
  exams: boolean;
  calendar: boolean;
  announcements: boolean;
  messages: boolean;
  discipline: boolean;
  health: boolean;
  library: boolean;
  inventory: boolean;
  transport: boolean;
  hostel: boolean;
  finance: boolean;
  staff: boolean;
  reports: boolean;
  import: boolean;
}

export interface Settings {
  gradeBands: GradeBand[];
  rankingMethod: RankingMethod;
  includeIncompleteInRanking: boolean;
  passMark: number;
  defaultAttendanceMode: "daily" | "period";
  allowedAttendanceStatuses: AttendanceStatus[];
  currentSessionId: ID;
  currentTermId: ID;
  moduleFlags: ModuleFlags;
}

export type AdmissionApplicationStatus =
  "draft" | "pending" | "under_review" | "approved" | "rejected" | "enrolled";

export interface AdmissionApplication {
  id: ID;
  schoolId?: ID | undefined;
  applicationNo: string;
  applicantFirstName: string;
  applicantLastName: string;
  applicantOtherName?: string | undefined;
  gender: Gender;
  dateOfBirth: string;
  targetClassId: ID;
  desiredSectionId?: ID | undefined;
  academicSessionId?: ID | undefined;
  academicTermId?: ID | undefined;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  guardianRelationship: "Father" | "Mother" | "Uncle" | "Aunt" | "Guardian";
  guardianAddress?: string | undefined;
  previousSchool?: string | undefined;
  entranceScore?: number | undefined;
  status: AdmissionApplicationStatus;
  appliedDate: string;
  reviewNotes?: string | undefined;
  rejectionReason?: string | undefined;
  decisionDate?: string | undefined;
  enrolledStudentId?: ID | undefined;
  enrolledEnrollmentId?: ID | undefined;
  enrolledAt?: string | undefined;
  createdAt?: string | undefined;
  updatedAt?: string | undefined;
}

export type PromotionAction =
  "promoted" | "repeated" | "not_promoted" | "graduated" | "withdrawn" | "transferred";

export interface PromotionRecord {
  id: ID;
  schoolId?: ID | undefined;
  studentId: ID;
  fromEnrollmentId?: ID | undefined;
  toEnrollmentId?: ID | undefined;
  fromSectionId: ID;
  toSectionId?: ID | undefined;
  fromSessionId: ID;
  toSessionId: ID;
  status: PromotionAction;
  averageScore: number;
  decisionDate: string;
  approvedBy: ID;
  remarks?: string | undefined;
  createdAt?: string | undefined;
}

export type DayOfWeek =
  "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";

export type TimetableStatus = "ACTIVE" | "CANCELLED" | "DRAFT";

export interface TimetableSlot {
  id: ID;
  schoolId?: ID;
  academicSessionId?: ID;
  termId?: ID;
  academicTermId?: ID;
  classSectionId: ID;
  subjectId: ID;
  teacherId: ID;
  teacherAssignmentId?: ID | null;
  dayOfWeek: DayOfWeek;
  period: number;
  periodNumber?: number;
  startTime: string;
  endTime: string;
  room: string;
  roomId?: ID | null;
  roomName?: string | null;
  status?: TimetableStatus;
  notes?: string | null;
  createdBy?: string | null;
  createdAt?: string;
  updatedAt?: string;

  // Joined presentation fields
  subjectName?: string;
  subjectCode?: string;
  teacherName?: string;
  sectionName?: string;
  className?: string;
}

export type ExamSessionType = "MID_TERM" | "FINAL" | "MOCK" | "ENTRANCE" | "NATIONAL" | "SPECIAL";

export type ExamSessionStatus =
  "DRAFT" | "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "PUBLISHED" | "LOCKED";

export type ExamPaperStatus =
  "DRAFT" | "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "PUBLISHED" | "LOCKED" | "CANCELLED";

export type ExamInvigilatorRole = "CHIEF_INVIGILATOR" | "INVIGILATOR" | "ASSISTANT";

export type ExamInvigilatorStatus = "ASSIGNED" | "CONFIRMED" | "REPLACED" | "CANCELLED";

export type ExamCandidateEligibility = "ELIGIBLE" | "INELIGIBLE" | "EXEMPT";

export type ExamCandidateAttendance = "PENDING" | "PRESENT" | "ABSENT" | "EXEMPT" | "MALPRACTICE";

export interface ExaminationSession {
  id: ID;
  schoolId: ID;
  academicSessionId: ID;
  academicTermId?: ID | null;
  name: string;
  examinationType: ExamSessionType;
  startDate: string;
  endDate: string;
  status: ExamSessionStatus;
  description?: string | null;
  createdBy?: ID | null;
  createdAt: string;
  updatedAt: string;
  sessionName?: string;
  termName?: string;
  papersCount?: number;
  candidatesCount?: number;
}

export interface ExamInvigilator {
  id: ID;
  examId: ID;
  teacherId: ID;
  role: ExamInvigilatorRole;
  assignedTime: string;
  status: ExamInvigilatorStatus;
  createdAt: string;
  teacherName?: string;
  teacherEmail?: string;
}

export interface ExamPaper {
  id: ID;
  schoolId: ID;
  examinationSessionId?: ID | null;
  academicSessionId: ID;
  termId: ID;
  classSectionId: ID;
  subjectId: ID;
  name: string;
  paperCode?: string | null;
  examDate: string;
  startTime: string;
  endTime: string;
  roomId?: ID | null;
  venueName?: string | null;
  maxMarks: number;
  durationMinutes: number;
  status: ExamPaperStatus;
  notes?: string | null;
  createdBy?: ID | null;
  createdAt: string;
  updatedAt: string;
  subjectName?: string;
  subjectCode?: string;
  classSectionName?: string;
  className?: string;
  roomName?: string;
  invigilators?: ExamInvigilator[];
  candidatesCount?: number;
}

export interface ExamCandidateDetail {
  id: ID;
  examId: ID;
  studentEnrollmentId: ID;
  studentId: ID;
  deskNumber?: string | null;
  eligibilityStatus: ExamCandidateEligibility;
  attendanceStatus: ExamCandidateAttendance;
  notes?: string | null;
  assessmentComponentId?: ID | null;
  createdAt: string;
  studentName?: string;
  admissionNumber?: string;
  classSectionName?: string;
  examScore?: number | null;
  attendanceRecord?: {
    status: ExamCandidateAttendance;
    notes?: string | null;
    recordedAt?: string | null;
    recordedBy?: string | null;
  };
}

export interface ExamSchedule {
  id: ID;
  termId: ID;
  subjectId: ID;
  classId: ID;
  examDate: string;
  startTime: string;
  endTime: string;
  hall: string;
  invigilatorTeacherId: ID;
  totalMarks: number;
  instructions?: string | undefined;
  schoolId?: ID;
  examinationSessionId?: ID | null;
  classSectionId?: ID;
  academicSessionId?: ID;
  name?: string;
  paperCode?: string | null;
  status?: ExamPaperStatus;
  subjectName?: string;
  className?: string;
  sectionName?: string;
  invigilatorName?: string;
}

export interface ExamCandidate {
  id: ID;
  examScheduleId: ID;
  studentId: ID;
  seatNumber: string;
  attendance: "present" | "absent" | "late" | "exempt" | "malpractice" | "pending";
  notes?: string | undefined;
  studentName?: string;
  admissionNumber?: string;
  eligibilityStatus?: ExamCandidateEligibility;
  attendanceStatus?: ExamCandidateAttendance;
}

export interface CalendarEvent {
  id: ID;
  title: string;
  description?: string | undefined;
  startDate: string;
  endDate: string;
  type: "academic" | "holiday" | "exam" | "meeting" | "sports";
  audience: Role[];
  location?: string | undefined;
}

export interface Announcement {
  id: ID;
  title: string;
  content: string;
  category: "general" | "urgent" | "academic" | "event";
  targetRoles: Role[];
  authorName: string;
  postedAt: string;
  pinned: boolean;
  expiresAt?: string | undefined;
}

export interface StudentHealthProfile {
  id: ID;
  studentId: ID;
  bloodGroup: "A+" | "A-" | "B+" | "B-" | "AB+" | "AB-" | "O+" | "O-";
  genotype: "AA" | "AS" | "SS" | "AC";
  allergies: string[];
  chronicConditions?: string | undefined;
  emergencyContactName: string;
  emergencyContactPhone: string;
  immunizationStatus: "Complete" | "Partial" | "Pending";
  medicalNotes?: string | undefined;
}

export interface MedicalIncident {
  id: ID;
  studentId: ID;
  date: string;
  symptoms: string;
  treatmentGiven: string;
  administeredBy: string;
  admittedToSickBay: boolean;
  parentContacted: boolean;
}

export interface DisciplineRecord {
  id: ID;
  studentId: ID;
  incidentDate: string;
  infraction: string;
  category: "minor" | "moderate" | "severe";
  actionTaken: string;
  reportedByTeacherId: ID;
  status: "open" | "resolved" | "appealed";
  parentNotified: boolean;
  notes?: string | undefined;
}

export interface LibraryBook {
  id: ID;
  isbn: string;
  title: string;
  author: string;
  category: "Science" | "Mathematics" | "Literature" | "Social Sciences" | "Reference" | "Fiction";
  totalCopies: number;
  availableCopies: number;
  shelfLocation: string;
}

export interface BookBorrowing {
  id: ID;
  bookId: ID;
  borrowerType: "student" | "staff";
  borrowerId: ID;
  borrowDate: string;
  dueDate: string;
  returnDate?: string | undefined;
  status: "borrowed" | "returned" | "overdue";
  fineAmount?: number | undefined;
}

export interface InventoryAsset {
  id: ID;
  assetTag: string;
  name: string;
  category: "Furniture" | "Laboratory" | "Electronics" | "Sports" | "Office";
  serialNumber?: string | undefined;
  purchaseDate: string;
  cost: number;
  condition: "excellent" | "good" | "fair" | "damaged" | "under_repair" | "disposed";
  location: string;
  assignedTo?: string | undefined;
}

export interface Vehicle {
  id: ID;
  plateNumber: string;
  model: string;
  driverName: string;
  driverPhone: string;
  capacity: number;
  status: "active" | "maintenance" | "inactive";
}

export interface TransportRoute {
  id: ID;
  name: string;
  vehicleId: ID;
  morningDeparture: string;
  afternoonDeparture: string;
  stops: string[];
  farePerTerm: number;
  studentIds: ID[];
}

export interface Hostel {
  id: ID;
  name: string;
  gender: Gender;
  wardenName: string;
  wardenPhone: string;
  capacity: number;
}

export interface HostelRoom {
  id: ID;
  hostelId: ID;
  roomNumber: string;
  capacity: number;
}

export interface HostelBed {
  id: ID;
  roomId: ID;
  bedNumber: string;
  studentId?: ID | undefined;
  status: "occupied" | "available" | "reserved" | "maintenance";
}

export interface FeeStructure {
  id: ID;
  name: string;
  classLevel: ClassLevel | "ALL";
  termId: ID;
  amount: number;
  compulsory: boolean;
}

export interface InvoiceItem {
  feeStructureId?: ID | undefined;
  name: string;
  amount: number;
}

export interface Invoice {
  id: ID;
  invoiceNo: string;
  studentId: ID;
  termId: ID;
  dueDate: string;
  items: InvoiceItem[];
  totalAmount: number;
  paidAmount: number;
  balance: number;
  status: "unpaid" | "partial" | "paid" | "overdue";
  createdAt: string;
}

export interface Payment {
  id: ID;
  receiptNo: string;
  invoiceId: ID;
  studentId: ID;
  amount: number;
  method: "Bank Transfer" | "Cash" | "Card" | "POS" | "Bank Draft";
  reference: string;
  paymentDate: string;
  recordedBy: string;
  notes?: string | undefined;
}

export interface StaffMember {
  id: ID;
  staffNo: string;
  name: string;
  gender: Gender;
  department:
    | "Academic"
    | "Administration"
    | "Bursary / Accounts"
    | "Library"
    | "Health Services"
    | "Works & Transport"
    | "Security";
  jobTitle: string;
  phone: string;
  email: string;
  qualification: string;
  employmentType: "Full-Time" | "Part-Time" | "Contract";
  employedOn: string;
  status: "active" | "on_leave" | "terminated";
}

export interface BroadcastMessage {
  id: ID;
  subject: string;
  body: string;
  channel: "SMS" | "Email" | "Both" | "In-App";
  targetAudience: "All Parents" | "All Teachers" | "Class Specific" | "Debtors Only";
  targetClassSectionId?: ID | undefined;
  sentAt: string;
  sentBy: string;
  totalRecipients: number;
  deliveredCount: number;
  failedCount: number;
  status: "sent" | "delivered" | "queued";
}

export interface MessageTemplate {
  id: ID;
  name: string;
  category: "Fee Reminder" | "General Notice" | "Term Resumption" | "Discipline" | "Exam Schedule";
  body: string;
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
  // Extended commercial SMS entities
  applications: AdmissionApplication[];
  promotions: PromotionRecord[];
  timetables: TimetableSlot[];
  exams: ExamSchedule[];
  examCandidates: ExamCandidate[];
  events: CalendarEvent[];
  announcements: Announcement[];
  healthProfiles: StudentHealthProfile[];
  medicalIncidents: MedicalIncident[];
  disciplineRecords: DisciplineRecord[];
  books: LibraryBook[];
  borrowings: BookBorrowing[];
  assets: InventoryAsset[];
  vehicles: Vehicle[];
  routes: TransportRoute[];
  hostels: Hostel[];
  rooms: HostelRoom[];
  beds: HostelBed[];
  feeStructures: FeeStructure[];
  invoices: Invoice[];
  payments: Payment[];
  staff: StaffMember[];
  broadcasts: BroadcastMessage[];
  messageTemplates: MessageTemplate[];
}
