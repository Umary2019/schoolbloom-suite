import { delay, getDb, mutate, nowIso, uid } from "@/lib/db";
import { attendancePercentage } from "@/lib/engine";
import type { AttendanceRecord, AttendanceStatus, ID } from "@/types";

export interface AttendanceSheetRow {
  studentId: ID;
  name: string;
  admissionNo: string;
  status: AttendanceStatus;
  note?: string;
}

export interface AttendanceSheet {
  sessionId?: ID;
  date: string;
  classSectionId: ID;
  mode: "daily" | "period";
  subjectId?: ID;
  period?: number;
  status: "draft" | "submitted" | "empty";
  rows: AttendanceSheetRow[];
}

function findSession(params: {
  date: string;
  classSectionId: ID;
  mode: "daily" | "period";
  subjectId?: ID;
  period?: number;
}) {
  return getDb().attendanceSessions.find(
    (s) =>
      s.date === params.date &&
      s.classSectionId === params.classSectionId &&
      s.mode === params.mode &&
      (params.mode === "daily" ||
        (s.subjectId === params.subjectId && s.period === params.period)),
  );
}

export const attendanceService = {
  getAttendance(params: {
    date: string;
    classSectionId: ID;
    mode: "daily" | "period";
    subjectId?: ID;
    period?: number;
  }): AttendanceSheet {
    const db = getDb();
    const session = findSession(params);
    const roster = db.students
      .filter((s) => s.classSectionId === params.classSectionId && s.status === "active")
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
    const records = session
      ? db.attendanceRecords.filter((r) => r.sessionId === session.id)
      : [];
    return {
      sessionId: session?.id,
      date: params.date,
      classSectionId: params.classSectionId,
      mode: params.mode,
      subjectId: params.subjectId,
      period: params.period,
      status: session ? session.status : "empty",
      rows: roster.map((s) => {
        const record = records.find((r) => r.studentId === s.id);
        return {
          studentId: s.id,
          name: `${s.firstName} ${s.lastName}`,
          admissionNo: s.admissionNo,
          status: record?.status ?? "present",
          note: record?.note,
        };
      }),
    };
  },

  async saveAttendance(
    sheet: AttendanceSheet,
    opts: { submit?: boolean; termId: ID; markedBy?: ID },
  ) {
    await delay();
    mutate((db) => {
      let session = db.attendanceSessions.find(
        (s) =>
          s.date === sheet.date &&
          s.classSectionId === sheet.classSectionId &&
          s.mode === sheet.mode &&
          (sheet.mode === "daily" ||
            (s.subjectId === sheet.subjectId && s.period === sheet.period)),
      );
      if (!session) {
        session = {
          id: uid("ats"),
          date: sheet.date,
          classSectionId: sheet.classSectionId,
          termId: opts.termId,
          mode: sheet.mode,
          subjectId: sheet.subjectId,
          period: sheet.period,
          status: opts.submit ? "submitted" : "draft",
          markedBy: opts.markedBy,
          markedAt: nowIso(),
        };
        db.attendanceSessions.push(session);
      } else {
        session!.status = opts.submit ? "submitted" : session.status;
        session.markedAt = nowIso();
        session.markedBy = opts.markedBy ?? session.markedBy;
      }
      const sessionId = session!.id;
      db.attendanceRecords = db.attendanceRecords.filter((r) => r.sessionId !== sessionId);
      for (const row of sheet.rows) {
        db.attendanceRecords.push({
          id: uid("atr"),
          sessionId,
          studentId: row.studentId,
          status: row.status,
          note: row.note,
        });
      }
    });
  },

  getStudentAttendance(studentId: ID) {
    const db = getDb();
    const records = db.attendanceRecords.filter((r) => r.studentId === studentId);
    const withDates = records
      .map((r) => {
        const session = db.attendanceSessions.find((s) => s.id === r.sessionId);
        return { ...r, date: session?.date ?? "", mode: session?.mode ?? "daily" };
      })
      .filter((r) => r.date)
      .sort((a, b) => b.date.localeCompare(a.date));
    const daily = withDates.filter((r) => r.mode === "daily");
    const count = (status: AttendanceStatus) => daily.filter((r) => r.status === status).length;
    return {
      records: withDates,
      percentage: attendancePercentage(daily as AttendanceRecord[]),
      present: count("present"),
      absent: count("absent"),
      late: count("late"),
      excused: count("excused") + count("medical") + count("authorized"),
      total: daily.length,
    };
  },

  getSectionAttendance(sectionId: ID) {
    const db = getDb();
    const sessions = db.attendanceSessions.filter(
      (s) => s.classSectionId === sectionId && s.mode === "daily",
    );
    const ids = new Set(sessions.map((s) => s.id));
    const records = db.attendanceRecords.filter((r) => ids.has(r.sessionId));
    const byDate = sessions
      .map((s) => {
        const day = db.attendanceRecords.filter((r) => r.sessionId === s.id);
        return {
          date: s.date,
          present: day.filter((r) => r.status === "present").length,
          absent: day.filter((r) => r.status === "absent").length,
          late: day.filter((r) => r.status === "late").length,
          total: day.length,
          percentage: attendancePercentage(day),
        };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
    return { percentage: attendancePercentage(records), days: byDate, records };
  },

  /** School-wide numbers for the dashboard. */
  getDailySummary(date?: string) {
    const db = getDb();
    const latest =
      date ??
      [...db.attendanceSessions]
        .filter((s) => s.mode === "daily")
        .sort((a, b) => b.date.localeCompare(a.date))[0]?.date ??
      "";
    const sessions = db.attendanceSessions.filter((s) => s.date === latest && s.mode === "daily");
    const ids = new Set(sessions.map((s) => s.id));
    const records = db.attendanceRecords.filter((r) => ids.has(r.sessionId));
    const count = (status: AttendanceStatus) => records.filter((r) => r.status === status).length;
    return {
      date: latest,
      present: count("present"),
      absent: count("absent"),
      late: count("late"),
      excused: count("excused") + count("medical") + count("authorized"),
      total: records.length,
      percentage: attendancePercentage(records),
    };
  },

  /** Attendance trend across the last N marked school days. */
  getTrend(limit = 10) {
    const db = getDb();
    const dates = [...new Set(db.attendanceSessions.filter((s) => s.mode === "daily").map((s) => s.date))]
      .sort()
      .slice(-limit);
    return dates.map((date) => {
      const summary = attendanceService.getDailySummary(date);
      return { date: date.slice(5), percentage: summary.percentage, absent: summary.absent };
    });
  },
};
