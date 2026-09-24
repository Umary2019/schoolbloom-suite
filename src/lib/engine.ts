/**
 * Result engine. Pure functions only — no React, no storage.
 * These are the calculations that a future backend will mirror.
 */
import type {
  AssessmentComponent,
  AttendanceRecord,
  GradeBand,
  ID,
  RankingMethod,
  Score,
  Subject,
  SubjectResult,
} from "@/types";

export const DEFAULT_GRADE_BANDS: GradeBand[] = [
  { grade: "A", min: 70, max: 100, remark: "Excellent" },
  { grade: "B", min: 60, max: 69, remark: "Very Good" },
  { grade: "C", min: 50, max: 59, remark: "Good" },
  { grade: "D", min: 45, max: 49, remark: "Fair" },
  { grade: "E", min: 40, max: 44, remark: "Pass" },
  { grade: "F", min: 0, max: 39, remark: "Fail" },
];

export function gradeFor(total: number, bands: GradeBand[]): GradeBand {
  const band = bands.find((b) => total >= b.min && total <= b.max);
  return band ?? { grade: "-", min: 0, max: 0, remark: "Not graded" };
}

/** Validates a single component score. Returns an error message or null. */
export function validateScore(
  value: number | null | undefined,
  component: AssessmentComponent,
): string | null {
  if (value === null || value === undefined) return null;
  if (Number.isNaN(value)) return "Score must be a number.";
  if (value < 0) return "Score cannot be negative.";
  if (value > component.maxScore)
    return `Score cannot exceed maximum score of ${component.maxScore}.`;
  return null;
}

export function componentsTotal(components: AssessmentComponent[]): number {
  return components.reduce((sum, c) => sum + c.maxScore, 0);
}

/** Builds a subject result from raw component values. */
export function buildSubjectResult(
  subjectId: ID,
  values: Record<ID, number | null>,
  components: AssessmentComponent[],
  bands: GradeBand[],
): SubjectResult {
  const ordered = [...components].sort((a, b) => a.order - b.order);
  const normalised: Record<ID, number | null> = {};
  let incomplete = false;
  let total = 0;
  let caTotal = 0;
  let examScore = 0;

  for (const c of ordered) {
    const raw = values?.[c.id];
    const value = raw === undefined || raw === null || Number.isNaN(raw) ? null : raw;
    normalised[c.id] = value;
    if (value === null) {
      // Missing scores are NEVER treated as zero — they flag the result incomplete.
      incomplete = true;
      continue;
    }
    total += value;
    if (c.isExam) examScore += value;
    else caTotal += value;
  }

  const band = gradeFor(total, bands);
  return {
    subjectId,
    components: normalised,
    caTotal,
    examScore,
    total,
    grade: incomplete ? "-" : band.grade,
    remark: incomplete ? "Incomplete" : band.remark,
    position: null,
    incomplete,
  };
}

/**
 * Ranks numeric values (higher is better).
 * competition -> 1, 2, 2, 4   |   dense -> 1, 2, 2, 3
 */
export function rank(values: number[], method: RankingMethod = "competition"): number[] {
  const sorted = [...new Set(values)].sort((a, b) => b - a);
  if (method === "dense") {
    return values.map((v) => sorted.indexOf(v) + 1);
  }
  return values.map((v) => values.filter((o) => o > v).length + 1);
}

export function ordinal(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}

export function attendancePercentage(records: AttendanceRecord[]): number {
  if (records.length === 0) return 0;
  const counted = records.filter(
    (r) => r.status === "present" || r.status === "late" || r.status === "excused",
  ).length;
  return Math.round((counted / records.length) * 1000) / 10;
}

export function averageOf(total: number, count: number): number {
  if (count === 0) return 0;
  return Math.round((total / count) * 100) / 100;
}

/** Scores that belong to a given submission, keyed by student. */
export function scoresByStudent(scores: Score[]): Record<ID, Score> {
  return Object.fromEntries(scores.map((s) => [s.studentId, s]));
}

export function subjectCountsForPosition(subject: Subject | undefined): boolean {
  return subject?.countsToPosition ?? true;
}

/** Percentage of students with every component filled in. */
export function completionPercentage(
  scores: Score[],
  components: AssessmentComponent[],
  studentCount: number,
): number {
  if (studentCount === 0) return 0;
  const complete = scores.filter((s) =>
    components.every((c) => {
      const v = s.values[c.id];
      return v !== null && v !== undefined;
    }),
  ).length;
  return Math.round((complete / studentCount) * 100);
}

const TRANSITIONS: Record<string, string[]> = {
  draft: ["calculated"],
  calculated: ["under_review", "draft"],
  under_review: ["approved", "draft"],
  approved: ["published", "under_review"],
  published: ["locked"],
  locked: ["draft"], // only via an audited "reopen" action
};

export function canTransition(from: string, to: string): boolean {
  return (TRANSITIONS[from] ?? []).includes(to);
}

export function isResultEditable(status: string): boolean {
  return status !== "locked" && status !== "published";
}

/** Timetable collision check between two period slots. */
export function checkTimetableClash(
  s1: {
    dayOfWeek: string;
    period: number;
    teacherId: string;
    room?: string;
    classSectionId: string;
  },
  s2: {
    dayOfWeek: string;
    period: number;
    teacherId: string;
    room?: string;
    classSectionId: string;
  },
): { clash: boolean; reason?: "teacher" | "room" | "section" } {
  if (s1.dayOfWeek !== s2.dayOfWeek || s1.period !== s2.period) {
    return { clash: false };
  }
  if (s1.teacherId === s2.teacherId) {
    return { clash: true, reason: "teacher" };
  }
  if (s1.room && s2.room && s1.room.trim().toLowerCase() === s2.room.trim().toLowerCase()) {
    return { clash: true, reason: "room" };
  }
  if (s1.classSectionId === s2.classSectionId) {
    return { clash: true, reason: "section" };
  }
  return { clash: false };
}

/** Exam schedule collision check (date overlap, time window overlap, venue or invigilator overlap). */
export function checkExamClash(
  e1: {
    examDate: string;
    startTime: string;
    endTime: string;
    hall?: string;
    invigilatorTeacherId: string;
  },
  e2: {
    examDate: string;
    startTime: string;
    endTime: string;
    hall?: string;
    invigilatorTeacherId: string;
  },
): { clash: boolean; reason?: "invigilator" | "hall" } {
  if (e1.examDate !== e2.examDate) return { clash: false };
  const overlaps = e1.startTime < e2.endTime && e2.startTime < e1.endTime;
  if (!overlaps) return { clash: false };

  if (e1.invigilatorTeacherId === e2.invigilatorTeacherId) {
    return { clash: true, reason: "invigilator" };
  }
  if (e1.hall && e2.hall && e1.hall.trim().toLowerCase() === e2.hall.trim().toLowerCase()) {
    return { clash: true, reason: "hall" };
  }
  return { clash: false };
}

/** Invoice balance and payment status calculation. */
export function calculateInvoiceBalance(
  totalAmount: number,
  paidAmount: number,
): { balance: number; status: "paid" | "partial" | "unpaid" } {
  const balance = Math.max(0, totalAmount - paidAmount);
  const status = balance === 0 ? "paid" : paidAmount > 0 ? "partial" : "unpaid";
  return { balance, status };
}

/** Library copy borrowing availability check. */
export function canBorrowBook(availableCopies: number): boolean {
  return availableCopies > 0;
}

/** Transport bus route capacity limit check. */
export function canAssignTransport(enrolledCount: number, vehicleCapacity: number): boolean {
  return enrolledCount < vehicleCapacity;
}
