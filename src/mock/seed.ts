/**
 * Deterministic school dataset used as the live default application state.
 * The generated data is persisted client-side so edits remain available across
 * refreshes while the rest of the app remains backend agnostic.
 */
import type {
  AcademicSession,
  AdmissionApplication,
  Announcement,
  AppNotification,
  AssessmentComponent,
  AssessmentScheme,
  AttendanceRecord,
  AttendanceSession,
  AuditLog,
  BookBorrowing,
  BroadcastMessage,
  CalendarEvent,
  ClassSection,
  Database,
  DisciplineRecord,
  ExamCandidate,
  ExamSchedule,
  FeeStructure,
  Guardian,
  Hostel,
  HostelBed,
  HostelRoom,
  ID,
  InventoryAsset,
  Invoice,
  LibraryBook,
  MedicalIncident,
  MessageTemplate,
  ModuleFlags,
  Payment,
  PromotionRecord,
  ReportCard,
  SchoolClass,
  Score,
  ScoreSubmission,
  StaffMember,
  Student,
  StudentHealthProfile,
  Subject,
  Teacher,
  TeacherAssignment,
  Term,
  TimetableSlot,
  TransportRoute,
  User,
  Vehicle,
} from "@/types";
import { DEFAULT_GRADE_BANDS } from "@/lib/engine";

export const DEFAULT_MODULE_FLAGS: ModuleFlags = {
  admissions: true,
  promotion: true,
  timetable: true,
  exams: true,
  calendar: true,
  announcements: true,
  messages: true,
  discipline: true,
  health: true,
  library: true,
  inventory: true,
  transport: true,
  hostel: true,
  finance: true,
  staff: true,
  reports: true,
  import: true,
};

/** Small deterministic PRNG so the seeded dataset is stable across machines. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20262027);
const pick = <T>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];
const int = (min: number, max: number) => Math.floor(rnd() * (max - min + 1)) + min;

const MALE_FIRST = [
  "Ahmad",
  "Musa",
  "Sani",
  "Ibrahim",
  "Abubakar",
  "Yusuf",
  "Umar",
  "Bashir",
  "Nuhu",
  "Kabiru",
  "Suleiman",
  "Danjuma",
  "Emeka",
  "Chinedu",
  "Tunde",
  "Segun",
  "Idris",
  "Hamza",
  "Aliyu",
  "Garba",
];
const FEMALE_FIRST = [
  "Aisha",
  "Fatima",
  "Maryam",
  "Hauwa",
  "Zainab",
  "Amina",
  "Halima",
  "Rukayya",
  "Saratu",
  "Ngozi",
  "Chiamaka",
  "Bilkisu",
  "Jamila",
  "Hadiza",
  "Asmau",
  "Rahma",
  "Khadija",
  "Yetunde",
  "Safiya",
  "Laraba",
];
const LAST = [
  "Bello",
  "Ibrahim",
  "Abdullahi",
  "Usman",
  "Mohammed",
  "Aliyu",
  "Adamu",
  "Suleiman",
  "Danladi",
  "Yakubu",
  "Jibrin",
  "Okonkwo",
  "Adeyemi",
  "Lawal",
  "Shehu",
  "Gambo",
  "Maigari",
  "Tanko",
  "Waziri",
  "Baba",
];

const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => {
  const d = new Date("2026-11-20T08:00:00Z");
  d.setUTCDate(d.getUTCDate() - n);
  return d;
};

export function buildSeed(): Database {
  const school = {
    id: "sch-1",
    name: "Gombe International Secondary School",
    code: "GISS",
    address: "12 Biu Road, Gombe, Gombe State",
    phone: "+234 803 441 7720",
    email: "info@gombeintl.edu.ng",
    motto: "Knowledge, Discipline, Service",
    logoText: "GISS",
  };

  const sessions: AcademicSession[] = [
    {
      id: "ses-2026",
      name: "2026/2027",
      startDate: "2026-09-14",
      endDate: "2027-07-23",
      status: "open",
      current: true,
    },
    {
      id: "ses-2025",
      name: "2025/2026",
      startDate: "2025-09-15",
      endDate: "2026-07-24",
      status: "archived",
      current: false,
    },
  ];
  const terms: Term[] = [
    {
      id: "term-1",
      sessionId: "ses-2026",
      name: "First Term",
      startDate: "2026-09-14",
      endDate: "2026-12-18",
      status: "open",
      current: true,
    },
    {
      id: "term-2",
      sessionId: "ses-2026",
      name: "Second Term",
      startDate: "2027-01-11",
      endDate: "2027-04-09",
      status: "closed",
      current: false,
    },
    {
      id: "term-3",
      sessionId: "ses-2026",
      name: "Third Term",
      startDate: "2027-04-26",
      endDate: "2027-07-23",
      status: "closed",
      current: false,
    },
    {
      id: "term-p1",
      sessionId: "ses-2025",
      name: "Third Term",
      startDate: "2026-04-27",
      endDate: "2026-07-24",
      status: "archived",
      current: false,
    },
  ];

  const classes: SchoolClass[] = [
    { id: "cls-jss1", name: "JSS 1", level: "JSS", order: 1 },
    { id: "cls-jss2", name: "JSS 2", level: "JSS", order: 2 },
    { id: "cls-jss3", name: "JSS 3", level: "JSS", order: 3 },
    { id: "cls-ss1", name: "SS 1", level: "SSS", order: 4 },
  ];

  const sections: ClassSection[] = [
    { id: "sec-jss1a", classId: "cls-jss1", name: "JSS 1A", arm: "A", capacity: 40 },
    { id: "sec-jss1b", classId: "cls-jss1", name: "JSS 1B", arm: "B", capacity: 40 },
    { id: "sec-jss2a", classId: "cls-jss2", name: "JSS 2A", arm: "A", capacity: 40 },
    { id: "sec-jss2b", classId: "cls-jss2", name: "JSS 2B", arm: "B", capacity: 40 },
    { id: "sec-jss3a", classId: "cls-jss3", name: "JSS 3A", arm: "A", capacity: 40 },
    { id: "sec-ss1sci", classId: "cls-ss1", name: "SS 1 Science", arm: "Science", capacity: 35 },
    { id: "sec-ss1art", classId: "cls-ss1", name: "SS 1 Arts", arm: "Arts", capacity: 35 },
    {
      id: "sec-ss1com",
      classId: "cls-ss1",
      name: "SS 1 Commercial",
      arm: "Commercial",
      capacity: 35,
    },
  ];

  const jssIds = ["cls-jss1", "cls-jss2", "cls-jss3"];
  const allIds = [...jssIds, "cls-ss1"];
  const subjects: Subject[] = [
    {
      id: "sub-mth",
      code: "MTH",
      name: "Mathematics",
      compulsory: true,
      countsToOverall: true,
      countsToPosition: true,
      classIds: allIds,
    },
    {
      id: "sub-eng",
      code: "ENG",
      name: "English Language",
      compulsory: true,
      countsToOverall: true,
      countsToPosition: true,
      classIds: allIds,
    },
    {
      id: "sub-civ",
      code: "CIV",
      name: "Civic Education",
      compulsory: true,
      countsToOverall: true,
      countsToPosition: true,
      classIds: allIds,
    },
    {
      id: "sub-cmp",
      code: "CMP",
      name: "Computer Studies",
      compulsory: true,
      countsToOverall: true,
      countsToPosition: true,
      classIds: allIds,
    },
    {
      id: "sub-bsc",
      code: "BSC",
      name: "Basic Science",
      compulsory: true,
      countsToOverall: true,
      countsToPosition: true,
      classIds: jssIds,
    },
    {
      id: "sub-btc",
      code: "BTC",
      name: "Basic Technology",
      compulsory: true,
      countsToOverall: true,
      countsToPosition: true,
      classIds: jssIds,
    },
    {
      id: "sub-agr",
      code: "AGR",
      name: "Agricultural Science",
      compulsory: false,
      countsToOverall: true,
      countsToPosition: true,
      classIds: allIds,
    },
    {
      id: "sub-bio",
      code: "BIO",
      name: "Biology",
      compulsory: true,
      countsToOverall: true,
      countsToPosition: true,
      classIds: ["cls-ss1"],
    },
    {
      id: "sub-chm",
      code: "CHM",
      name: "Chemistry",
      compulsory: false,
      countsToOverall: true,
      countsToPosition: true,
      classIds: ["cls-ss1"],
    },
    {
      id: "sub-phy",
      code: "PHY",
      name: "Physics",
      compulsory: false,
      countsToOverall: true,
      countsToPosition: true,
      classIds: ["cls-ss1"],
    },
    {
      id: "sub-eco",
      code: "ECO",
      name: "Economics",
      compulsory: false,
      countsToOverall: true,
      countsToPosition: true,
      classIds: ["cls-ss1"],
    },
    {
      id: "sub-geo",
      code: "GEO",
      name: "Geography",
      compulsory: false,
      countsToOverall: true,
      countsToPosition: true,
      classIds: ["cls-ss1"],
    },
    {
      id: "sub-gov",
      code: "GOV",
      name: "Government",
      compulsory: false,
      countsToOverall: true,
      countsToPosition: true,
      classIds: ["cls-ss1"],
    },
    {
      id: "sub-lit",
      code: "LIT",
      name: "Literature in English",
      compulsory: false,
      countsToOverall: true,
      countsToPosition: true,
      classIds: ["cls-ss1"],
    },
  ];

  const sectionSubjects = (sectionId: ID): Subject[] => {
    const section = sections.find((s) => s.id === sectionId)!;
    const offered = subjects.filter((s) => s.classIds.includes(section.classId));
    if (section.arm === "Science")
      return offered.filter((s) => !["sub-gov", "sub-lit", "sub-eco", "sub-geo"].includes(s.id));
    if (section.arm === "Arts")
      return offered.filter((s) => !["sub-chm", "sub-phy", "sub-bio", "sub-eco"].includes(s.id));
    if (section.arm === "Commercial")
      return offered.filter((s) => !["sub-chm", "sub-phy", "sub-bio", "sub-lit"].includes(s.id));
    return offered;
  };

  const teacherSeed: [string, string, string][] = [
    ["Musa Ibrahim", "Male", "B.Sc. Ed. Mathematics"],
    ["Grace Adeyemi", "Female", "B.A. Ed. English"],
    ["Yusuf Danladi", "Male", "B.Sc. Physics"],
    ["Hadiza Shehu", "Female", "B.Sc. Ed. Biology"],
    ["Emeka Okonkwo", "Male", "B.Sc. Computer Science"],
    ["Amina Lawal", "Female", "B.Sc. Chemistry"],
    ["Sani Gambo", "Male", "NCE Basic Science"],
    ["Bilkisu Waziri", "Female", "B.Ed. Civic Education"],
    ["Tunde Balogun", "Male", "B.Sc. Economics"],
    ["Rukayya Tanko", "Female", "B.A. Literature"],
    ["Garba Maigari", "Male", "B.Agric."],
    ["Ngozi Eze", "Female", "B.Sc. Geography"],
  ];
  const teachers: Teacher[] = teacherSeed.map(([name, gender, qualification], i) => ({
    id: `tch-${i + 1}`,
    staffNo: `GISS/STF/${String(100 + i)}`,
    name,
    gender: gender as Teacher["gender"],
    qualification,
    phone: `+234 80${int(3, 9)} ${int(100, 999)} ${int(1000, 9999)}`,
    email: `${name.toLowerCase().replace(/ /g, ".")}@gombeintl.edu.ng`,
    status: "active",
    employedOn: `20${int(15, 24)}-0${int(1, 9)}-1${int(0, 9)}`,
  }));

  sections.forEach((s, i) => {
    s.formMasterId = teachers[i % teachers.length].id;
  });

  // Students + guardians
  const students: Student[] = [];
  const guardians: Guardian[] = [];
  let sIdx = 0;
  let gIdx = 0;
  for (const section of sections) {
    const count = int(7, 10);
    for (let i = 0; i < count; i++) {
      sIdx++;
      const gender: Student["gender"] = rnd() > 0.5 ? "Male" : "Female";
      const first = gender === "Male" ? pick(MALE_FIRST) : pick(FEMALE_FIRST);
      const last = pick(LAST);
      // ~1 guardian per 1.4 students (siblings share guardians)
      let guardianId: ID;
      const sibling = guardians.length > 0 && rnd() < 0.25;
      if (sibling) {
        guardianId = guardians[guardians.length - 1].id;
      } else {
        gIdx++;
        const gGender = rnd() > 0.5 ? "Male" : "Female";
        guardians.push({
          id: `grd-${gIdx}`,
          name: `${gGender === "Male" ? pick(MALE_FIRST) : pick(FEMALE_FIRST)} ${last}`,
          phone: `+234 80${int(3, 9)} ${int(100, 999)} ${int(1000, 9999)}`,
          email: `guardian${gIdx}@mail.com`,
          relationship: gGender === "Male" ? "Father" : "Mother",
          occupation: pick([
            "Trader",
            "Civil Servant",
            "Teacher",
            "Farmer",
            "Engineer",
            "Nurse",
            "Businessman",
          ]),
          notificationPreference: pick(["SMS", "Email", "Both"]),
          address: `${int(1, 60)} ${pick(["Biu", "Bauchi", "Yola", "Ashaka", "Tudun Wada"])} Road, Gombe`,
        });
        guardianId = `grd-${gIdx}`;
      }
      students.push({
        id: `stu-${sIdx}`,
        admissionNo: `GISS/2026/${String(1000 + sIdx)}`,
        firstName: first,
        lastName: last,
        gender,
        dateOfBirth: `20${int(10, 14)}-0${int(1, 9)}-${int(10, 28)}`,
        admissionDate: "2026-09-14",
        classSectionId: section.id,
        guardianId,
        status: rnd() < 0.03 ? "withdrawn" : "active",
        address: `${int(1, 60)} ${pick(["Biu", "Bauchi", "Yola", "Ashaka"])} Road, Gombe`,
      });
    }
  }

  // Assessment scheme
  const schemes: AssessmentScheme[] = [
    {
      id: "sch-std",
      name: "Standard Secondary Assessment",
      description: "Two CAs, an assignment and a terminal examination.",
      active: true,
    },
  ];
  const components: AssessmentComponent[] = [
    {
      id: "cmp-ca1",
      schemeId: "sch-std",
      name: "CA 1",
      shortName: "CA1",
      maxScore: 10,
      order: 1,
      isExam: false,
    },
    {
      id: "cmp-ca2",
      schemeId: "sch-std",
      name: "CA 2",
      shortName: "CA2",
      maxScore: 10,
      order: 2,
      isExam: false,
    },
    {
      id: "cmp-asg",
      schemeId: "sch-std",
      name: "Assignment",
      shortName: "ASG",
      maxScore: 10,
      order: 3,
      isExam: false,
    },
    {
      id: "cmp-exm",
      schemeId: "sch-std",
      name: "Examination",
      shortName: "EXAM",
      maxScore: 70,
      order: 4,
      isExam: true,
    },
  ];

  // Teacher assignments + score submissions + scores
  const assignments: TeacherAssignment[] = [];
  const submissions: ScoreSubmission[] = [];
  const scores: Score[] = [];
  let aIdx = 0;
  let subIdx = 0;
  let scIdx = 0;

  for (const section of sections) {
    const offered = sectionSubjects(section.id);
    const roster = students.filter((s) => s.classSectionId === section.id && s.status === "active");
    offered.forEach((subject, i) => {
      aIdx++;
      const teacher = teachers[(i + sections.indexOf(section)) % teachers.length];
      assignments.push({
        id: `asg-${aIdx}`,
        teacherId: teacher.id,
        subjectId: subject.id,
        classSectionId: section.id,
        termId: "term-1",
      });

      subIdx++;
      const roll = rnd();
      const status: ScoreSubmission["status"] =
        roll < 0.55 ? "verified" : roll < 0.8 ? "submitted" : "draft";
      const submissionId = `sub-${subIdx}`;
      submissions.push({
        id: submissionId,
        classSectionId: section.id,
        subjectId: subject.id,
        termId: "term-1",
        teacherId: teacher.id,
        status,
        submittedAt: status === "draft" ? undefined : iso(daysAgo(int(3, 20))),
        reviewedAt: status === "verified" ? iso(daysAgo(int(1, 3))) : undefined,
      });

      for (const student of roster) {
        scIdx++;
        const ability = 0.45 + rnd() * 0.5;
        const value = (max: number) =>
          Math.min(max, Math.max(0, Math.round(max * (ability + (rnd() - 0.5) * 0.25))));
        const missingExam = status === "draft" && rnd() < 0.45;
        scores.push({
          id: `scr-${scIdx}`,
          submissionId,
          studentId: student.id,
          values: {
            "cmp-ca1": value(10),
            "cmp-ca2": value(10),
            "cmp-asg": value(10),
            "cmp-exm": missingExam ? null : value(70),
          },
          updatedAt: iso(daysAgo(int(1, 15))),
        });
      }
    });
  }

  // Attendance for the last 12 school days
  const attendanceSessions: AttendanceSession[] = [];
  const attendanceRecords: AttendanceRecord[] = [];
  let atsIdx = 0;
  let atrIdx = 0;
  for (let d = 0; d < 14; d++) {
    const date = daysAgo(d);
    const dow = date.getUTCDay();
    if (dow === 0 || dow === 6) continue;
    for (const section of sections) {
      atsIdx++;
      const sessionId = `ats-${atsIdx}`;
      attendanceSessions.push({
        id: sessionId,
        date: iso(date),
        classSectionId: section.id,
        termId: "term-1",
        mode: "daily",
        status: "submitted",
        markedBy: section.formMasterId,
        markedAt: iso(date),
      });
      for (const student of students.filter(
        (s) => s.classSectionId === section.id && s.status === "active",
      )) {
        const r = rnd();
        atrIdx++;
        attendanceRecords.push({
          id: `atr-${atrIdx}`,
          sessionId,
          studentId: student.id,
          status:
            r < 0.88
              ? "present"
              : r < 0.93
                ? "late"
                : r < 0.97
                  ? "absent"
                  : pick(["excused", "medical", "authorized"]),
        });
      }
    }
  }

  const users: User[] = [
    {
      id: "usr-1",
      name: "Abdulrahman Bargazal",
      email: "admin@school.edu.ng",
      role: "administrator",
      status: "active",
      phone: "+234 803 441 7720",
    },
    {
      id: "usr-2",
      name: "Dr. Ibrahim Danjuma",
      email: "principal@school.edu.ng",
      role: "principal",
      status: "active",
    },
    {
      id: "usr-3",
      name: "Mrs. Hauwa Aliyu",
      email: "exam@school.edu.ng",
      role: "exam_officer",
      status: "active",
    },
    {
      id: "usr-4",
      name: teachers[0].name,
      email: "teacher@school.edu.ng",
      role: "teacher",
      status: "active",
      linkedId: teachers[0].id,
    },
    {
      id: "usr-5",
      name: teachers[2].name,
      email: "formmaster@school.edu.ng",
      role: "form_master",
      status: "active",
      linkedId: teachers[2].id,
    },
    {
      id: "usr-6",
      name: guardians[0].name,
      email: "parent@school.edu.ng",
      role: "parent",
      status: "active",
      linkedId: guardians[0].id,
    },
    {
      id: "usr-7",
      name: `${students[0].firstName} ${students[0].lastName}`,
      email: "student@school.edu.ng",
      role: "student",
      status: "active",
      linkedId: students[0].id,
    },
    {
      id: "usr-8",
      name: "Mal. Adamu Mohammed",
      email: "bursar@school.edu.ng",
      role: "accountant",
      status: "active",
      phone: "+234 802 334 9901",
    },
    {
      id: "usr-9",
      name: "Mrs. Fatima Kabir",
      email: "librarian@school.edu.ng",
      role: "librarian",
      status: "active",
      phone: "+234 803 556 1122",
    },
  ];
  // The form master user must actually own a class.
  sections[2].formMasterId = teachers[2].id;

  const notifications: AppNotification[] = [
    {
      id: "ntf-1",
      title: "First Term results published",
      body: "SS 1 Science First Term results have been published and are visible to parents.",
      createdAt: iso(daysAgo(1)),
      read: false,
      audience: ["administrator", "principal", "parent", "student", "exam_officer"],
      category: "result",
    },
    {
      id: "ntf-2",
      title: "Mathematics scores submitted",
      body: "JSS 2A Mathematics scores were submitted for verification.",
      createdAt: iso(daysAgo(2)),
      read: false,
      audience: ["administrator", "exam_officer"],
      category: "score",
    },
    {
      id: "ntf-3",
      title: "Attendance recorded",
      body: "Daily attendance for JSS 1A was recorded by the form master.",
      createdAt: iso(daysAgo(2)),
      read: true,
      audience: ["administrator", "principal", "parent", "student"],
      category: "attendance",
    },
    {
      id: "ntf-4",
      title: "Report card generated",
      body: "Report cards for JSS 3A have been generated.",
      createdAt: iso(daysAgo(4)),
      read: true,
      audience: ["administrator", "principal", "parent"],
      category: "result",
    },
    {
      id: "ntf-5",
      title: "Score submission deadline",
      body: "All subject teachers must submit First Term scores before 12 December 2026.",
      createdAt: iso(daysAgo(6)),
      read: false,
      audience: ["administrator", "teacher", "form_master", "exam_officer"],
      category: "system",
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: "aud-1",
      date: iso(daysAgo(1)),
      userId: "usr-3",
      userName: "Mrs. Hauwa Aliyu",
      action: "Result Approved",
      entity: "TermResult",
      description: "Approved First Term results for SS 1 Science",
      status: "success",
    },
    {
      id: "aud-2",
      date: iso(daysAgo(2)),
      userId: "usr-4",
      userName: teachers[0].name,
      action: "Score Updated",
      entity: "Score",
      description: "Updated Mathematics examination scores for JSS 2A",
      status: "success",
    },
    {
      id: "aud-3",
      date: iso(daysAgo(3)),
      userId: "usr-1",
      userName: "Abdulrahman Bargazal",
      action: "Student Created",
      entity: "Student",
      description: "Registered a new student into JSS 1B",
      status: "success",
    },
    {
      id: "aud-4",
      date: iso(daysAgo(4)),
      userId: "usr-1",
      userName: "Abdulrahman Bargazal",
      action: "Teacher Assignment Changed",
      entity: "TeacherAssignment",
      description: "Assigned Basic Science for JSS 1A",
      status: "success",
    },
    {
      id: "aud-5",
      date: iso(daysAgo(5)),
      userId: "usr-5",
      userName: teachers[2].name,
      action: "Attendance Edited",
      entity: "AttendanceRecord",
      description: "Corrected attendance status for a JSS 2A student",
      status: "success",
      reason: "Student arrived with a medical note.",
    },
  ];

  const reportCards: ReportCard[] = [];

  const applications: AdmissionApplication[] = [
    {
      id: "app-1",
      applicationNo: "APP-2026-001",
      applicantFirstName: "Umar",
      applicantLastName: "Faruq Sani",
      gender: "Male",
      dateOfBirth: "2014-04-12",
      targetClassId: "cls-jss1",
      guardianName: "Alh. Sani Umar",
      guardianPhone: "+234 803 111 2233",
      guardianEmail: "sani.umar@example.com",
      guardianRelationship: "Father",
      guardianAddress: "No. 14 Yahaya Umaru Road, GRA, Gombe",
      previousSchool: "Federal Low Cost Primary School, Gombe",
      entranceScore: 84,
      status: "approved",
      appliedDate: "2026-08-15",
      reviewNotes: "Strong entrance test score in Mathematics and English.",
      decisionDate: "2026-08-28",
    },
    {
      id: "app-2",
      applicationNo: "APP-2026-002",
      applicantFirstName: "Amina",
      applicantLastName: "Bello Garba",
      gender: "Female",
      dateOfBirth: "2014-07-20",
      targetClassId: "cls-jss1",
      guardianName: "Hajiya Hauwa Bello",
      guardianPhone: "+234 802 333 4455",
      guardianEmail: "hauwa.garba@example.com",
      guardianRelationship: "Mother",
      guardianAddress: "Behind Pantami Stadium, Gombe",
      previousSchool: "Al-Huda Islamic Primary Academy, Gombe",
      entranceScore: 72,
      status: "pending",
      appliedDate: "2026-08-20",
      reviewNotes: "Pending document verification.",
    },
    {
      id: "app-3",
      applicationNo: "APP-2026-003",
      applicantFirstName: "Yusuf",
      applicantLastName: "Danjuma Aliyu",
      gender: "Male",
      dateOfBirth: "2011-11-05",
      targetClassId: "cls-ss1",
      guardianName: "Dr. Aliyu Danjuma",
      guardianPhone: "+234 806 777 8899",
      guardianEmail: "danjuma.aliyu@example.com",
      guardianRelationship: "Father",
      guardianAddress: "Plot 44 Federal Housing Estate, Gombe",
      previousSchool: "Government Comprehensive Science College, Bauchi",
      entranceScore: 78,
      status: "under_review",
      appliedDate: "2026-08-25",
      reviewNotes: "Transfer request from Bauchi State. Transcript requested.",
    },
    {
      id: "app-4",
      applicationNo: "APP-2026-004",
      applicantFirstName: "Fatima",
      applicantLastName: "Zahra Idris",
      gender: "Female",
      dateOfBirth: "2014-02-18",
      targetClassId: "cls-jss1",
      guardianName: "Mal. Idris Abubakar",
      guardianPhone: "+234 803 888 9900",
      guardianEmail: "idris.abubakar@example.com",
      guardianRelationship: "Father",
      guardianAddress: "Old Mile 3, Yola Road, Gombe",
      previousSchool: "Gombe Central Model Primary School",
      entranceScore: 89,
      status: "enrolled",
      appliedDate: "2026-08-10",
      reviewNotes: "Candidate admitted and enrolled into JSS 1A.",
      decisionDate: "2026-08-25",
    },
    {
      id: "app-5",
      applicationNo: "APP-2026-005",
      applicantFirstName: "Ibrahim",
      applicantLastName: "Khalil Usman",
      gender: "Male",
      dateOfBirth: "2013-09-14",
      targetClassId: "cls-jss2",
      guardianName: "Mal. Usman Danladi",
      guardianPhone: "+234 809 123 4567",
      guardianEmail: "usman.danladi@example.com",
      guardianRelationship: "Father",
      guardianAddress: "Tumfure New Layout, Gombe",
      previousSchool: "Heritage Academy, Keffi",
      entranceScore: 79,
      status: "approved",
      appliedDate: "2026-08-22",
      reviewNotes: "Passed transfer examination with distinction.",
      decisionDate: "2026-09-02",
    },
    {
      id: "app-6",
      applicationNo: "APP-2026-006",
      applicantFirstName: "Zainab",
      applicantLastName: "Abubakar Sadiq",
      gender: "Female",
      dateOfBirth: "2011-05-30",
      targetClassId: "cls-ss1",
      guardianName: "Alh. Sadiq Abubakar",
      guardianPhone: "+234 802 999 1122",
      guardianEmail: "sadiq.abubakar@example.com",
      guardianRelationship: "Father",
      guardianAddress: "Commercial Area, Gombe",
      previousSchool: "Gombe Community Secondary School",
      entranceScore: 65,
      status: "pending",
      appliedDate: "2026-09-01",
    },
    {
      id: "app-7",
      applicationNo: "APP-2026-007",
      applicantFirstName: "Hamza",
      applicantLastName: "Nuhu",
      gender: "Male",
      dateOfBirth: "2014-06-10",
      targetClassId: "cls-jss1",
      guardianName: "Mal. Nuhu Danjuma",
      guardianPhone: "+234 803 765 4321",
      guardianEmail: "nuhu.danjuma@example.com",
      guardianRelationship: "Father",
      guardianAddress: "Pantami Ward, Gombe",
      previousSchool: "Al-Qalam Primary School, Gombe",
      entranceScore: 36,
      status: "rejected",
      appliedDate: "2026-08-18",
      reviewNotes: "Did not meet minimum entrance cut-off score of 50%.",
      decisionDate: "2026-08-29",
    },
  ];

  const promotions: PromotionRecord[] = students.slice(0, 10).map((st, i) => ({
    id: `prom-${i + 1}`,
    studentId: st.id,
    fromSectionId: "sec-jss1a",
    toSectionId: "sec-jss2a",
    fromSessionId: "ses-2025",
    toSessionId: "ses-2026",
    status: "promoted",
    averageScore: 68 + (i % 20),
    decisionDate: "2026-08-01",
    approvedBy: "usr-2",
    remarks: "Met academic pass mark across compulsory core subjects.",
  }));

  const timetables: TimetableSlot[] = [
    {
      id: "tt-1",
      classSectionId: "sec-jss1a",
      subjectId: "sub-mth",
      teacherId: teachers[0].id,
      dayOfWeek: "Monday",
      period: 1,
      startTime: "08:00",
      endTime: "08:45",
      room: "Room 101",
    },
    {
      id: "tt-2",
      classSectionId: "sec-jss1a",
      subjectId: "sub-eng",
      teacherId: teachers[1].id,
      dayOfWeek: "Monday",
      period: 2,
      startTime: "08:45",
      endTime: "09:30",
      room: "Room 101",
    },
    {
      id: "tt-3",
      classSectionId: "sec-jss1a",
      subjectId: "sub-bsc",
      teacherId: teachers[2].id,
      dayOfWeek: "Monday",
      period: 3,
      startTime: "09:45",
      endTime: "10:30",
      room: "Science Lab 1",
    },
    {
      id: "tt-4",
      classSectionId: "sec-jss1a",
      subjectId: "sub-cmp",
      teacherId: teachers[3].id,
      dayOfWeek: "Monday",
      period: 4,
      startTime: "10:30",
      endTime: "11:15",
      room: "ICT Lab",
    },
    {
      id: "tt-5",
      classSectionId: "sec-jss1a",
      subjectId: "sub-civ",
      teacherId: teachers[4].id,
      dayOfWeek: "Monday",
      period: 5,
      startTime: "11:45",
      endTime: "12:30",
      room: "Room 101",
    },

    {
      id: "tt-6",
      classSectionId: "sec-jss1b",
      subjectId: "sub-eng",
      teacherId: teachers[1].id,
      dayOfWeek: "Tuesday",
      period: 1,
      startTime: "08:00",
      endTime: "08:45",
      room: "Room 102",
    },
    {
      id: "tt-7",
      classSectionId: "sec-jss1b",
      subjectId: "sub-mth",
      teacherId: teachers[0].id,
      dayOfWeek: "Tuesday",
      period: 2,
      startTime: "08:45",
      endTime: "09:30",
      room: "Room 102",
    },
    {
      id: "tt-8",
      classSectionId: "sec-jss1b",
      subjectId: "sub-btc",
      teacherId: teachers[5].id,
      dayOfWeek: "Tuesday",
      period: 3,
      startTime: "09:45",
      endTime: "10:30",
      room: "Tech Workshop",
    },
    {
      id: "tt-9",
      classSectionId: "sec-jss1b",
      subjectId: "sub-bsc",
      teacherId: teachers[2].id,
      dayOfWeek: "Tuesday",
      period: 4,
      startTime: "10:30",
      endTime: "11:15",
      room: "Science Lab 1",
    },

    {
      id: "tt-10",
      classSectionId: "sec-jss2a",
      subjectId: "sub-mth",
      teacherId: teachers[0].id,
      dayOfWeek: "Wednesday",
      period: 1,
      startTime: "08:00",
      endTime: "08:45",
      room: "Room 201",
    },
    {
      id: "tt-11",
      classSectionId: "sec-jss2a",
      subjectId: "sub-eng",
      teacherId: teachers[1].id,
      dayOfWeek: "Wednesday",
      period: 2,
      startTime: "08:45",
      endTime: "09:30",
      room: "Room 201",
    },
    {
      id: "tt-12",
      classSectionId: "sec-jss2a",
      subjectId: "sub-cmp",
      teacherId: teachers[3].id,
      dayOfWeek: "Wednesday",
      period: 3,
      startTime: "09:45",
      endTime: "10:30",
      room: "ICT Lab",
    },
    {
      id: "tt-13",
      classSectionId: "sec-jss2a",
      subjectId: "sub-agr",
      teacherId: teachers[6].id,
      dayOfWeek: "Wednesday",
      period: 4,
      startTime: "10:30",
      endTime: "11:15",
      room: "Agric Shed",
    },

    {
      id: "tt-14",
      classSectionId: "sec-ss1sci",
      subjectId: "sub-phy",
      teacherId: teachers[7]?.id ?? teachers[0].id,
      dayOfWeek: "Thursday",
      period: 1,
      startTime: "08:00",
      endTime: "08:45",
      room: "Physics Lab",
    },
    {
      id: "tt-15",
      classSectionId: "sec-ss1sci",
      subjectId: "sub-chm",
      teacherId: teachers[8]?.id ?? teachers[1].id,
      dayOfWeek: "Thursday",
      period: 2,
      startTime: "08:45",
      endTime: "09:30",
      room: "Chemistry Lab",
    },
    {
      id: "tt-16",
      classSectionId: "sec-ss1sci",
      subjectId: "sub-bio",
      teacherId: teachers[9]?.id ?? teachers[2].id,
      dayOfWeek: "Thursday",
      period: 3,
      startTime: "09:45",
      endTime: "10:30",
      room: "Biology Lab",
    },
    {
      id: "tt-17",
      classSectionId: "sec-ss1sci",
      subjectId: "sub-mth",
      teacherId: teachers[0].id,
      dayOfWeek: "Thursday",
      period: 4,
      startTime: "10:30",
      endTime: "11:15",
      room: "Room 301",
    },

    {
      id: "tt-18",
      classSectionId: "sec-ss1sci",
      subjectId: "sub-eng",
      teacherId: teachers[1].id,
      dayOfWeek: "Friday",
      period: 1,
      startTime: "08:00",
      endTime: "08:45",
      room: "Room 301",
    },
    {
      id: "tt-19",
      classSectionId: "sec-jss1a",
      subjectId: "sub-agr",
      teacherId: teachers[6].id,
      dayOfWeek: "Friday",
      period: 2,
      startTime: "08:45",
      endTime: "09:30",
      room: "Room 101",
    },
    {
      id: "tt-20",
      classSectionId: "sec-jss2a",
      subjectId: "sub-bsc",
      teacherId: teachers[2].id,
      dayOfWeek: "Friday",
      period: 3,
      startTime: "09:45",
      endTime: "10:30",
      room: "Science Lab 1",
    },
  ];

  const exams: ExamSchedule[] = [
    {
      id: "ex-1",
      termId: "term-1",
      subjectId: "sub-mth",
      classId: "cls-jss1",
      examDate: "2026-12-01",
      startTime: "09:00",
      endTime: "11:00",
      hall: "Main School Auditorium",
      invigilatorTeacherId: teachers[1].id,
      totalMarks: 60,
      instructions: "No programmable calculators allowed. Graph sheets provided.",
    },
    {
      id: "ex-2",
      termId: "term-1",
      subjectId: "sub-eng",
      classId: "cls-jss1",
      examDate: "2026-12-02",
      startTime: "09:00",
      endTime: "11:30",
      hall: "Main School Auditorium",
      invigilatorTeacherId: teachers[2].id,
      totalMarks: 60,
      instructions: "Essay and Objective papers. Answer all questions in Section A.",
    },
    {
      id: "ex-3",
      termId: "term-1",
      subjectId: "sub-bsc",
      classId: "cls-jss1",
      examDate: "2026-12-03",
      startTime: "09:00",
      endTime: "10:30",
      hall: "Main School Auditorium",
      invigilatorTeacherId: teachers[3].id,
      totalMarks: 60,
      instructions: "Bring HB pencils for shading question sheets.",
    },
    {
      id: "ex-4",
      termId: "term-1",
      subjectId: "sub-mth",
      classId: "cls-jss2",
      examDate: "2026-12-04",
      startTime: "09:00",
      endTime: "11:00",
      hall: "Examination Hall 2",
      invigilatorTeacherId: teachers[4].id,
      totalMarks: 60,
      instructions: "Mathematical log tables and geometry boxes required.",
    },
    {
      id: "ex-5",
      termId: "term-1",
      subjectId: "sub-bio",
      classId: "cls-ss1",
      examDate: "2026-12-05",
      startTime: "09:00",
      endTime: "11:30",
      hall: "Science Complex Hall",
      invigilatorTeacherId: teachers[5].id,
      totalMarks: 60,
      instructions: "Section B includes practical biological specimen diagrams.",
    },
  ];

  const examCandidates: ExamCandidate[] = students.slice(0, 20).map((st, i) => ({
    id: `exc-${i + 1}`,
    examScheduleId: "ex-1",
    studentId: st.id,
    seatNumber: `AUD-${String(i + 1).padStart(2, "0")}`,
    attendance: i === 7 ? "absent" : i === 12 ? "late" : "present",
  }));

  const events: CalendarEvent[] = [
    {
      id: "evt-1",
      title: "First Term Resumption & Assembly",
      description: "Academic session resumption for all returning and fresh students.",
      startDate: "2026-09-14",
      endDate: "2026-09-15",
      type: "academic",
      audience: ["administrator", "principal", "teacher", "parent", "student"],
      location: "Assembly Grounds",
    },
    {
      id: "evt-2",
      title: "Nigeria Independence Day",
      description: "National public holiday. School remains closed.",
      startDate: "2026-10-01",
      endDate: "2026-10-01",
      type: "holiday",
      audience: ["administrator", "principal", "teacher", "parent", "student"],
    },
    {
      id: "evt-3",
      title: "Continuous Assessment 1 (CA 1) Test Week",
      description: "Scheduled CA 1 tests across all subjects.",
      startDate: "2026-10-19",
      endDate: "2026-10-23",
      type: "exam",
      audience: ["administrator", "principal", "teacher", "student", "exam_officer"],
      location: "Designated Classrooms",
    },
    {
      id: "evt-4",
      title: "Mid-Term Break",
      description: "Mid-term recess for students and staff.",
      startDate: "2026-10-29",
      endDate: "2026-10-30",
      type: "holiday",
      audience: ["administrator", "principal", "teacher", "parent", "student"],
    },
    {
      id: "evt-5",
      title: "Annual Inter-House Sports Competition",
      description: "Track and field events at the school sports complex.",
      startDate: "2026-11-14",
      endDate: "2026-11-14",
      type: "sports",
      audience: ["administrator", "principal", "teacher", "parent", "student"],
      location: "School Sports Complex",
    },
    {
      id: "evt-6",
      title: "PTA General Meeting",
      description: "Termly stakeholder meeting on school academic progress and welfare.",
      startDate: "2026-11-21",
      endDate: "2026-11-21",
      type: "meeting",
      audience: ["administrator", "principal", "teacher", "parent"],
      location: "Multipurpose Hall",
    },
    {
      id: "evt-7",
      title: "First Term Terminal Examinations",
      description: "End of term exams for all JSS and SSS classes.",
      startDate: "2026-12-01",
      endDate: "2026-12-11",
      type: "exam",
      audience: ["administrator", "principal", "teacher", "student", "exam_officer"],
      location: "Examination Halls",
    },
    {
      id: "evt-8",
      title: "Speech & Prize-Giving Day / Vacation",
      description: "Celebration of academic excellence and closing of First Term.",
      startDate: "2026-12-18",
      endDate: "2026-12-18",
      type: "academic",
      audience: ["administrator", "principal", "teacher", "parent", "student"],
      location: "Main Auditorium",
    },
    {
      id: "evt-9",
      title: "Second Term Resumption",
      description: "School resumes for Second Term 2026/2027.",
      startDate: "2027-01-11",
      endDate: "2027-01-11",
      type: "academic",
      audience: ["administrator", "principal", "teacher", "parent", "student"],
    },
  ];

  const announcements: Announcement[] = [
    {
      id: "ann-1",
      title: "Welcome to the 2026/2027 Academic Session",
      content:
        "The Management welcomes all students and parents to the 2026/2027 academic session. All teaching and learning activities have commenced in full gear. Let us strive for academic excellence and high moral standards.",
      category: "general",
      targetRoles: ["administrator", "principal", "teacher", "form_master", "parent", "student"],
      authorName: "Dr. Ibrahim Danjuma (Principal)",
      postedAt: "2026-09-14T08:00:00Z",
      pinned: true,
    },
    {
      id: "ann-2",
      title: "First Term Fee Settlement Deadline",
      content:
        "All parents and guardians are kindly reminded that the deadline for 100% payment of First Term school fees is Friday, 30 October 2026. Students with outstanding balances may be restricted from sitting CA 2 tests.",
      category: "urgent",
      targetRoles: ["parent", "student"],
      authorName: "Bursary Department",
      postedAt: "2026-10-05T10:30:00Z",
      pinned: true,
    },
    {
      id: "ann-3",
      title: "Inter-House Sports Practice Trials",
      content:
        "Inter-House athletic trials for Red, Blue, Green, and Yellow houses will hold every Tuesday and Thursday afternoon from 4:00 PM to 5:30 PM. All house captains must submit their final roster.",
      category: "event",
      targetRoles: ["student", "teacher", "form_master"],
      authorName: "Sports Master",
      postedAt: "2026-10-12T14:00:00Z",
      pinned: false,
    },
    {
      id: "ann-4",
      title: "Continuous Assessment (CA 1) Submission Reminder",
      content:
        "All subject teachers are required to upload CA 1 continuous assessment scores to the portal no later than Friday, 23 October 2026, for verification by the Examination Committee.",
      category: "academic",
      targetRoles: ["teacher", "form_master", "exam_officer"],
      authorName: "Examination Office",
      postedAt: "2026-10-15T09:00:00Z",
      pinned: false,
    },
    {
      id: "ann-5",
      title: "Science Laboratory Safety Attire",
      content:
        "Strict laboratory dress code (white lab coats and closed-toe footwear) is mandatory for all SS 1, SS 2, and SS 3 chemistry and biology practicals. Defaulters will not be admitted to the labs.",
      category: "general",
      targetRoles: ["student", "teacher"],
      authorName: "Head of Science Department",
      postedAt: "2026-09-20T11:00:00Z",
      pinned: false,
    },
  ];

  const bloodGroups = ["A+", "B+", "O+", "AB+", "O-"] as const;
  const genotypes = ["AA", "AS", "AA", "AA", "AS", "SS"] as const;
  const allergyList = [[], ["Peanuts"], ["Dust / Pollen"], [], ["Penicillin"], [], ["Lactose"], []];
  const healthProfiles: StudentHealthProfile[] = students.slice(0, 20).map((st, i) => ({
    id: `hp-${i + 1}`,
    studentId: st.id,
    bloodGroup: bloodGroups[i % bloodGroups.length],
    genotype: genotypes[i % genotypes.length],
    allergies: allergyList[i % allergyList.length],
    emergencyContactName: guardians[i % guardians.length]?.name ?? "Emergency Contact",
    emergencyContactPhone: guardians[i % guardians.length]?.phone ?? "+234 803 000 0000",
    immunizationStatus: i === 3 ? "Partial" : "Complete",
    chronicConditions: i === 5 ? "Mild Asthma (Inhaler kept at sick bay)" : undefined,
    medicalNotes: "General health checked upon term registration.",
  }));

  const medicalIncidents: MedicalIncident[] = [
    {
      id: "med-1",
      studentId: students[0].id,
      date: "2026-10-02",
      symptoms: "Elevated temperature (38.2°C) and frontal headache.",
      treatmentGiven: "Oral Paracetamol 500mg, cold compress, rested for 2 hours.",
      administeredBy: "Nurse Maryam Garba",
      admittedToSickBay: true,
      parentContacted: true,
    },
    {
      id: "med-2",
      studentId: students[1].id,
      date: "2026-10-08",
      symptoms: "Superficial knee abrasion sustained during football practice.",
      treatmentGiven: "Wound cleaned with saline, antiseptic iodine and sterile gauze dressing.",
      administeredBy: "Nurse Maryam Garba",
      admittedToSickBay: false,
      parentContacted: false,
    },
    {
      id: "med-3",
      studentId: students[2].id,
      date: "2026-10-14",
      symptoms: "Abdominal discomfort and mild nausea.",
      treatmentGiven: "Oral Rehydration Salts (ORS) and antacid suspension.",
      administeredBy: "Nurse Maryam Garba",
      admittedToSickBay: true,
      parentContacted: true,
    },
    {
      id: "med-4",
      studentId: students[5].id,
      date: "2026-10-18",
      symptoms: "Mild wheezing after cross-country run.",
      treatmentGiven: "Ventolin inhaler (2 puffs) administered under supervision.",
      administeredBy: "Nurse Maryam Garba",
      admittedToSickBay: true,
      parentContacted: true,
    },
  ];

  const disciplineRecords: DisciplineRecord[] = [
    {
      id: "disc-1",
      studentId: students[2].id,
      incidentDate: "2026-09-25",
      infraction: "Unexcused absence from Morning Assembly and late coming.",
      category: "minor",
      actionTaken: "Verbal warning and 30-minute campus clean-up duty after school.",
      reportedByTeacherId: teachers[2].id,
      status: "resolved",
      parentNotified: true,
      notes: "Student demonstrated remorse and completed duty promptly.",
    },
    {
      id: "disc-2",
      studentId: students[4].id,
      incidentDate: "2026-10-03",
      infraction: "Improper school uniform (non-regulation footwear).",
      category: "minor",
      actionTaken: "Confiscation of non-regulation shoes for the day; parent contacted.",
      reportedByTeacherId: teachers[4].id,
      status: "resolved",
      parentNotified: true,
    },
    {
      id: "disc-3",
      studentId: students[7].id,
      incidentDate: "2026-10-10",
      infraction: "Unauthorized smartphone possession during classroom hours.",
      category: "moderate",
      actionTaken: "Device impounded for 14 days and parent invited for counselling.",
      reportedByTeacherId: teachers[0].id,
      status: "open",
      parentNotified: true,
      notes: "Parent scheduled to retrieve phone at next PTA meeting.",
    },
    {
      id: "disc-4",
      studentId: students[9].id,
      incidentDate: "2026-10-16",
      infraction: "Physical altercation on the sports pitch with junior student.",
      category: "severe",
      actionTaken: "Three-day out-of-school suspension and mandatory community service.",
      reportedByTeacherId: teachers[1].id,
      status: "resolved",
      parentNotified: true,
      notes: "Disciplinary panel met with parents. Apology letter tendered.",
    },
  ];

  const books: LibraryBook[] = [
    {
      id: "bk-1",
      isbn: "978-0199142835",
      title: "New General Mathematics for JSS 1",
      author: "M.F. Macrae & J.B. Channon",
      category: "Mathematics",
      totalCopies: 40,
      availableCopies: 34,
      shelfLocation: "Section A-1",
    },
    {
      id: "bk-2",
      isbn: "978-0199142842",
      title: "New General Mathematics for JSS 2",
      author: "M.F. Macrae & J.B. Channon",
      category: "Mathematics",
      totalCopies: 35,
      availableCopies: 30,
      shelfLocation: "Section A-1",
    },
    {
      id: "bk-3",
      isbn: "978-0199142859",
      title: "New General Mathematics for SS 1",
      author: "M.F. Macrae & J.B. Channon",
      category: "Mathematics",
      totalCopies: 35,
      availableCopies: 28,
      shelfLocation: "Section A-2",
    },
    {
      id: "bk-4",
      isbn: "978-0435905255",
      title: "Things Fall Apart",
      author: "Chinua Achebe",
      category: "Literature",
      totalCopies: 30,
      availableCopies: 22,
      shelfLocation: "Section B-1",
    },
    {
      id: "bk-5",
      isbn: "978-0198326267",
      title: "The Lion and the Jewel",
      author: "Wole Soyinka",
      category: "Literature",
      totalCopies: 25,
      availableCopies: 19,
      shelfLocation: "Section B-1",
    },
    {
      id: "bk-6",
      isbn: "978-9781754029",
      title: "Essential Biology for Senior Secondary",
      author: "M.C. Michael",
      category: "Science",
      totalCopies: 30,
      availableCopies: 24,
      shelfLocation: "Section C-1",
    },
    {
      id: "bk-7",
      isbn: "978-9781754036",
      title: "Senior Secondary Chemistry",
      author: "S.T. Bajah",
      category: "Science",
      totalCopies: 25,
      availableCopies: 19,
      shelfLocation: "Section C-2",
    },
    {
      id: "bk-8",
      isbn: "978-9781754043",
      title: "New School Physics for SSS",
      author: "M.W. Anyakoha",
      category: "Science",
      totalCopies: 30,
      availableCopies: 25,
      shelfLocation: "Section C-3",
    },
    {
      id: "bk-9",
      isbn: "978-9780302251",
      title: "Basic Science for JSS 1 (NERDC Edition)",
      author: "NERDC Curriculum Team",
      category: "Science",
      totalCopies: 45,
      availableCopies: 38,
      shelfLocation: "Section C-4",
    },
    {
      id: "bk-10",
      isbn: "978-9781754050",
      title: "Comprehensive Economics for SSS",
      author: "J.U. Anyaele",
      category: "Social Sciences",
      totalCopies: 20,
      availableCopies: 16,
      shelfLocation: "Section D-1",
    },
    {
      id: "bk-11",
      isbn: "978-9781754067",
      title: "Government for Senior Secondary Schools",
      author: "O. Oyediran",
      category: "Social Sciences",
      totalCopies: 20,
      availableCopies: 17,
      shelfLocation: "Section D-2",
    },
    {
      id: "bk-12",
      isbn: "978-0194798488",
      title: "Oxford Advanced Learner's Dictionary 10th Ed.",
      author: "A.S. Hornby",
      category: "Reference",
      totalCopies: 12,
      availableCopies: 11,
      shelfLocation: "Section REF-1",
    },
    {
      id: "bk-13",
      isbn: "978-0385504201",
      title: "Purple Hibiscus",
      author: "Chimamanda Ngozi Adichie",
      category: "Fiction",
      totalCopies: 20,
      availableCopies: 15,
      shelfLocation: "Section F-1",
    },
    {
      id: "bk-14",
      isbn: "978-9781754074",
      title: "Computer Studies for Senior Secondary Schools",
      author: "Hi-Tech Publishing",
      category: "Science",
      totalCopies: 25,
      availableCopies: 20,
      shelfLocation: "Section C-5",
    },
  ];

  const borrowings: BookBorrowing[] = [
    {
      id: "bor-1",
      bookId: "bk-1",
      borrowerType: "student",
      borrowerId: students[0].id,
      borrowDate: "2026-09-20",
      dueDate: "2026-10-04",
      returnDate: "2026-10-02",
      status: "returned",
    },
    {
      id: "bor-2",
      bookId: "bk-4",
      borrowerType: "student",
      borrowerId: students[1].id,
      borrowDate: "2026-10-01",
      dueDate: "2026-10-15",
      returnDate: "2026-10-14",
      status: "returned",
    },
    {
      id: "bor-3",
      bookId: "bk-6",
      borrowerType: "student",
      borrowerId: students[2].id,
      borrowDate: "2026-10-10",
      dueDate: "2026-10-24",
      status: "borrowed",
    },
    {
      id: "bor-4",
      bookId: "bk-8",
      borrowerType: "staff",
      borrowerId: teachers[0].id,
      borrowDate: "2026-09-18",
      dueDate: "2026-10-02",
      status: "overdue",
      fineAmount: 500,
    },
    {
      id: "bor-5",
      bookId: "bk-13",
      borrowerType: "student",
      borrowerId: students[3].id,
      borrowDate: "2026-10-12",
      dueDate: "2026-10-26",
      status: "borrowed",
    },
  ];

  const assets: InventoryAsset[] = [
    {
      id: "ast-1",
      assetTag: "GISS-LAB-001",
      name: "Olympus Binocular Compound Microscope",
      category: "Laboratory",
      serialNumber: "OLY-78219-X",
      purchaseDate: "2025-03-10",
      cost: 350000,
      condition: "excellent",
      location: "Biology Lab",
      assignedTo: "Lab Technologist",
    },
    {
      id: "ast-2",
      assetTag: "GISS-LAB-002",
      name: "Analytical Electronic Balance 0.001g",
      category: "Laboratory",
      serialNumber: "BAL-99120-K",
      purchaseDate: "2025-03-10",
      cost: 180000,
      condition: "good",
      location: "Chemistry Lab",
      assignedTo: "Lab Technologist",
    },
    {
      id: "ast-3",
      assetTag: "GISS-ICT-001",
      name: "HP ProDesk 400 G7 Core i5 Desktop PC (Batch 1)",
      category: "Electronics",
      serialNumber: "HP-DESK-4401",
      purchaseDate: "2025-08-15",
      cost: 420000,
      condition: "excellent",
      location: "ICT Lab",
      assignedTo: "ICT Coordinator",
    },
    {
      id: "ast-4",
      assetTag: "GISS-ICT-002",
      name: "Epson EB-X49 3LCD Classroom Projector",
      category: "Electronics",
      serialNumber: "EPS-90412-P",
      purchaseDate: "2024-11-20",
      cost: 310000,
      condition: "good",
      location: "Main Auditorium",
      assignedTo: "Media Officer",
    },
    {
      id: "ast-5",
      assetTag: "GISS-GEN-001",
      name: "Mikano 100kVA Soundproof Diesel Generator",
      category: "Office",
      serialNumber: "MIK-100KVA-88",
      purchaseDate: "2023-05-12",
      cost: 8500000,
      condition: "good",
      location: "Generator House",
      assignedTo: "Maintenance Officer",
    },
    {
      id: "ast-6",
      assetTag: "GISS-FUR-001",
      name: "Dual Wooden Student Desks & Chairs (Set of 30)",
      category: "Furniture",
      purchaseDate: "2025-01-10",
      cost: 750000,
      condition: "good",
      location: "JSS 1A Classroom",
    },
    {
      id: "ast-7",
      assetTag: "GISS-FUR-002",
      name: "Staff Room Executive Desks and Ergonomic Chairs",
      category: "Furniture",
      purchaseDate: "2024-09-01",
      cost: 1200000,
      condition: "good",
      location: "Main Staff Room",
    },
    {
      id: "ast-8",
      assetTag: "GISS-SPT-001",
      name: "Mikasa Official Match Volleyball & Football Kit",
      category: "Sports",
      purchaseDate: "2026-02-14",
      cost: 150000,
      condition: "fair",
      location: "Sports Equipment Store",
      assignedTo: "Sports Master",
    },
    {
      id: "ast-9",
      assetTag: "GISS-MED-001",
      name: "Hospital Sick Bay Examination Bed with Mattress",
      category: "Office",
      purchaseDate: "2024-04-18",
      cost: 220000,
      condition: "excellent",
      location: "School Clinic",
      assignedTo: "School Nurse",
    },
    {
      id: "ast-10",
      assetTag: "GISS-ICT-003",
      name: "Cisco 24-Port Gigabit Managed Switch",
      category: "Electronics",
      serialNumber: "CIS-24G-0129",
      purchaseDate: "2024-08-10",
      cost: 280000,
      condition: "excellent",
      location: "Server Room",
      assignedTo: "Network Administrator",
    },
  ];

  const vehicles: Vehicle[] = [
    {
      id: "veh-1",
      plateNumber: "GMB-402-AA",
      model: "Toyota Coaster 32-Seater Bus",
      driverName: "Mal. Haruna Garba",
      driverPhone: "+234 803 777 1122",
      capacity: 32,
      status: "active",
    },
    {
      id: "veh-2",
      plateNumber: "GMB-119-BB",
      model: "Toyota HiAce Hummer 18-Seater Bus",
      driverName: "Mr. Sunday Okon",
      driverPhone: "+234 802 888 2233",
      capacity: 18,
      status: "active",
    },
    {
      id: "veh-3",
      plateNumber: "GMB-883-CC",
      model: "Mercedes-Benz Sprinter 22-Seater",
      driverName: "Mal. Bello Gombe",
      driverPhone: "+234 806 999 3344",
      capacity: 22,
      status: "active",
    },
  ];

  const routes: TransportRoute[] = [
    {
      id: "rt-1",
      name: "Route A - GRA & Federal Low Cost",
      vehicleId: "veh-1",
      morningDeparture: "06:45",
      afternoonDeparture: "15:30",
      stops: [
        "School Gate",
        "Federal Low Cost Junction",
        "GRA Roundabout",
        "State Secretariat Gate",
      ],
      farePerTerm: 35000,
      studentIds: students.slice(0, 15).map((s) => s.id),
    },
    {
      id: "rt-2",
      name: "Route B - Central Market & Pantami",
      vehicleId: "veh-2",
      morningDeparture: "06:50",
      afternoonDeparture: "15:30",
      stops: [
        "School Gate",
        "Pantami Stadium Area",
        "Main Market Police Post",
        "Old Mile 3 Junction",
      ],
      farePerTerm: 30000,
      studentIds: students.slice(15, 25).map((s) => s.id),
    },
    {
      id: "rt-3",
      name: "Route C - Tumfure & New Mile 3",
      vehicleId: "veh-3",
      morningDeparture: "06:40",
      afternoonDeparture: "15:30",
      stops: ["School Gate", "Tumfure Junction", "Railway Quarters Gate", "New Mile 3 Bypass"],
      farePerTerm: 35000,
      studentIds: students.slice(25, 35).map((s) => s.id),
    },
  ];

  const hostels: Hostel[] = [
    {
      id: "hst-1",
      name: "Usman Dan Fodio Hall (Boys Hostel)",
      gender: "Male",
      wardenName: "Mal. Aliyu Bashir",
      wardenPhone: "+234 803 121 2121",
      capacity: 48,
    },
    {
      id: "hst-2",
      name: "Queen Amina Hall (Girls Hostel)",
      gender: "Female",
      wardenName: "Hajiya Maryam Sani",
      wardenPhone: "+234 802 343 4343",
      capacity: 48,
    },
  ];

  const rooms: HostelRoom[] = [
    { id: "rm-b1", hostelId: "hst-1", roomNumber: "Boys Block A - Room 1", capacity: 4 },
    { id: "rm-b2", hostelId: "hst-1", roomNumber: "Boys Block A - Room 2", capacity: 4 },
    { id: "rm-g1", hostelId: "hst-2", roomNumber: "Girls Block A - Room 1", capacity: 4 },
    { id: "rm-g2", hostelId: "hst-2", roomNumber: "Girls Block A - Room 2", capacity: 4 },
  ];

  const maleStudents = students.filter((s) => s.gender === "Male");
  const femaleStudents = students.filter((s) => s.gender === "Female");

  const beds: HostelBed[] = [
    {
      id: "bed-1",
      roomId: "rm-b1",
      bedNumber: "Bed 1-A",
      studentId: maleStudents[0]?.id,
      status: "occupied",
    },
    {
      id: "bed-2",
      roomId: "rm-b1",
      bedNumber: "Bed 1-B",
      studentId: maleStudents[1]?.id,
      status: "occupied",
    },
    { id: "bed-3", roomId: "rm-b1", bedNumber: "Bed 1-C", status: "available" },
    { id: "bed-4", roomId: "rm-b1", bedNumber: "Bed 1-D", status: "available" },
    {
      id: "bed-5",
      roomId: "rm-b2",
      bedNumber: "Bed 2-A",
      studentId: maleStudents[2]?.id,
      status: "occupied",
    },
    { id: "bed-6", roomId: "rm-b2", bedNumber: "Bed 2-B", status: "available" },
    { id: "bed-7", roomId: "rm-b2", bedNumber: "Bed 2-C", status: "available" },
    { id: "bed-8", roomId: "rm-b2", bedNumber: "Bed 2-D", status: "maintenance" },

    {
      id: "bed-9",
      roomId: "rm-g1",
      bedNumber: "Bed 1-A",
      studentId: femaleStudents[0]?.id,
      status: "occupied",
    },
    {
      id: "bed-10",
      roomId: "rm-g1",
      bedNumber: "Bed 1-B",
      studentId: femaleStudents[1]?.id,
      status: "occupied",
    },
    { id: "bed-11", roomId: "rm-g1", bedNumber: "Bed 1-C", status: "available" },
    { id: "bed-12", roomId: "rm-g1", bedNumber: "Bed 1-D", status: "available" },
    {
      id: "bed-13",
      roomId: "rm-g2",
      bedNumber: "Bed 2-A",
      studentId: femaleStudents[2]?.id,
      status: "occupied",
    },
    { id: "bed-14", roomId: "rm-g2", bedNumber: "Bed 2-B", status: "available" },
    { id: "bed-15", roomId: "rm-g2", bedNumber: "Bed 2-C", status: "available" },
    { id: "bed-16", roomId: "rm-g2", bedNumber: "Bed 2-D", status: "reserved" },
  ];

  const feeStructures: FeeStructure[] = [
    {
      id: "fee-1",
      name: "Tuition & Academic Levy - JSS",
      classLevel: "JSS",
      termId: "term-1",
      amount: 65000,
      compulsory: true,
    },
    {
      id: "fee-2",
      name: "Tuition & Academic Levy - SSS",
      classLevel: "SSS",
      termId: "term-1",
      amount: 75000,
      compulsory: true,
    },
    {
      id: "fee-3",
      name: "ICT & E-Learning Fee",
      classLevel: "ALL",
      termId: "term-1",
      amount: 10000,
      compulsory: true,
    },
    {
      id: "fee-4",
      name: "PTA Development Levy",
      classLevel: "ALL",
      termId: "term-1",
      amount: 5000,
      compulsory: true,
    },
    {
      id: "fee-5",
      name: "Science Practical Levy",
      classLevel: "SSS",
      termId: "term-1",
      amount: 15000,
      compulsory: false,
    },
    {
      id: "fee-6",
      name: "Boarding & Meal Levy",
      classLevel: "ALL",
      termId: "term-1",
      amount: 85000,
      compulsory: false,
    },
  ];

  const invoices: Invoice[] = [];
  const payments: Payment[] = [];

  students.slice(0, 30).forEach((st, idx) => {
    const isJss = st.classSectionId.includes("jss");
    const tuition = isJss ? 65000 : 75000;
    const items = [
      {
        feeStructureId: isJss ? "fee-1" : "fee-2",
        name: isJss ? "Tuition & Academic Levy - JSS" : "Tuition & Academic Levy - SSS",
        amount: tuition,
      },
      { feeStructureId: "fee-3", name: "ICT & E-Learning Fee", amount: 10000 },
      { feeStructureId: "fee-4", name: "PTA Development Levy", amount: 5000 },
    ];
    if (!isJss) {
      items.push({ feeStructureId: "fee-5", name: "Science Practical Levy", amount: 15000 });
    }
    const totalAmount = items.reduce((sum, it) => sum + it.amount, 0);
    let paidAmount = 0;
    if (idx % 3 === 0) paidAmount = totalAmount;
    else if (idx % 3 === 1) paidAmount = Math.round(totalAmount * 0.5);
    else paidAmount = 0;

    const balance = totalAmount - paidAmount;
    const status: Invoice["status"] =
      balance === 0 ? "paid" : paidAmount > 0 ? "partial" : idx > 20 ? "overdue" : "unpaid";

    const invId = `inv-${idx + 1}`;
    invoices.push({
      id: invId,
      invoiceNo: `INV-2026-${String(idx + 1).padStart(4, "0")}`,
      studentId: st.id,
      termId: "term-1",
      dueDate: "2026-10-31",
      items,
      totalAmount,
      paidAmount,
      balance,
      status,
      createdAt: "2026-09-14",
    });

    if (paidAmount > 0) {
      payments.push({
        id: `pay-${idx + 1}`,
        receiptNo: `REC-2026-${String(idx + 1).padStart(4, "0")}`,
        invoiceId: invId,
        studentId: st.id,
        amount: paidAmount,
        method: idx % 2 === 0 ? "Bank Transfer" : "Card",
        reference: `ZEN-TX-${100000 + idx * 837}`,
        paymentDate: "2026-09-22",
        recordedBy: "Mal. Adamu Mohammed (Bursar)",
        notes:
          paidAmount === totalAmount
            ? "Full settlement of First Term fees."
            : "Part payment received.",
      });
    }
  });

  const staff: StaffMember[] = [
    {
      id: "stf-1",
      staffNo: "NTS-2021-001",
      name: "Mal. Adamu Mohammed",
      gender: "Male",
      department: "Bursary / Accounts",
      jobTitle: "Accountant / Bursar",
      phone: "+234 802 334 9901",
      email: "bursar@school.edu.ng",
      qualification: "B.Sc Accounting, ACA",
      employmentType: "Full-Time",
      employedOn: "2021-02-01",
      status: "active",
    },
    {
      id: "stf-2",
      staffNo: "NTS-2022-004",
      name: "Mrs. Fatima Kabir",
      gender: "Female",
      department: "Library",
      jobTitle: "Librarian",
      phone: "+234 803 556 1122",
      email: "librarian@school.edu.ng",
      qualification: "BLIS Library & Information Science",
      employmentType: "Full-Time",
      employedOn: "2022-04-15",
      status: "active",
    },
    {
      id: "stf-3",
      staffNo: "NTS-2020-008",
      name: "Nurse Maryam Garba",
      gender: "Female",
      department: "Health Services",
      jobTitle: "School Clinic Matron",
      phone: "+234 803 667 8899",
      email: "nurse@school.edu.ng",
      qualification: "RN, RM (Registered Nurse/Midwife)",
      employmentType: "Full-Time",
      employedOn: "2020-09-01",
      status: "active",
    },
    {
      id: "stf-4",
      staffNo: "NTS-2019-012",
      name: "Mal. Haruna Garba",
      gender: "Male",
      department: "Works & Transport",
      jobTitle: "Chief Transport Driver",
      phone: "+234 803 777 1122",
      email: "transport@school.edu.ng",
      qualification: "FRSC Class E Commercial Driving License",
      employmentType: "Full-Time",
      employedOn: "2019-03-10",
      status: "active",
    },
    {
      id: "stf-5",
      staffNo: "NTS-2018-005",
      name: "Mr. Patrick Nwosu",
      gender: "Male",
      department: "Security",
      jobTitle: "Chief Security Officer",
      phone: "+234 802 119 4455",
      email: "security@school.edu.ng",
      qualification: "Diploma in Criminology & Security Studies",
      employmentType: "Full-Time",
      employedOn: "2018-06-15",
      status: "active",
    },
    {
      id: "stf-6",
      staffNo: "NTS-2023-019",
      name: "Bilkisu Bello",
      gender: "Female",
      department: "Administration",
      jobTitle: "Confidential Secretary / Registrar Officer",
      phone: "+234 806 333 7788",
      email: "admin-office@school.edu.ng",
      qualification: "HND Office Technology & Management",
      employmentType: "Full-Time",
      employedOn: "2023-01-12",
      status: "active",
    },
    {
      id: "stf-7",
      staffNo: "NTS-2022-011",
      name: "Aliyu Bashir",
      gender: "Male",
      department: "Works & Transport",
      jobTitle: "Hostel Master / Estate Supervisor",
      phone: "+234 803 121 2121",
      email: "hostelmaster@school.edu.ng",
      qualification: "B.Tech Building Technology",
      employmentType: "Full-Time",
      employedOn: "2022-08-01",
      status: "active",
    },
    {
      id: "stf-8",
      staffNo: "NTS-2021-020",
      name: "Sani Yakubu",
      gender: "Male",
      department: "Academic",
      jobTitle: "Senior Science Laboratory Technologist",
      phone: "+234 807 444 5566",
      email: "labtech@school.edu.ng",
      qualification: "HND Science Laboratory Technology",
      employmentType: "Full-Time",
      employedOn: "2021-11-01",
      status: "active",
    },
  ];

  const broadcasts: BroadcastMessage[] = [
    {
      id: "bc-1",
      subject: "Welcome to 2026/2027 Academic Session",
      body: "Dear Parents/Guardians, Gombe International Secondary School welcomes all students back for First Term 2026/2027. Classes have commenced.",
      channel: "Both",
      targetAudience: "All Parents",
      sentAt: "2026-09-14T09:30:00Z",
      sentBy: "Principal's Office",
      totalRecipients: 60,
      deliveredCount: 58,
      failedCount: 2,
      status: "delivered",
    },
    {
      id: "bc-2",
      subject: "First Term School Fee Payment Notice",
      body: "Dear Parent, this is a friendly reminder that First Term school fees are due by 30 October 2026. Please disregard if already paid.",
      channel: "SMS",
      targetAudience: "Debtors Only",
      sentAt: "2026-10-05T11:00:00Z",
      sentBy: "Bursary Department",
      totalRecipients: 20,
      deliveredCount: 20,
      failedCount: 0,
      status: "delivered",
    },
    {
      id: "bc-3",
      subject: "Invitation to Termly PTA General Meeting",
      body: "Notice is hereby given of the First Term PTA General Meeting scheduled for Saturday, 21 November 2026 at 10:00 AM prompt in the School Multipurpose Hall.",
      channel: "Both",
      targetAudience: "All Parents",
      sentAt: "2026-10-18T12:15:00Z",
      sentBy: "PTA Secretariat",
      totalRecipients: 60,
      deliveredCount: 59,
      failedCount: 1,
      status: "delivered",
    },
  ];

  const messageTemplates: MessageTemplate[] = [
    {
      id: "tpl-1",
      name: "Term Tuition Fee Reminder",
      category: "Fee Reminder",
      body: "Dear [Guardian Name], kindly be reminded of the outstanding tuition fee of ₦[Amount] for your child [Student Name] ([Class]). Due date is [Due Date]. Thank you for your continued partnership.",
    },
    {
      id: "tpl-2",
      name: "Term Resumption Notice",
      category: "Term Resumption",
      body: "Dear Parents and Guardians, Gombe International Secondary School will resume for [Term Name] on [Date]. Boarders are expected on campus before 5:00 PM on Sunday.",
    },
    {
      id: "tpl-3",
      name: "PTA Meeting Alert",
      category: "General Notice",
      body: "The PTA Executive Committee cordially invites all parents to the general meeting scheduled for [Date] at [Time] in the School Hall. Your attendance is highly valued.",
    },
    {
      id: "tpl-4",
      name: "Exam Schedule & Preparation Notice",
      category: "Exam Schedule",
      body: "Dear Parent, Terminal Examinations commence on [Start Date]. Please ensure your ward revises thoroughly and adheres to examination timetable requirements.",
    },
    {
      id: "tpl-5",
      name: "Student Disciplinary Caution",
      category: "Discipline",
      body: "Dear [Guardian Name], your child [Student Name] was cautioned today regarding [Infraction]. Please discuss this with them to reinforce good school conduct.",
    },
  ];

  return {
    school,
    users,
    students,
    guardians,
    teachers,
    classes,
    sections,
    subjects,
    assignments,
    sessions,
    terms,
    schemes,
    components,
    attendanceSessions,
    attendanceRecords,
    submissions,
    scores,
    results: [],
    reportCards,
    notifications,
    auditLogs,
    settings: {
      gradeBands: DEFAULT_GRADE_BANDS,
      rankingMethod: "competition",
      includeIncompleteInRanking: false,
      passMark: 40,
      defaultAttendanceMode: "daily",
      allowedAttendanceStatuses: ["present", "absent", "late", "excused", "medical", "authorized"],
      currentSessionId: "ses-2026",
      currentTermId: "term-1",
      moduleFlags: DEFAULT_MODULE_FLAGS,
    },
    applications,
    promotions,
    timetables,
    exams,
    examCandidates,
    events,
    announcements,
    healthProfiles,
    medicalIncidents,
    disciplineRecords,
    books,
    borrowings,
    assets,
    vehicles,
    routes,
    hostels,
    rooms,
    beds,
    feeStructures,
    invoices,
    payments,
    staff,
    broadcasts,
    messageTemplates,
  };
}

export const SECTION_SUBJECT_FILTER = true;
