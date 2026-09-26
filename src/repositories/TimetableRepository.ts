import type { SupabaseClient } from "@supabase/supabase-js";
import { getDb, mutate, uid } from "@/lib/db";
import { formatSupabaseError } from "@/lib/errorUtils";
import { supabase } from "@/lib/supabase/client";
import { authService } from "@/services/authService";
import type { DayOfWeek, ID, TimetableSlot, TimetableStatus } from "@/types";
import type { Database, Json } from "@/types/database.types";
import type {
  BatchCreateTimetableRequest,
  CopyTimetableScheduleRequest,
  CreateTimetableSlotRequest,
  TimetableConflict,
  TimetableFilter,
  TimetableRepository,
  TimetableStats,
} from "./types";

interface JoinedSubject {
  id: string;
  name: string;
  code: string;
}

interface JoinedTeacherProfile {
  id: string;
  full_name: string | null;
}

interface JoinedTeacher {
  id: string;
  staff_number: string;
  user_id: string | null;
  profiles: JoinedTeacherProfile | null;
}

interface JoinedClass {
  id: string;
  name: string;
}

interface JoinedSection {
  id: string;
  name: string;
  class_id: string;
  classes: JoinedClass | null;
}

interface JoinedRoom {
  id: string;
  name: string;
}

export interface RawTimetableRow {
  id?: string | null;
  school_id?: string | null;
  academic_session_id?: string | null;
  term_id?: string | null;
  academic_term_id?: string | null;
  class_section_id?: string | null;
  subject_id?: string | null;
  teacher_id?: string | null;
  teacher_assignment_id?: string | null;
  day_of_week?: string | null;
  period_number?: number | null;
  start_time?: string | null;
  end_time?: string | null;
  room_id?: string | null;
  room_name?: string | null;
  status?: string | null;
  notes?: string | null;
  created_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  subjects?: JoinedSubject | null;
  teachers?: JoinedTeacher | null;
  class_sections?: JoinedSection | null;
  rooms?: JoinedRoom | null;
}

export function normalizeTimetableRow(row: RawTimetableRow): TimetableSlot {
  const subject = row.subjects ?? null;
  const teacher = row.teachers ?? null;
  const section = row.class_sections ?? null;
  const room = row.rooms ?? null;

  const rawPeriod = Number(row.period_number ?? 1);
  const rawStartTime = String(row.start_time ?? "08:00").slice(0, 5);
  const rawEndTime = String(row.end_time ?? "08:45").slice(0, 5);

  const roomDisplay = row.room_name || room?.name || "General Classroom";

  const teacherName =
    teacher?.profiles?.full_name ||
    (teacher?.staff_number ? `Staff ${teacher.staff_number}` : undefined);

  return {
    id: String(row.id ?? ""),
    schoolId: row.school_id ? String(row.school_id) : undefined,
    academicSessionId: row.academic_session_id ? String(row.academic_session_id) : undefined,
    termId: row.term_id
      ? String(row.term_id)
      : row.academic_term_id
        ? String(row.academic_term_id)
        : undefined,
    academicTermId: row.academic_term_id
      ? String(row.academic_term_id)
      : row.term_id
        ? String(row.term_id)
        : undefined,
    classSectionId: String(row.class_section_id ?? ""),
    subjectId: String(row.subject_id ?? ""),
    teacherId: String(row.teacher_id ?? ""),
    teacherAssignmentId: row.teacher_assignment_id ? String(row.teacher_assignment_id) : null,
    dayOfWeek: String(row.day_of_week ?? "Monday") as DayOfWeek,
    period: rawPeriod,
    periodNumber: rawPeriod,
    startTime: rawStartTime,
    endTime: rawEndTime,
    room: roomDisplay,
    roomId: row.room_id ? String(row.room_id) : null,
    roomName: row.room_name || room?.name || null,
    status: (row.status as TimetableStatus) || "ACTIVE",
    notes: row.notes ? String(row.notes) : null,
    createdBy: row.created_by ? String(row.created_by) : null,
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,

    // Presentation joins
    subjectName: subject?.name,
    subjectCode: subject?.code,
    teacherName,
    sectionName: section?.name,
    className: section?.classes?.name,
  };
}

export class MockTimetableRepository implements TimetableRepository {
  async getSlots(filter?: TimetableFilter): Promise<TimetableSlot[]> {
    let list = [...getDb().timetables];

    if (filter?.classSectionId) {
      list = list.filter((s) => s.classSectionId === filter.classSectionId);
    }
    if (filter?.teacherId) {
      list = list.filter((s) => s.teacherId === filter.teacherId);
    }
    if (filter?.dayOfWeek) {
      list = list.filter((s) => s.dayOfWeek === filter.dayOfWeek);
    }
    if (filter?.sessionId && filter.sessionId.length > 0) {
      list = list.filter((s) => !s.academicSessionId || s.academicSessionId === filter.sessionId);
    }
    if (filter?.termId && filter.termId.length > 0) {
      list = list.filter((s) => !s.termId || s.termId === filter.termId);
    }
    if (filter?.status) {
      list = list.filter((s) => (s.status || "ACTIVE") === filter.status);
    }

    return list;
  }

  async getSlot(id: ID): Promise<TimetableSlot | undefined> {
    return getDb().timetables.find((s) => s.id === id);
  }

  async validateConflicts(
    data: CreateTimetableSlotRequest,
    excludeId?: ID,
  ): Promise<TimetableConflict[]> {
    const slots = getDb().timetables.filter(
      (s) => s.id !== excludeId && (s.status || "ACTIVE") === "ACTIVE",
    );
    const conflicts: TimetableConflict[] = [];

    const slotPeriod = data.periodNumber || data.period || 1;
    const slotRoom = (data.roomName || data.room || "").trim().toLowerCase();

    for (const existing of slots) {
      if (
        existing.dayOfWeek !== data.dayOfWeek ||
        (existing.periodNumber || existing.period) !== slotPeriod
      ) {
        continue;
      }

      if (existing.teacherId === data.teacherId) {
        conflicts.push({
          type: "teacher",
          message: `Teacher is already scheduled for period ${slotPeriod} on ${data.dayOfWeek}.`,
          conflictingSlotId: existing.id,
        });
      }

      const existingRoom = (existing.roomName || existing.room || "").trim().toLowerCase();
      if (slotRoom && existingRoom && slotRoom === existingRoom) {
        conflicts.push({
          type: "room",
          message: `Room "${data.roomName || data.room}" is already occupied during period ${slotPeriod} on ${data.dayOfWeek}.`,
          conflictingSlotId: existing.id,
        });
      }

      if (existing.classSectionId === data.classSectionId) {
        conflicts.push({
          type: "class",
          message: `Class section already has a subject scheduled during period ${slotPeriod} on ${data.dayOfWeek}.`,
          conflictingSlotId: existing.id,
        });
      }
    }

    return conflicts;
  }

  async createSlot(data: CreateTimetableSlotRequest): Promise<TimetableSlot> {
    const conflicts = await this.validateConflicts(data);
    if (conflicts.length > 0) {
      throw new Error(conflicts.map((c) => c.message).join(" "));
    }

    const newSlot: TimetableSlot = {
      id: uid("tt"),
      schoolId: data.schoolId,
      academicSessionId: data.academicSessionId,
      termId: data.termId,
      academicTermId: data.academicTermId || data.termId,
      classSectionId: data.classSectionId,
      subjectId: data.subjectId,
      teacherId: data.teacherId,
      teacherAssignmentId: data.teacherAssignmentId || null,
      dayOfWeek: data.dayOfWeek,
      period: data.periodNumber || data.period || 1,
      periodNumber: data.periodNumber || data.period || 1,
      startTime: data.startTime,
      endTime: data.endTime,
      room: data.roomName || data.room || "Room 101",
      roomId: data.roomId || null,
      roomName: data.roomName || data.room || null,
      status: data.status || "ACTIVE",
      notes: data.notes || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    mutate((db) => {
      db.timetables.push(newSlot);
    });

    return newSlot;
  }

  async updateSlot(id: ID, data: Partial<CreateTimetableSlotRequest>): Promise<TimetableSlot> {
    const existing = await this.getSlot(id);
    if (!existing) {
      throw new Error(`Timetable slot ${id} not found.`);
    }

    const merged: CreateTimetableSlotRequest = {
      schoolId: data.schoolId || existing.schoolId,
      academicSessionId: data.academicSessionId || existing.academicSessionId || "",
      termId: data.termId || existing.termId || "",
      academicTermId: data.academicTermId || existing.academicTermId,
      classSectionId: data.classSectionId || existing.classSectionId,
      subjectId: data.subjectId || existing.subjectId,
      teacherId: data.teacherId || existing.teacherId,
      teacherAssignmentId:
        data.teacherAssignmentId !== undefined
          ? data.teacherAssignmentId
          : existing.teacherAssignmentId,
      dayOfWeek: data.dayOfWeek || existing.dayOfWeek,
      periodNumber: data.periodNumber || data.period || existing.periodNumber || existing.period,
      period: data.period || data.periodNumber || existing.period,
      startTime: data.startTime || existing.startTime,
      endTime: data.endTime || existing.endTime,
      room: data.room || data.roomName || existing.room,
      roomId: data.roomId !== undefined ? data.roomId : existing.roomId,
      roomName: data.roomName !== undefined ? data.roomName : existing.roomName,
      status: data.status || existing.status,
      notes: data.notes !== undefined ? data.notes : existing.notes,
    };

    const conflicts = await this.validateConflicts(merged, id);
    if (conflicts.length > 0) {
      throw new Error(conflicts.map((c) => c.message).join(" "));
    }

    const updated: TimetableSlot = {
      ...existing,
      ...merged,
      updatedAt: new Date().toISOString(),
    };

    mutate((db) => {
      const idx = db.timetables.findIndex((s) => s.id === id);
      if (idx !== -1) {
        db.timetables[idx] = updated;
      }
    });

    return updated;
  }

  async deleteSlot(id: ID): Promise<void> {
    mutate((db) => {
      db.timetables = db.timetables.filter((s) => s.id !== id);
    });
  }

  async batchCreateSlots(
    request: BatchCreateTimetableRequest,
  ): Promise<{ success: boolean; count: number; insertedIds: ID[] }> {
    const insertedIds: ID[] = [];
    for (const entry of request.entries) {
      const created = await this.createSlot(entry);
      insertedIds.push(created.id);
    }
    return {
      success: true,
      count: insertedIds.length,
      insertedIds,
    };
  }

  async copySchedule(
    request: CopyTimetableScheduleRequest,
  ): Promise<{ success: boolean; copiedCount: number }> {
    const slots = await this.getSlots({
      sessionId: request.sourceSessionId,
      termId: request.sourceTermId,
      classSectionId: request.classSectionId || undefined,
    });

    let count = 0;
    for (const slot of slots) {
      try {
        await this.createSlot({
          schoolId: request.schoolId,
          academicSessionId: request.targetSessionId,
          termId: request.targetTermId,
          academicTermId: request.targetTermId,
          classSectionId: slot.classSectionId,
          subjectId: slot.subjectId,
          teacherId: slot.teacherId,
          dayOfWeek: slot.dayOfWeek,
          periodNumber: slot.periodNumber || slot.period,
          period: slot.period,
          startTime: slot.startTime,
          endTime: slot.endTime,
          room: slot.room,
          roomId: slot.roomId,
          roomName: slot.roomName,
          status: "ACTIVE",
          notes: slot.notes,
        });
        count++;
      } catch {
        // Skip colliding slots
      }
    }

    return { success: true, copiedCount: count };
  }

  async getStats(filter?: TimetableFilter): Promise<TimetableStats> {
    const slots = await this.getSlots(filter);
    const activeSlots = slots.filter((s) => (s.status || "ACTIVE") === "ACTIVE");
    const uniqueTeachers = new Set(activeSlots.map((s) => s.teacherId)).size;
    const uniqueSections = new Set(activeSlots.map((s) => s.classSectionId)).size;
    const uniqueRooms = new Set(activeSlots.map((s) => s.roomName || s.room).filter(Boolean)).size;

    return {
      totalSlots: slots.length,
      activeSlots: activeSlots.length,
      uniqueTeachers,
      uniqueSections,
      uniqueRooms,
    };
  }
}

export class SupabaseTimetableRepository implements TimetableRepository {
  private client: SupabaseClient<Database>;
  private explicitSchoolId?: string;

  constructor(client: SupabaseClient<Database> = supabase, explicitSchoolId?: string) {
    this.client = client;
    this.explicitSchoolId = explicitSchoolId;
  }

  private getSchoolId(): string {
    if (this.explicitSchoolId) return this.explicitSchoolId;
    const school = authService.getActiveSchool();
    if (!school?.id) {
      throw new Error("No active school context found.");
    }
    return school.id;
  }

  async getSlots(filter?: TimetableFilter): Promise<TimetableSlot[]> {
    const schoolId = filter?.schoolId || this.getSchoolId();

    let query = this.client
      .from("timetable_entries")
      .select(
        `
        id,
        school_id,
        academic_session_id,
        term_id,
        academic_term_id,
        class_section_id,
        subject_id,
        teacher_id,
        teacher_assignment_id,
        room_id,
        room_name,
        day_of_week,
        period_number,
        start_time,
        end_time,
        status,
        notes,
        created_by,
        created_at,
        updated_at,
        subjects:subject_id(id, name, code),
        teachers:teacher_id(id, staff_number, user_id, profiles:user_id(id, full_name)),
        class_sections:class_section_id(id, name, class_id, classes:class_id(id, name)),
        rooms:room_id(id, name)
      `,
      )
      .eq("school_id", schoolId);

    if (filter?.sessionId) {
      query = query.eq("academic_session_id", filter.sessionId);
    }
    if (filter?.termId) {
      query = query.or(`term_id.eq.${filter.termId},academic_term_id.eq.${filter.termId}`);
    }
    if (filter?.classSectionId) {
      query = query.eq("class_section_id", filter.classSectionId);
    }
    if (filter?.teacherId) {
      query = query.eq("teacher_id", filter.teacherId);
    }
    if (filter?.roomId) {
      query = query.eq("room_id", filter.roomId);
    }
    if (filter?.dayOfWeek) {
      query = query.eq("day_of_week", filter.dayOfWeek);
    }
    if (filter?.status) {
      query = query.eq("status", filter.status);
    }

    const { data, error } = await query
      .order("day_of_week", { ascending: true })
      .order("period_number", { ascending: true });

    if (error) {
      throw new Error(formatSupabaseError(error));
    }

    return (data || []).map((row) => normalizeTimetableRow(row as unknown as RawTimetableRow));
  }

  async getSlot(id: ID): Promise<TimetableSlot | undefined> {
    const schoolId = this.getSchoolId();

    const { data, error } = await this.client
      .from("timetable_entries")
      .select(
        `
        id,
        school_id,
        academic_session_id,
        term_id,
        academic_term_id,
        class_section_id,
        subject_id,
        teacher_id,
        teacher_assignment_id,
        room_id,
        room_name,
        day_of_week,
        period_number,
        start_time,
        end_time,
        status,
        notes,
        created_by,
        created_at,
        updated_at,
        subjects:subject_id(id, name, code),
        teachers:teacher_id(id, staff_number, user_id, profiles:user_id(id, full_name)),
        class_sections:class_section_id(id, name, class_id, classes:class_id(id, name)),
        rooms:room_id(id, name)
      `,
      )
      .eq("id", id)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (error) {
      throw new Error(formatSupabaseError(error));
    }

    if (!data) return undefined;
    return normalizeTimetableRow(data as unknown as RawTimetableRow);
  }

  async validateConflicts(
    data: CreateTimetableSlotRequest,
    excludeId?: ID,
  ): Promise<TimetableConflict[]> {
    const schoolId = data.schoolId || this.getSchoolId();

    const period = data.periodNumber || data.period || 1;
    const startTime = data.startTime.length === 5 ? `${data.startTime}:00` : data.startTime;
    const endTime = data.endTime.length === 5 ? `${data.endTime}:00` : data.endTime;

    const { data: conflictsData, error } = await this.client.rpc("validate_timetable_conflicts", {
      p_school_id: schoolId,
      p_session_id: data.academicSessionId,
      p_term_id: data.termId,
      p_section_id: data.classSectionId,
      p_teacher_id: data.teacherId,
      p_subject_id: data.subjectId,
      p_day: data.dayOfWeek,
      p_period: period,
      p_start: startTime,
      p_end: endTime,
      p_room_id: data.roomId || undefined,
      p_room_name: data.roomName || data.room || undefined,
      p_exclude_id: excludeId || undefined,
    });

    if (error) {
      throw new Error(formatSupabaseError(error));
    }

    if (!Array.isArray(conflictsData)) {
      return [];
    }

    return (conflictsData as Array<{ type: string; message: string; conflicting_id?: string }>).map(
      (c) => ({
        type: (c.type === "section" ? "class" : c.type) as TimetableConflict["type"],
        message: c.message,
        conflictingSlotId: c.conflicting_id,
      }),
    );
  }

  async createSlot(data: CreateTimetableSlotRequest): Promise<TimetableSlot> {
    const schoolId = data.schoolId || this.getSchoolId();

    const period = data.periodNumber || data.period || 1;
    const startTime = data.startTime.length === 5 ? `${data.startTime}:00` : data.startTime;
    const endTime = data.endTime.length === 5 ? `${data.endTime}:00` : data.endTime;

    const insertPayload = {
      school_id: schoolId,
      academic_session_id: data.academicSessionId,
      term_id: data.termId,
      academic_term_id: data.academicTermId || data.termId,
      class_section_id: data.classSectionId,
      subject_id: data.subjectId,
      teacher_id: data.teacherId,
      teacher_assignment_id: data.teacherAssignmentId || null,
      day_of_week: data.dayOfWeek,
      period_number: period,
      start_time: startTime,
      end_time: endTime,
      room_id: data.roomId || null,
      room_name: data.roomName || data.room || null,
      status: data.status || "ACTIVE",
      notes: data.notes || null,
    };

    const { data: created, error } = await this.client
      .from("timetable_entries")
      .insert(insertPayload)
      .select(
        `
        id,
        school_id,
        academic_session_id,
        term_id,
        academic_term_id,
        class_section_id,
        subject_id,
        teacher_id,
        teacher_assignment_id,
        room_id,
        room_name,
        day_of_week,
        period_number,
        start_time,
        end_time,
        status,
        notes,
        created_by,
        created_at,
        updated_at,
        subjects:subject_id(id, name, code),
        teachers:teacher_id(id, staff_number, user_id, profiles:user_id(id, full_name)),
        class_sections:class_section_id(id, name, class_id, classes:class_id(id, name)),
        rooms:room_id(id, name)
      `,
      )
      .single();

    if (error) {
      throw new Error(formatSupabaseError(error));
    }

    return normalizeTimetableRow(created as unknown as RawTimetableRow);
  }

  async updateSlot(id: ID, data: Partial<CreateTimetableSlotRequest>): Promise<TimetableSlot> {
    const schoolId = data.schoolId || this.getSchoolId();

    const updatePayload: Database["public"]["Tables"]["timetable_entries"]["Update"] = {};

    if (data.academicSessionId !== undefined)
      updatePayload.academic_session_id = data.academicSessionId;
    if (data.termId !== undefined) {
      updatePayload.term_id = data.termId;
      updatePayload.academic_term_id = data.academicTermId || data.termId;
    }
    if (data.classSectionId !== undefined) updatePayload.class_section_id = data.classSectionId;
    if (data.subjectId !== undefined) updatePayload.subject_id = data.subjectId;
    if (data.teacherId !== undefined) updatePayload.teacher_id = data.teacherId;
    if (data.teacherAssignmentId !== undefined)
      updatePayload.teacher_assignment_id = data.teacherAssignmentId;
    if (data.dayOfWeek !== undefined) updatePayload.day_of_week = data.dayOfWeek;
    if (data.periodNumber !== undefined || data.period !== undefined) {
      updatePayload.period_number = data.periodNumber || data.period;
    }
    if (data.startTime !== undefined) {
      updatePayload.start_time =
        data.startTime.length === 5 ? `${data.startTime}:00` : data.startTime;
    }
    if (data.endTime !== undefined) {
      updatePayload.end_time = data.endTime.length === 5 ? `${data.endTime}:00` : data.endTime;
    }
    if (data.roomId !== undefined) updatePayload.room_id = data.roomId;
    if (data.roomName !== undefined || data.room !== undefined) {
      updatePayload.room_name = data.roomName || data.room;
    }
    if (data.status !== undefined) updatePayload.status = data.status;
    if (data.notes !== undefined) updatePayload.notes = data.notes;

    const { data: updated, error } = await this.client
      .from("timetable_entries")
      .update(updatePayload)
      .eq("id", id)
      .eq("school_id", schoolId)
      .select(
        `
        id,
        school_id,
        academic_session_id,
        term_id,
        academic_term_id,
        class_section_id,
        subject_id,
        teacher_id,
        teacher_assignment_id,
        room_id,
        room_name,
        day_of_week,
        period_number,
        start_time,
        end_time,
        status,
        notes,
        created_by,
        created_at,
        updated_at,
        subjects:subject_id(id, name, code),
        teachers:teacher_id(id, staff_number, user_id, profiles:user_id(id, full_name)),
        class_sections:class_section_id(id, name, class_id, classes:class_id(id, name)),
        rooms:room_id(id, name)
      `,
      )
      .single();

    if (error) {
      throw new Error(formatSupabaseError(error));
    }

    return normalizeTimetableRow(updated as unknown as RawTimetableRow);
  }

  async deleteSlot(id: ID): Promise<void> {
    const schoolId = this.getSchoolId();

    const { error } = await this.client
      .from("timetable_entries")
      .delete()
      .eq("id", id)
      .eq("school_id", schoolId);

    if (error) {
      throw new Error(formatSupabaseError(error));
    }
  }

  async batchCreateSlots(
    request: BatchCreateTimetableRequest,
  ): Promise<{ success: boolean; count: number; insertedIds: ID[] }> {
    const schoolId = request.schoolId || this.getSchoolId();

    const formattedEntries = request.entries.map((e) => ({
      academic_session_id: e.academicSessionId,
      term_id: e.termId,
      class_section_id: e.classSectionId,
      subject_id: e.subjectId,
      teacher_id: e.teacherId,
      room_id: e.roomId || null,
      room_name: e.roomName || e.room || null,
      day_of_week: e.dayOfWeek,
      period_number: e.periodNumber || e.period || 1,
      start_time: e.startTime.length === 5 ? `${e.startTime}:00` : e.startTime,
      end_time: e.endTime.length === 5 ? `${e.endTime}:00` : e.endTime,
      status: e.status || "ACTIVE",
      notes: e.notes || null,
    }));

    const { data, error } = await this.client.rpc("batch_create_timetable_entries", {
      p_school_id: schoolId,
      p_entries: formattedEntries as unknown as Json,
    });

    if (error) {
      throw new Error(formatSupabaseError(error));
    }

    const res = data as { success: boolean; count: number; inserted_ids: string[] } | null;
    return {
      success: res?.success ?? true,
      count: res?.count ?? 0,
      insertedIds: res?.inserted_ids ?? [],
    };
  }

  async copySchedule(
    request: CopyTimetableScheduleRequest,
  ): Promise<{ success: boolean; copiedCount: number }> {
    const schoolId = request.schoolId || this.getSchoolId();

    const { data, error } = await this.client.rpc("copy_timetable_schedule", {
      p_school_id: schoolId,
      p_source_session_id: request.sourceSessionId,
      p_source_term_id: request.sourceTermId,
      p_target_session_id: request.targetSessionId,
      p_target_term_id: request.targetTermId,
      p_class_section_id: request.classSectionId || undefined,
    });

    if (error) {
      throw new Error(formatSupabaseError(error));
    }

    const res = data as { success: boolean; copied_count: number } | null;
    return {
      success: res?.success ?? true,
      copiedCount: res?.copied_count ?? 0,
    };
  }

  async getStats(filter?: TimetableFilter): Promise<TimetableStats> {
    const slots = await this.getSlots(filter);
    const activeSlots = slots.filter((s) => (s.status || "ACTIVE") === "ACTIVE");
    const uniqueTeachers = new Set(activeSlots.map((s) => s.teacherId)).size;
    const uniqueSections = new Set(activeSlots.map((s) => s.classSectionId)).size;
    const uniqueRooms = new Set(activeSlots.map((s) => s.roomName || s.room).filter(Boolean)).size;

    return {
      totalSlots: slots.length,
      activeSlots: activeSlots.length,
      uniqueTeachers,
      uniqueSections,
      uniqueRooms,
    };
  }
}

export const mockTimetableRepository = new MockTimetableRepository();
export const supabaseTimetableRepository = new SupabaseTimetableRepository();
