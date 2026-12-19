import assert from "node:assert";
import test from "node:test";
import {
  attendancePercentage,
  averageOf,
  buildSubjectResult,
  calculateInvoiceBalance,
  canAssignTransport,
  canBorrowBook,
  canTransition,
  checkExamClash,
  checkTimetableClash,
  completionPercentage,
  DEFAULT_GRADE_BANDS,
  gradeFor,
  isResultEditable,
  ordinal,
  rank,
  validateScore,
} from "./engine.ts";
import type { AssessmentComponent, AttendanceRecord } from "../types/index.ts";
import { buildSeed } from "../mock/seed.ts";

test("Seed remains compatible with dependent student-based records", () => {
  const seed = buildSeed();

  assert.ok(seed.students.length >= 10, "seed must include enough students for dependent records");
  assert.ok(
    seed.guardians.length >= 10,
    "seed must include enough guardians for dependent records",
  );
  assert.ok(seed.students[9]?.id, "student index 9 must be defined");
  assert.ok(seed.guardians[9]?.id, "guardian index 9 must be defined");
  assert.ok(seed.medicalIncidents.length > 0, "seed must include care records");
});

test("Score Validation", () => {
  const comp: AssessmentComponent = {
    id: "cmp-exm",
    schemeId: "sch-1",
    name: "Examination",
    shortName: "EXM",
    maxScore: 70,
    order: 4,
    isExam: true,
  };

  assert.strictEqual(validateScore(null, comp), null);
  assert.strictEqual(validateScore(undefined, comp), null);
  assert.strictEqual(validateScore(50, comp), null);
  assert.strictEqual(validateScore(70, comp), null);
  assert.strictEqual(validateScore(0, comp), null);

  assert.strictEqual(validateScore(-5, comp), "Score cannot be negative.");
  assert.strictEqual(validateScore(75, comp), "Score cannot exceed maximum score of 70.");
  assert.strictEqual(validateScore(NaN, comp), "Score must be a number.");
});

test("Grade Calculations & Remarks", () => {
  assert.strictEqual(gradeFor(95, DEFAULT_GRADE_BANDS).grade, "A");
  assert.strictEqual(gradeFor(70, DEFAULT_GRADE_BANDS).grade, "A");
  assert.strictEqual(gradeFor(69, DEFAULT_GRADE_BANDS).grade, "B");
  assert.strictEqual(gradeFor(60, DEFAULT_GRADE_BANDS).grade, "B");
  assert.strictEqual(gradeFor(55, DEFAULT_GRADE_BANDS).grade, "C");
  assert.strictEqual(gradeFor(48, DEFAULT_GRADE_BANDS).grade, "D");
  assert.strictEqual(gradeFor(42, DEFAULT_GRADE_BANDS).grade, "E");
  assert.strictEqual(gradeFor(35, DEFAULT_GRADE_BANDS).grade, "F");
  assert.strictEqual(gradeFor(0, DEFAULT_GRADE_BANDS).grade, "F");
});

test("Subject Result Calculation & Incomplete Scores", () => {
  const components: AssessmentComponent[] = [
    {
      id: "c1",
      schemeId: "s1",
      name: "CA 1",
      shortName: "CA1",
      maxScore: 10,
      order: 1,
      isExam: false,
    },
    {
      id: "c2",
      schemeId: "s1",
      name: "CA 2",
      shortName: "CA2",
      maxScore: 10,
      order: 2,
      isExam: false,
    },
    {
      id: "c3",
      schemeId: "s1",
      name: "Assignment",
      shortName: "ASG",
      maxScore: 10,
      order: 3,
      isExam: false,
    },
    {
      id: "c4",
      schemeId: "s1",
      name: "Examination",
      shortName: "EXM",
      maxScore: 70,
      order: 4,
      isExam: true,
    },
  ];

  // Complete subject result
  const completeValues = { c1: 8, c2: 9, c3: 7, c4: 56 };
  const res1 = buildSubjectResult("sub-1", completeValues, components, DEFAULT_GRADE_BANDS);
  assert.strictEqual(res1.caTotal, 24);
  assert.strictEqual(res1.examScore, 56);
  assert.strictEqual(res1.total, 80);
  assert.strictEqual(res1.grade, "A");
  assert.strictEqual(res1.incomplete, false);

  // Missing examination score -> result must be marked INCOMPLETE, not zero!
  const missingExamValues = { c1: 8, c2: 9, c3: 7, c4: null };
  const res2 = buildSubjectResult("sub-1", missingExamValues, components, DEFAULT_GRADE_BANDS);
  assert.strictEqual(res2.incomplete, true);
  assert.strictEqual(res2.grade, "-");
  assert.strictEqual(res2.remark, "Incomplete");
});

test("Competition vs Dense Ranking (Specification Section 55 Test Case)", () => {
  // Test case from requirements:
  // Student A = 90
  // Student B = 85
  // Student C = 85
  // Student D = 80
  const scores = [90, 85, 85, 80];

  // Competition ranking must produce: 1st, 2nd, 2nd, 4th
  const compRanks = rank(scores, "competition");
  assert.deepStrictEqual(compRanks, [1, 2, 2, 4]);

  // Dense ranking must produce: 1st, 2nd, 2nd, 3rd
  const denseRanks = rank(scores, "dense");
  assert.deepStrictEqual(denseRanks, [1, 2, 2, 3]);
});

test("Ordinal Strings", () => {
  assert.strictEqual(ordinal(1), "1st");
  assert.strictEqual(ordinal(2), "2nd");
  assert.strictEqual(ordinal(3), "3rd");
  assert.strictEqual(ordinal(4), "4th");
  assert.strictEqual(ordinal(11), "11th");
  assert.strictEqual(ordinal(12), "12th");
  assert.strictEqual(ordinal(13), "13th");
  assert.strictEqual(ordinal(21), "21st");
  assert.strictEqual(ordinal(22), "22nd");
  assert.strictEqual(ordinal(null), "—");
});

test("Attendance Percentage Calculation", () => {
  const records: AttendanceRecord[] = [
    { id: "1", sessionId: "s1", studentId: "st1", status: "present" },
    { id: "2", sessionId: "s2", studentId: "st1", status: "present" },
    { id: "3", sessionId: "s3", studentId: "st1", status: "late" },
    { id: "4", sessionId: "s4", studentId: "st1", status: "excused" },
    { id: "5", sessionId: "s5", studentId: "st1", status: "absent" },
  ];

  // 4 out of 5 sessions counted as attended = 80%
  assert.strictEqual(attendancePercentage(records), 80);
});

test("Average Calculation", () => {
  assert.strictEqual(averageOf(350, 5), 70);
  assert.strictEqual(averageOf(355, 5), 71);
  assert.strictEqual(averageOf(0, 0), 0);
});

test("Result Workflow & Lock State Transitions", () => {
  assert.strictEqual(canTransition("draft", "calculated"), true);
  assert.strictEqual(canTransition("calculated", "under_review"), true);
  assert.strictEqual(canTransition("under_review", "approved"), true);
  assert.strictEqual(canTransition("approved", "published"), true);
  assert.strictEqual(canTransition("published", "locked"), true);
  assert.strictEqual(canTransition("locked", "draft"), true); // only via audited reopen
  assert.strictEqual(canTransition("draft", "locked"), false);

  assert.strictEqual(isResultEditable("draft"), true);
  assert.strictEqual(isResultEditable("calculated"), true);
  assert.strictEqual(isResultEditable("published"), false);
  assert.strictEqual(isResultEditable("locked"), false);
});

test("Timetable Collision Detection", () => {
  const slot1 = {
    dayOfWeek: "Monday",
    period: 1,
    teacherId: "teacher-1",
    room: "Room 101",
    classSectionId: "sec-jss1-a",
  };

  // Different day: no clash
  assert.deepStrictEqual(
    checkTimetableClash(slot1, {
      ...slot1,
      dayOfWeek: "Tuesday",
    }),
    { clash: false },
  );

  // Different period: no clash
  assert.deepStrictEqual(
    checkTimetableClash(slot1, {
      ...slot1,
      period: 2,
    }),
    { clash: false },
  );

  // Same day and period, same teacher: teacher clash
  assert.deepStrictEqual(
    checkTimetableClash(slot1, {
      dayOfWeek: "Monday",
      period: 1,
      teacherId: "teacher-1",
      room: "Room 102",
      classSectionId: "sec-jss1-b",
    }),
    { clash: true, reason: "teacher" },
  );

  // Same day and period, different teacher, same room (case-insensitive): room clash
  assert.deepStrictEqual(
    checkTimetableClash(slot1, {
      dayOfWeek: "Monday",
      period: 1,
      teacherId: "teacher-2",
      room: "room 101 ",
      classSectionId: "sec-jss1-b",
    }),
    { clash: true, reason: "room" },
  );

  // Same day and period, different teacher, different room, same section: section clash
  assert.deepStrictEqual(
    checkTimetableClash(slot1, {
      dayOfWeek: "Monday",
      period: 1,
      teacherId: "teacher-2",
      room: "Room 202",
      classSectionId: "sec-jss1-a",
    }),
    { clash: true, reason: "section" },
  );

  // No conflict
  assert.deepStrictEqual(
    checkTimetableClash(slot1, {
      dayOfWeek: "Monday",
      period: 1,
      teacherId: "teacher-2",
      room: "Room 202",
      classSectionId: "sec-jss1-b",
    }),
    { clash: false },
  );
});

test("Exam Schedule Collision Detection", () => {
  const exam1 = {
    examDate: "2026-07-15",
    startTime: "09:00",
    endTime: "11:00",
    hall: "Assembly Hall",
    invigilatorTeacherId: "teacher-1",
  };

  // Different date: no clash
  assert.deepStrictEqual(
    checkExamClash(exam1, {
      ...exam1,
      examDate: "2026-07-16",
    }),
    { clash: false },
  );

  // Non-overlapping time slot: no clash
  assert.deepStrictEqual(
    checkExamClash(exam1, {
      ...exam1,
      startTime: "11:00",
      endTime: "13:00",
    }),
    { clash: false },
  );

  // Overlapping time slot with same invigilator: invigilator clash
  assert.deepStrictEqual(
    checkExamClash(exam1, {
      examDate: "2026-07-15",
      startTime: "10:00",
      endTime: "12:00",
      hall: "Science Lab",
      invigilatorTeacherId: "teacher-1",
    }),
    { clash: true, reason: "invigilator" },
  );

  // Overlapping time slot with same hall (case-insensitive): hall clash
  assert.deepStrictEqual(
    checkExamClash(exam1, {
      examDate: "2026-07-15",
      startTime: "10:30",
      endTime: "11:30",
      hall: "assembly hall",
      invigilatorTeacherId: "teacher-2",
    }),
    { clash: true, reason: "hall" },
  );

  // Overlapping time slot, different invigilator & hall: no clash
  assert.deepStrictEqual(
    checkExamClash(exam1, {
      examDate: "2026-07-15",
      startTime: "10:00",
      endTime: "12:00",
      hall: "Library Hall",
      invigilatorTeacherId: "teacher-2",
    }),
    { clash: false },
  );
});

test("Invoice Balance & Status Calculations", () => {
  // Completely unpaid
  assert.deepStrictEqual(calculateInvoiceBalance(50000, 0), {
    balance: 50000,
    status: "unpaid",
  });

  // Partially paid
  assert.deepStrictEqual(calculateInvoiceBalance(50000, 20000), {
    balance: 30000,
    status: "partial",
  });

  // Fully paid
  assert.deepStrictEqual(calculateInvoiceBalance(50000, 50000), {
    balance: 0,
    status: "paid",
  });

  // Overpaid handles gracefully without negative balance
  assert.deepStrictEqual(calculateInvoiceBalance(50000, 60000), {
    balance: 0,
    status: "paid",
  });
});

test("Library Borrowing Eligibility", () => {
  assert.strictEqual(canBorrowBook(5), true);
  assert.strictEqual(canBorrowBook(1), true);
  assert.strictEqual(canBorrowBook(0), false);
  assert.strictEqual(canBorrowBook(-1), false);
});

test("Transport Capacity Check", () => {
  assert.strictEqual(canAssignTransport(30, 35), true);
  assert.strictEqual(canAssignTransport(34, 35), true);
  assert.strictEqual(canAssignTransport(35, 35), false);
  assert.strictEqual(canAssignTransport(36, 35), false);
});
