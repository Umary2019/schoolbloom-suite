/**
 * Deterministic mock data for the demo school.
 * Everything below is generated once and then persisted to localStorage,
 * so demo edits survive a page refresh.
 */
import type {
  AcademicSession,
  AssessmentComponent,
  AssessmentScheme,
  AttendanceRecord,
  AttendanceSession,
  AuditLog,
  AppNotification,
  ClassSection,
  Database,
  Guardian,
  ID,
  ReportCard,
  SchoolClass,
  Score,
  ScoreSubmission,
  Student,
  Subject,
  Teacher,
  TeacherAssignment,
  Term,
  User,
} from "@/types";
import { DEFAULT_GRADE_BANDS } from "@/lib/engine";

/** Small deterministic PRNG so the demo data is identical on every machine. */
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
      email: "admin@school.demo",
      role: "administrator",
      status: "active",
      phone: "+234 803 441 7720",
    },
    {
      id: "usr-2",
      name: "Dr. Ibrahim Danjuma",
      email: "principal@school.demo",
      role: "principal",
      status: "active",
    },
    {
      id: "usr-3",
      name: "Mrs. Hauwa Aliyu",
      email: "exam@school.demo",
      role: "exam_officer",
      status: "active",
    },
    {
      id: "usr-4",
      name: teachers[0].name,
      email: "teacher@school.demo",
      role: "teacher",
      status: "active",
      linkedId: teachers[0].id,
    },
    {
      id: "usr-5",
      name: teachers[2].name,
      email: "formmaster@school.demo",
      role: "form_master",
      status: "active",
      linkedId: teachers[2].id,
    },
    {
      id: "usr-6",
      name: guardians[0].name,
      email: "parent@school.demo",
      role: "parent",
      status: "active",
      linkedId: guardians[0].id,
    },
    {
      id: "usr-7",
      name: `${students[0].firstName} ${students[0].lastName}`,
      email: "student@school.demo",
      role: "student",
      status: "active",
      linkedId: students[0].id,
    },
  ];
  // The form master demo user must actually own a class.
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
    },
  };
}

export const SECTION_SUBJECT_FILTER = true;
