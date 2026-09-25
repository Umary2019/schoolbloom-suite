import { delay, getDb, mutate, uid } from "@/lib/db";
import { attendancePercentage } from "@/lib/engine";
import { formatSupabaseError } from "@/lib/errorUtils";
import { supabase } from "@/lib/supabase/client";
import { authService } from "@/services/authService";
import type { Database } from "@/types/database.types";
import type { AttendanceRecord, AttendanceSession, AttendanceStatus, ID } from "@/types";
import type {
  AttendanceReportData,
  AttendanceReportFilter,
  AttendanceRepository,
  ClassAttendanceSummary,
  StudentAttendanceSummary,
} from "./types";

export class MockAttendanceRepository implements AttendanceRepository {
  async getSessions(filters?: {
    classSectionId?: ID;
    date?: string;
    mode?: "daily" | "period";
    termId?: ID;
  }): Promise<AttendanceSession[]> {
    let sessions = [...getDb().attendanceSessions];
    if (filters?.classSectionId) {
      sessions = sessions.filter((s) => s.classSectionId === filters.classSectionId);
    }
    if (filters?.date) {
      sessions = sessions.filter((s) => s.date === filters.date);
    }
    if (filters?.mode) {
      sessions = sessions.filter((s) => s.mode === filters.mode);
    }
    if (filters?.termId) {
      sessions = sessions.filter((s) => s.termId === filters.termId);
    }
    return sessions;
  }

  async getSession(id: ID): Promise<AttendanceSession | undefined> {
    return getDb().attendanceSessions.find((s) => s.id === id);
  }

  async createSession(data: Omit<AttendanceSession, "id">): Promise<ID> {
    await delay();
    const id = uid("ats");
    mutate((db) => {
      db.attendanceSessions.unshift({ ...data, id });
    });
    return id;
  }

  async updateSession(id: ID, data: Partial<AttendanceSession>): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.attendanceSessions.findIndex((s) => s.id === id);
      if (idx >= 0) {
        db.attendanceSessions[idx] = { ...db.attendanceSessions[idx], ...data };
      }
    });
  }

  async getRecords(sessionId?: ID): Promise<AttendanceRecord[]> {
    if (sessionId) {
      return getDb().attendanceRecords.filter((r) => r.sessionId === sessionId);
    }
    return [...getDb().attendanceRecords];
  }

  async saveRecords(
    sessionId: ID,
    records: { studentId: ID; status: AttendanceStatus; note?: string }[],
  ): Promise<void> {
    await delay();
    mutate((db) => {
      db.attendanceRecords = db.attendanceRecords.filter((r) => r.sessionId !== sessionId);
      records.forEach((r) => {
        db.attendanceRecords.push({
          id: uid("atr"),
          sessionId,
          studentId: r.studentId,
          status: r.status,
          note: r.note,
        });
      });
    });
  }

  async updateRecord(id: ID, data: Partial<AttendanceRecord>): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.attendanceRecords.findIndex((r) => r.id === id);
      if (idx >= 0) {
        db.attendanceRecords[idx] = { ...db.attendanceRecords[idx], ...data };
      }
    });
  }

  async saveSession(
    session: Omit<AttendanceSession, "id">,
    records: Omit<AttendanceRecord, "id" | "sessionId">[],
  ): Promise<ID> {
    await delay();
    const db = getDb();
    const existing = db.attendanceSessions.find(
      (s) =>
        s.date === session.date &&
        s.classSectionId === session.classSectionId &&
        s.mode === session.mode &&
        (session.mode === "daily" ||
          (s.subjectId === session.subjectId && s.period === session.period)),
    );

    let sessionId = existing?.id;
    if (!sessionId) {
      sessionId = uid("ats");
      mutate((state) => {
        state.attendanceSessions.unshift({ ...session, id: sessionId! });
      });
    } else {
      mutate((state) => {
        const idx = state.attendanceSessions.findIndex((s) => s.id === sessionId);
        if (idx >= 0) {
          state.attendanceSessions[idx] = {
            ...state.attendanceSessions[idx],
            ...session,
            status: session.status || state.attendanceSessions[idx].status,
          };
        }
      });
    }

    await this.saveRecords(
      sessionId,
      records.map((r) => ({
        studentId: r.studentId,
        status: r.status,
        note: r.note,
      })),
    );

    return sessionId;
  }

  async getStudentAttendance(studentId: ID): Promise<StudentAttendanceSummary> {
    const db = getDb();
    const records = db.attendanceRecords.filter((r) => r.studentId === studentId);
    const withDates = records
      .map((r) => {
        const session = db.attendanceSessions.find((s) => s.id === r.sessionId);
        return {
          ...r,
          date: session?.date ?? "",
          mode: (session?.mode ?? "daily") as "daily" | "period",
        };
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
  }

  async getClassAttendance(classSectionId: ID): Promise<ClassAttendanceSummary> {
    const db = getDb();
    const sessions = db.attendanceSessions.filter(
      (s) => s.classSectionId === classSectionId && s.mode === "daily",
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
  }

  async getAttendanceReports(params: AttendanceReportFilter): Promise<AttendanceReportData> {
    const db = getDb();
    const targetDate = params.date || new Date().toISOString().slice(0, 10);
    const sections = db.sections;

    // Daily summary
    const sessionsOnDate = db.attendanceSessions.filter(
      (s) => s.date === targetDate && s.mode === "daily",
    );
    const dateSessionIds = new Set(sessionsOnDate.map((s) => s.id));
    const dateRecords = db.attendanceRecords.filter((r) => dateSessionIds.has(r.sessionId));
    const count = (status: AttendanceStatus) =>
      dateRecords.filter((r) => r.status === status).length;

    const dailySummary = {
      date: targetDate,
      present: count("present"),
      absent: count("absent"),
      late: count("late"),
      excused: count("excused") + count("medical") + count("authorized"),
      total: dateRecords.length,
      percentage: attendancePercentage(dateRecords),
    };

    // Class breakdowns
    const classBreakdowns = sections.map((s) => {
      const classSessions = db.attendanceSessions.filter(
        (ses) => ses.classSectionId === s.id && ses.mode === "daily",
      );
      const cIds = new Set(classSessions.map((ses) => ses.id));
      const cRecords = db.attendanceRecords.filter((r) => cIds.has(r.sessionId));
      return {
        id: s.id,
        name: s.name,
        percentage: attendancePercentage(cRecords),
        recordedDays: classSessions.length,
      };
    });

    // Student breakdowns
    const secId = params.classSectionId || sections[0]?.id;
    const students = secId ? db.students.filter((st) => st.classSectionId === secId) : [];
    const studentBreakdowns = students.map((st) => {
      const stRecords = db.attendanceRecords.filter((r) => r.studentId === st.id);
      const withDates = stRecords
        .map((r) => {
          const session = db.attendanceSessions.find((s) => s.id === r.sessionId);
          return { ...r, mode: session?.mode ?? "daily" };
        })
        .filter((r) => r.mode === "daily");
      const stCount = (status: AttendanceStatus) =>
        withDates.filter((r) => r.status === status).length;
      return {
        id: st.id,
        name: `${st.firstName} ${st.lastName}`,
        admissionNo: st.admissionNo,
        percentage: attendancePercentage(withDates as AttendanceRecord[]),
        present: stCount("present"),
        absent: stCount("absent"),
        late: stCount("late"),
        excused: stCount("excused") + stCount("medical") + stCount("authorized"),
        total: withDates.length,
      };
    });

    return { dailySummary, classBreakdowns, studentBreakdowns };
  }
}

export class SupabaseAttendanceRepository implements AttendanceRepository {
  private getSchoolId(): string {
    const school = authService.getActiveSchool();
    if (!school?.id) {
      throw new Error("No active school selected. Please sign in to an active school.");
    }
    return school.id;
  }

  private async getProfileId(): Promise<string> {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.id) throw new Error("User is not authenticated with Supabase.");
    return user.id;
  }

  /**
   * Resolves the teacher_id foreign key for an attendance session.
   * If the current user is a teacher or form master with a teachers table row, use that.
   * Otherwise (admin / exam officer), resolve the teacher assigned to this section or the first school teacher.
   */
  private async resolveTeacherId(classSectionId: string, subjectId?: string): Promise<string> {
    const schoolId = this.getSchoolId();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user?.id) {
      // 1. Check if authenticated user has a teacher record
      const { data: userTeacher } = await supabase
        .from("teachers")
        .select("id")
        .eq("user_id", user.id)
        .eq("school_id", schoolId)
        .maybeSingle();

      if (userTeacher?.id) return userTeacher.id;
    }

    // 2. If subject specified, check teacher assignment for that subject and section
    if (subjectId) {
      const { data: subjectAssignment } = await supabase
        .from("teacher_assignments")
        .select("teacher_id, class_subjects!inner(class_section_id, subject_id)")
        .eq("class_subjects.class_section_id", classSectionId)
        .eq("class_subjects.subject_id", subjectId)
        .limit(1)
        .maybeSingle();
      if (subjectAssignment?.teacher_id) return subjectAssignment.teacher_id;
    }

    // 3. Check any teacher assigned to this section
    const { data: sectionAssignment } = await supabase
      .from("teacher_assignments")
      .select("teacher_id, class_subjects!inner(class_section_id)")
      .eq("class_subjects.class_section_id", classSectionId)
      .limit(1)
      .maybeSingle();
    if (sectionAssignment?.teacher_id) return sectionAssignment.teacher_id;

    // 4. Check class_section's form master if they have a teacher record
    const { data: section } = await supabase
      .from("class_sections")
      .select("form_master_id")
      .eq("id", classSectionId)
      .maybeSingle();
    if (section?.form_master_id) {
      const { data: fmTeacher } = await supabase
        .from("teachers")
        .select("id")
        .or(`id.eq.${section.form_master_id},user_id.eq.${section.form_master_id}`)
        .maybeSingle();
      if (fmTeacher?.id) return fmTeacher.id;
    }

    // 5. Fallback to first teacher in the school
    const { data: schoolTeacher } = await supabase
      .from("teachers")
      .select("id")
      .eq("school_id", schoolId)
      .limit(1)
      .maybeSingle();
    if (schoolTeacher?.id) return schoolTeacher.id;

    throw new Error("No teacher profile found for this school to record attendance.");
  }

  private async resolveTermId(): Promise<string> {
    const schoolId = this.getSchoolId();
    const { data: currentTerm } = await supabase
      .from("terms")
      .select("id")
      .eq("school_id", schoolId)
      .eq("is_current", true)
      .limit(1)
      .maybeSingle();

    if (currentTerm?.id) return currentTerm.id;

    const { data: anyTerm } = await supabase
      .from("terms")
      .select("id")
      .eq("school_id", schoolId)
      .order("start_date", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (anyTerm?.id) return anyTerm.id;
    throw new Error("No academic term found for this school.");
  }

  private async getEnrollmentMapForSection(
    classSectionId: string,
    schoolId: string,
  ): Promise<Map<string, string>> {
    const { data, error } = await supabase
      .from("student_enrollments")
      .select("id, student_id")
      .eq("class_section_id", classSectionId)
      .eq("school_id", schoolId)
      .eq("status", "ACTIVE");

    if (error) throw new Error(formatSupabaseError(error));
    const map = new Map<string, string>();
    (data || []).forEach((e) => map.set(e.student_id, e.id));
    return map;
  }

  async getSessions(filters?: {
    classSectionId?: ID;
    date?: string;
    mode?: "daily" | "period";
    termId?: ID;
  }): Promise<AttendanceSession[]> {
    const schoolId = this.getSchoolId();
    let query = supabase.from("attendance_sessions").select("*").eq("school_id", schoolId);

    if (filters?.classSectionId) query = query.eq("class_section_id", filters.classSectionId);
    if (filters?.date) query = query.eq("attendance_date", filters.date);
    if (filters?.mode) {
      query = query.eq("session_type", filters.mode === "period" ? "PERIOD" : "DAILY");
    }
    if (filters?.termId) query = query.eq("term_id", filters.termId);

    const { data, error } = await query.order("attendance_date", { ascending: false });
    if (error) throw new Error(formatSupabaseError(error));

    return (data || []).map((row) => ({
      id: row.id,
      date: row.attendance_date,
      classSectionId: row.class_section_id,
      termId: row.term_id,
      mode: row.session_type === "PERIOD" ? "period" : "daily",
      subjectId: row.subject_id || undefined,
      period: row.period_number || undefined,
      status: row.status.toLowerCase() as "draft" | "submitted",
      markedBy: row.teacher_id,
      markedAt: row.updated_at,
    }));
  }

  async getSession(id: ID): Promise<AttendanceSession | undefined> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("attendance_sessions")
      .select("*")
      .eq("id", id)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (error) throw new Error(formatSupabaseError(error));
    if (!data) return undefined;

    return {
      id: data.id,
      date: data.attendance_date,
      classSectionId: data.class_section_id,
      termId: data.term_id,
      mode: data.session_type === "PERIOD" ? "period" : "daily",
      subjectId: data.subject_id || undefined,
      period: data.period_number || undefined,
      status: data.status.toLowerCase() as "draft" | "submitted",
      markedBy: data.teacher_id,
      markedAt: data.updated_at,
    };
  }

  async createSession(data: Omit<AttendanceSession, "id">): Promise<ID> {
    const schoolId = this.getSchoolId();
    const teacherId = await this.resolveTeacherId(data.classSectionId, data.subjectId);
    const termId = data.termId || (await this.resolveTermId());

    const { data: created, error } = await supabase
      .from("attendance_sessions")
      .insert({
        school_id: schoolId,
        term_id: termId,
        class_section_id: data.classSectionId,
        attendance_date: data.date,
        session_type: data.mode === "period" ? "PERIOD" : "DAILY",
        subject_id: data.mode === "period" ? data.subjectId || null : null,
        period_number: data.mode === "period" ? data.period || 1 : null,
        teacher_id: teacherId,
        status: data.status ? data.status.toUpperCase() : "SUBMITTED",
      })
      .select("id")
      .single();

    if (error) throw new Error(formatSupabaseError(error));
    return created.id;
  }

  async updateSession(id: ID, data: Partial<AttendanceSession>): Promise<void> {
    const schoolId = this.getSchoolId();
    const updatePayload: Database["public"]["Tables"]["attendance_sessions"]["Update"] = {
      updated_at: new Date().toISOString(),
    };
    if (data.status) updatePayload.status = data.status.toUpperCase();
    if (data.date) updatePayload.attendance_date = data.date;

    const { error } = await supabase
      .from("attendance_sessions")
      .update(updatePayload)
      .eq("id", id)
      .eq("school_id", schoolId);

    if (error) throw new Error(formatSupabaseError(error));
  }

  async getRecords(sessionId?: ID): Promise<AttendanceRecord[]> {
    const schoolId = this.getSchoolId();
    let query = supabase.from("attendance_records").select(`
        id,
        attendance_session_id,
        student_enrollment_id,
        status,
        note,
        marked_at,
        marked_by,
        student_enrollments!inner (
          id,
          student_id,
          school_id
        )
      `);

    if (sessionId) {
      query = query.eq("attendance_session_id", sessionId);
    } else {
      query = query.eq("student_enrollments.school_id", schoolId);
    }

    const { data, error } = await query;
    if (error) throw new Error(formatSupabaseError(error));

    return (data || []).map((row) => {
      const enr = row.student_enrollments as { student_id: string } | null;
      return {
        id: row.id,
        sessionId: row.attendance_session_id,
        studentId: enr?.student_id || "",
        status: row.status.toLowerCase() as AttendanceStatus,
        note: row.note || undefined,
      };
    });
  }

  async saveRecords(
    sessionId: ID,
    records: { studentId: ID; status: AttendanceStatus; note?: string }[],
  ): Promise<void> {
    if (records.length === 0) return;

    // 1. Get session details to find class_section_id
    const { data: session, error: sErr } = await supabase
      .from("attendance_sessions")
      .select("id, class_section_id, school_id")
      .eq("id", sessionId)
      .single();

    if (sErr || !session) {
      throw new Error(sErr ? formatSupabaseError(sErr) : "Attendance session not found.");
    }

    // 2. Fetch active enrollments for this class arm
    const enrollmentMap = await this.getEnrollmentMapForSection(
      session.class_section_id,
      session.school_id,
    );
    const profileId = await this.getProfileId();

    // 3. Prepare bulk upsert payload
    const recordsToUpsert = records.map((r) => {
      const enrollmentId = enrollmentMap.get(r.studentId);
      if (!enrollmentId) {
        throw new Error(
          `Student with ID ${r.studentId} is not actively enrolled in this class arm.`,
        );
      }
      return {
        attendance_session_id: sessionId,
        student_enrollment_id: enrollmentId,
        status: r.status.toUpperCase(),
        note: r.note || null,
        marked_by: profileId,
        marked_at: new Date().toISOString(),
      };
    });

    // 4. Execute atomic bulk upsert with conflict prevention on (attendance_session_id, student_enrollment_id)
    const { error: upsertErr } = await supabase.from("attendance_records").upsert(recordsToUpsert, {
      onConflict: "attendance_session_id, student_enrollment_id",
    });

    if (upsertErr) throw new Error(formatSupabaseError(upsertErr));
  }

  async updateRecord(id: ID, data: Partial<AttendanceRecord>): Promise<void> {
    const updatePayload: Database["public"]["Tables"]["attendance_records"]["Update"] = {
      updated_at: new Date().toISOString(),
    };
    if (data.status) updatePayload.status = data.status.toUpperCase();
    if (data.note !== undefined) updatePayload.note = data.note || null;

    const { error } = await supabase.from("attendance_records").update(updatePayload).eq("id", id);

    if (error) throw new Error(formatSupabaseError(error));
  }

  async saveSession(
    session: Omit<AttendanceSession, "id">,
    records: Omit<AttendanceRecord, "id" | "sessionId">[],
  ): Promise<ID> {
    const schoolId = this.getSchoolId();
    const sessionType = session.mode === "period" ? "PERIOD" : "DAILY";
    const periodNumber = session.mode === "period" ? session.period || 1 : null;
    const subjectId = session.mode === "period" ? session.subjectId || null : null;

    // Check if session already exists for (school, class_section, date, type, period, subject)
    let findQuery = supabase
      .from("attendance_sessions")
      .select("id, status")
      .eq("school_id", schoolId)
      .eq("class_section_id", session.classSectionId)
      .eq("attendance_date", session.date)
      .eq("session_type", sessionType);

    if (sessionType === "PERIOD") {
      if (subjectId) findQuery = findQuery.eq("subject_id", subjectId);
      if (periodNumber !== null) findQuery = findQuery.eq("period_number", periodNumber);
    } else {
      findQuery = findQuery.is("period_number", null);
    }

    const { data: existingSessions, error: findErr } = await findQuery;
    if (findErr) throw new Error(formatSupabaseError(findErr));

    let sessionId: string;
    const sessionStatus = session.status ? session.status.toUpperCase() : "SUBMITTED";

    if (existingSessions && existingSessions.length > 0) {
      sessionId = existingSessions[0].id;
      const { error: updateErr } = await supabase
        .from("attendance_sessions")
        .update({
          status: sessionStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", sessionId);

      if (updateErr) throw new Error(formatSupabaseError(updateErr));
    } else {
      const teacherId = await this.resolveTeacherId(session.classSectionId, session.subjectId);
      const termId = session.termId || (await this.resolveTermId());

      const { data: createdSession, error: createErr } = await supabase
        .from("attendance_sessions")
        .insert({
          school_id: schoolId,
          term_id: termId,
          class_section_id: session.classSectionId,
          attendance_date: session.date,
          session_type: sessionType,
          subject_id: subjectId,
          period_number: periodNumber,
          teacher_id: teacherId,
          status: sessionStatus,
        })
        .select("id")
        .single();

      if (createErr) throw new Error(formatSupabaseError(createErr));
      sessionId = createdSession.id;
    }

    // Save records in bulk
    if (records.length > 0) {
      await this.saveRecords(
        sessionId,
        records.map((r) => ({
          studentId: r.studentId,
          status: r.status,
          note: r.note,
        })),
      );
    }

    return sessionId;
  }

  async getStudentAttendance(studentId: ID): Promise<StudentAttendanceSummary> {
    const { data, error } = await supabase
      .from("attendance_records")
      .select(
        `
        id,
        attendance_session_id,
        status,
        note,
        attendance_sessions!inner (
          id,
          attendance_date,
          session_type,
          term_id
        ),
        student_enrollments!inner (
          student_id
        )
      `,
      )
      .eq("student_enrollments.student_id", studentId);

    if (error) throw new Error(formatSupabaseError(error));

    const withDates = (data || [])
      .map((row) => {
        const ses = row.attendance_sessions as {
          id: string;
          attendance_date: string;
          session_type: string;
        } | null;
        return {
          id: row.id,
          sessionId: row.attendance_session_id,
          studentId,
          status: row.status.toLowerCase() as AttendanceStatus,
          note: row.note || undefined,
          date: ses?.attendance_date ?? "",
          mode: (ses?.session_type === "PERIOD" ? "period" : "daily") as "daily" | "period",
        };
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
  }

  async getClassAttendance(classSectionId: ID): Promise<ClassAttendanceSummary> {
    const schoolId = this.getSchoolId();

    const { data: sessions, error: sesErr } = await supabase
      .from("attendance_sessions")
      .select("id, attendance_date")
      .eq("school_id", schoolId)
      .eq("class_section_id", classSectionId)
      .eq("session_type", "DAILY")
      .order("attendance_date", { ascending: true });

    if (sesErr) throw new Error(formatSupabaseError(sesErr));
    const sessionList = sessions || [];
    if (sessionList.length === 0) {
      return { percentage: 0, days: [], records: [] };
    }

    const sessionIds = sessionList.map((s) => s.id);
    const { data: recordsData, error: recErr } = await supabase
      .from("attendance_records")
      .select(
        `
        id,
        attendance_session_id,
        status,
        note,
        student_enrollments!inner (student_id)
      `,
      )
      .in("attendance_session_id", sessionIds);

    if (recErr) throw new Error(formatSupabaseError(recErr));

    const allRecords: AttendanceRecord[] = (recordsData || []).map((row) => ({
      id: row.id,
      sessionId: row.attendance_session_id,
      studentId: (row.student_enrollments as { student_id: string }).student_id,
      status: row.status.toLowerCase() as AttendanceStatus,
      note: row.note || undefined,
    }));

    const recordsBySession = new Map<string, AttendanceRecord[]>();
    allRecords.forEach((r) => {
      const list = recordsBySession.get(r.sessionId) || [];
      list.push(r);
      recordsBySession.set(r.sessionId, list);
    });

    const days = sessionList.map((s) => {
      const dayRecords = recordsBySession.get(s.id) || [];
      return {
        date: s.attendance_date,
        present: dayRecords.filter((r) => r.status === "present").length,
        absent: dayRecords.filter((r) => r.status === "absent").length,
        late: dayRecords.filter((r) => r.status === "late").length,
        total: dayRecords.length,
        percentage: attendancePercentage(dayRecords),
      };
    });

    return {
      percentage: attendancePercentage(allRecords),
      days,
      records: allRecords,
    };
  }

  async getAttendanceReports(params: AttendanceReportFilter): Promise<AttendanceReportData> {
    const schoolId = this.getSchoolId();
    const targetDate = params.date || new Date().toISOString().slice(0, 10);

    // 1. Daily summary for school on targetDate
    const { data: dateSessions } = await supabase
      .from("attendance_sessions")
      .select("id")
      .eq("school_id", schoolId)
      .eq("attendance_date", targetDate)
      .eq("session_type", "DAILY");

    let dailySummary = {
      date: targetDate,
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      total: 0,
      percentage: 0,
    };

    if (dateSessions && dateSessions.length > 0) {
      const sIds = dateSessions.map((s) => s.id);
      const { data: dRecs } = await supabase
        .from("attendance_records")
        .select("id, status")
        .in("attendance_session_id", sIds);

      const mapped = (dRecs || []).map((r) => ({
        id: r.id,
        sessionId: "",
        studentId: "",
        status: r.status.toLowerCase() as AttendanceStatus,
      }));
      const count = (status: AttendanceStatus) => mapped.filter((r) => r.status === status).length;
      dailySummary = {
        date: targetDate,
        present: count("present"),
        absent: count("absent"),
        late: count("late"),
        excused: count("excused") + count("medical") + count("authorized"),
        total: mapped.length,
        percentage: attendancePercentage(mapped),
      };
    }

    // 2. Class breakdowns
    const { data: sections } = await supabase
      .from("class_sections")
      .select("id, name")
      .eq("school_id", schoolId)
      .order("name", { ascending: true });

    const classBreakdowns: {
      id: ID;
      name: string;
      percentage: number;
      recordedDays: number;
    }[] = [];

    for (const sec of sections || []) {
      const classAtt = await this.getClassAttendance(sec.id);
      classBreakdowns.push({
        id: sec.id,
        name: sec.name,
        percentage: classAtt.percentage,
        recordedDays: classAtt.days.length,
      });
    }

    // 3. Student breakdowns for selected section
    const targetSectionId = params.classSectionId || sections?.[0]?.id;
    const studentBreakdowns: {
      id: ID;
      name: string;
      admissionNo: string;
      percentage: number;
      present: number;
      absent: number;
      late: number;
      excused: number;
      total: number;
    }[] = [];

    if (targetSectionId) {
      const { data: enrolledStudents } = await supabase
        .from("student_enrollments")
        .select(
          `
          student_id,
          students!inner (
            id,
            first_name,
            last_name,
            admission_number
          )
        `,
        )
        .eq("class_section_id", targetSectionId)
        .eq("school_id", schoolId)
        .eq("status", "ACTIVE");

      for (const enr of enrolledStudents || []) {
        const s = enr.students as {
          id: string;
          first_name: string;
          last_name: string;
          admission_number: string;
        };
        const stAtt = await this.getStudentAttendance(s.id);
        studentBreakdowns.push({
          id: s.id,
          name: `${s.first_name} ${s.last_name}`,
          admissionNo: s.admission_number,
          percentage: stAtt.percentage,
          present: stAtt.present,
          absent: stAtt.absent,
          late: stAtt.late,
          excused: stAtt.excused,
          total: stAtt.total,
        });
      }
    }

    return { dailySummary, classBreakdowns, studentBreakdowns };
  }
}
