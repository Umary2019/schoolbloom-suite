import { delay, getDb, mutate, uid } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import type { AttendanceRecord, AttendanceSession, ID } from "@/types";
import type { AttendanceRepository } from "./types";

export class MockAttendanceRepository implements AttendanceRepository {
  async getSessions(): Promise<AttendanceSession[]> {
    return [...getDb().attendanceSessions];
  }

  async getRecords(sessionId?: ID): Promise<AttendanceRecord[]> {
    if (sessionId) {
      return getDb().attendanceRecords.filter((r) => r.sessionId === sessionId);
    }
    return [...getDb().attendanceRecords];
  }

  async saveSession(
    session: Omit<AttendanceSession, "id">,
    records: Omit<AttendanceRecord, "id" | "sessionId">[],
  ): Promise<ID> {
    await delay();
    const sessionId = uid("att-ses");
    mutate((db) => {
      db.attendanceSessions.unshift({ ...session, id: sessionId });
      records.forEach((r) => {
        db.attendanceRecords.push({
          ...r,
          id: uid("att-rec"),
          sessionId,
        });
      });
    });
    return sessionId;
  }
}

export class SupabaseAttendanceRepository implements AttendanceRepository {
  async getSessions(): Promise<AttendanceSession[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("attendance_sessions").select("*");
    if (error) throw error;
    return (data as AttendanceSession[]) ?? [];
  }

  async getRecords(sessionId?: ID): Promise<AttendanceRecord[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let query = (supabase.from as any)("attendance_records").select("*");
    if (sessionId) {
      query = query.eq("session_id", sessionId);
    }
    const { data, error } = await query;
    if (error) throw error;
    return (data as AttendanceRecord[]) ?? [];
  }

  async saveSession(
    session: Omit<AttendanceSession, "id">,
    records: Omit<AttendanceRecord, "id" | "sessionId">[],
  ): Promise<ID> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: createdSession, error: sErr } = await (supabase.from as any)(
      "attendance_sessions",
    )
      .insert(session)
      .select("id")
      .single();
    if (sErr) throw sErr;

    const session_id = createdSession.id;
    const formattedRecords = records.map((r) => ({
      ...r,
      session_id,
    }));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: rErr } = await (supabase.from as any)("attendance_records").insert(
      formattedRecords,
    );
    if (rErr) throw rErr;

    return session_id;
  }
}
