import { getDb, mutate, uid } from "@/lib/db";
import { timetableRepository } from "@/repositories";
import type {
  BatchCreateTimetableRequest,
  CopyTimetableScheduleRequest,
  CreateTimetableSlotRequest,
  TimetableConflict,
  TimetableFilter,
  TimetableStats,
} from "@/repositories/types";
import { auditService } from "@/services/auditService";
import { authService } from "@/services/authService";
import { notificationService } from "@/services/notificationService";
import type { DayOfWeek, ID, TimetableSlot } from "@/types";

export type { TimetableConflict };

export const timetableService = {
  /**
   * Fetches timetable slots matching an optional filter directly from the authoritative repository.
   */
  async getSlots(filter?: TimetableFilter): Promise<TimetableSlot[]> {
    try {
      const slots = await timetableRepository.getSlots(filter);
      // Keep local cache up-to-date for backward compatibility
      mutate((db) => {
        db.timetables = slots;
      });
      return slots;
    } catch (err) {
      console.warn(
        "Failed to fetch timetable slots from repository, falling back to cached db:",
        err,
      );
      return getDb().timetables;
    }
  },

  /**
   * Synchronous accessor for components relying on instant in-memory read.
   */
  getCachedSlots(): TimetableSlot[] {
    return getDb().timetables;
  },

  async getSlotsForSection(sectionId: ID, filter?: TimetableFilter): Promise<TimetableSlot[]> {
    return this.getSlots({ ...filter, classSectionId: sectionId });
  },

  async getSlotsForTeacher(teacherId: ID, filter?: TimetableFilter): Promise<TimetableSlot[]> {
    return this.getSlots({ ...filter, teacherId });
  },

  async getSlot(id: ID): Promise<TimetableSlot | undefined> {
    try {
      return await timetableRepository.getSlot(id);
    } catch {
      return getDb().timetables.find((s) => s.id === id);
    }
  },

  /**
   * Pre-validates potential teacher, section, or room collisions.
   */
  async findConflicts(
    slot: CreateTimetableSlotRequest | Omit<TimetableSlot, "id">,
    excludeId?: ID,
  ): Promise<TimetableConflict[]> {
    const activeSchool = authService.getActiveSchool();
    const req: CreateTimetableSlotRequest = {
      schoolId: ("schoolId" in slot && slot.schoolId) || activeSchool?.id,
      academicSessionId: ("academicSessionId" in slot && slot.academicSessionId) || "",
      termId: ("termId" in slot && slot.termId) || "",
      academicTermId: ("academicTermId" in slot && slot.academicTermId) || undefined,
      classSectionId: slot.classSectionId,
      subjectId: slot.subjectId,
      teacherId: slot.teacherId,
      dayOfWeek: slot.dayOfWeek,
      periodNumber: ("periodNumber" in slot && slot.periodNumber) || slot.period || 1,
      period: slot.period,
      startTime: slot.startTime,
      endTime: slot.endTime,
      room: slot.room,
      roomId: "roomId" in slot ? slot.roomId : null,
      roomName: ("roomName" in slot ? slot.roomName : slot.room) || null,
      status: "status" in slot ? slot.status : "ACTIVE",
      notes: "notes" in slot ? slot.notes : null,
    };

    try {
      return await timetableRepository.validateConflicts(req, excludeId);
    } catch {
      // Local fallback collision calculation
      const slots = getDb().timetables.filter(
        (s) => s.id !== excludeId && (s.status || "ACTIVE") === "ACTIVE",
      );
      const conflicts: TimetableConflict[] = [];
      const period = req.periodNumber || req.period || 1;
      const room = (req.roomName || req.room || "").trim().toLowerCase();

      for (const existing of slots) {
        if (
          existing.dayOfWeek !== req.dayOfWeek ||
          (existing.periodNumber || existing.period) !== period
        ) {
          continue;
        }

        if (existing.teacherId === req.teacherId) {
          conflicts.push({
            type: "teacher",
            message: `Teacher is already scheduled for period ${period} on ${req.dayOfWeek}.`,
            conflictingSlotId: existing.id,
          });
        }

        const exRoom = (existing.roomName || existing.room || "").trim().toLowerCase();
        if (room && exRoom && room === exRoom) {
          conflicts.push({
            type: "room",
            message: `Room "${req.roomName || req.room}" is already occupied during period ${period} on ${req.dayOfWeek}.`,
            conflictingSlotId: existing.id,
          });
        }

        if (existing.classSectionId === req.classSectionId) {
          conflicts.push({
            type: "class",
            message: `This class section already has a scheduled subject during period ${period} on ${req.dayOfWeek}.`,
            conflictingSlotId: existing.id,
          });
        }
      }
      return conflicts;
    }
  },

  /**
   * Creates a new timetable slot with collision validation, audit logging, and notification.
   */
  async createSlot(
    slot: CreateTimetableSlotRequest | Omit<TimetableSlot, "id">,
  ): Promise<{ success: boolean; slot?: TimetableSlot; error?: string }> {
    try {
      const activeSchool = authService.getActiveSchool();
      const user = authService.currentUser();

      const req: CreateTimetableSlotRequest = {
        schoolId: ("schoolId" in slot && slot.schoolId) || activeSchool?.id,
        academicSessionId: ("academicSessionId" in slot && slot.academicSessionId) || "",
        termId: ("termId" in slot && slot.termId) || "",
        academicTermId: ("academicTermId" in slot && slot.academicTermId) || undefined,
        classSectionId: slot.classSectionId,
        subjectId: slot.subjectId,
        teacherId: slot.teacherId,
        teacherAssignmentId: "teacherAssignmentId" in slot ? slot.teacherAssignmentId : null,
        dayOfWeek: slot.dayOfWeek,
        periodNumber: ("periodNumber" in slot && slot.periodNumber) || slot.period || 1,
        period: slot.period,
        startTime: slot.startTime,
        endTime: slot.endTime,
        room: slot.room,
        roomId: "roomId" in slot ? slot.roomId : null,
        roomName: ("roomName" in slot ? slot.roomName : slot.room) || null,
        status: "status" in slot ? slot.status : "ACTIVE",
        notes: "notes" in slot ? slot.notes : null,
      };

      const created = await timetableRepository.createSlot(req);

      mutate((db) => {
        db.timetables = db.timetables.filter((s) => s.id !== created.id);
        db.timetables.push(created);
      });

      // Audit log
      auditService.record({
        userId: user?.id || "usr-admin-1",
        userName: user?.name || "System Administrator",
        action: "TIMETABLE_SLOT_CREATED",
        entity: "TimetableSlot",
        description: `Scheduled ${created.dayOfWeek} period ${created.periodNumber || created.period} (${created.startTime} - ${created.endTime}) in ${created.room}`,
      });

      // Optional notification for timetable update
      notificationService
        .push({
          title: "Timetable Updated",
          body: `A new timetable period has been scheduled on ${created.dayOfWeek} (Period ${created.periodNumber || created.period}).`,
          audience: ["teacher", "student", "parent", "administrator"],
          category: "system",
        })
        .catch(() => {
          // Silently ignore notification errors
        });

      return { success: true, slot: created };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, error: message };
    }
  },

  /**
   * Updates an existing timetable slot with collision validation.
   */
  async updateSlot(
    id: ID,
    slot: Partial<CreateTimetableSlotRequest> | Partial<TimetableSlot>,
  ): Promise<{ success: boolean; slot?: TimetableSlot; error?: string }> {
    try {
      const user = authService.currentUser();
      const updated = await timetableRepository.updateSlot(
        id,
        slot as Partial<CreateTimetableSlotRequest>,
      );

      mutate((db) => {
        const idx = db.timetables.findIndex((s) => s.id === id);
        if (idx !== -1) {
          db.timetables[idx] = updated;
        }
      });

      auditService.record({
        userId: user?.id || "usr-admin-1",
        userName: user?.name || "System Administrator",
        action: "TIMETABLE_SLOT_UPDATED",
        entity: "TimetableSlot",
        description: `Updated timetable slot ${id} on ${updated.dayOfWeek} (Period ${updated.periodNumber || updated.period})`,
      });

      return { success: true, slot: updated };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, error: message };
    }
  },

  /**
   * Deletes a timetable slot with audit logging.
   */
  async deleteSlot(id: ID): Promise<{ success: boolean; error?: string }> {
    try {
      const user = authService.currentUser();
      await timetableRepository.deleteSlot(id);

      mutate((db) => {
        db.timetables = db.timetables.filter((s) => s.id !== id);
      });

      auditService.record({
        userId: user?.id || "usr-admin-1",
        userName: user?.name || "System Administrator",
        action: "TIMETABLE_SLOT_DELETED",
        entity: "TimetableSlot",
        description: `Deleted timetable slot ${id}`,
      });

      return { success: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, error: message };
    }
  },

  /**
   * Batch creates timetable slots with atomic transaction semantics.
   */
  async batchCreate(
    request: BatchCreateTimetableRequest,
  ): Promise<{ success: boolean; count: number; error?: string }> {
    try {
      const user = authService.currentUser();
      const res = await timetableRepository.batchCreateSlots(request);

      auditService.record({
        userId: user?.id || "usr-admin-1",
        userName: user?.name || "System Administrator",
        action: "TIMETABLE_BATCH_CREATED",
        entity: "TimetableSlot",
        description: `Batch scheduled ${res.count} timetable slots`,
      });

      return { success: true, count: res.count };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, count: 0, error: message };
    }
  },

  /**
   * Copies schedule from source term to target term.
   */
  async copySchedule(
    request: CopyTimetableScheduleRequest,
  ): Promise<{ success: boolean; copiedCount: number; error?: string }> {
    try {
      const user = authService.currentUser();
      const res = await timetableRepository.copySchedule(request);

      auditService.record({
        userId: user?.id || "usr-admin-1",
        userName: user?.name || "System Administrator",
        action: "TIMETABLE_SCHEDULE_COPIED",
        entity: "TimetableSlot",
        description: `Copied ${res.copiedCount} timetable slots from source term to target term`,
      });

      return { success: true, copiedCount: res.copiedCount };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, copiedCount: 0, error: message };
    }
  },

  /**
   * Retrieves timetable metrics and dashboard overview.
   */
  async getStats(filter?: TimetableFilter): Promise<TimetableStats> {
    try {
      return await timetableRepository.getStats(filter);
    } catch {
      const slots = getDb().timetables;
      const activeSlots = slots.filter((s) => (s.status || "ACTIVE") === "ACTIVE");
      return {
        totalSlots: slots.length,
        activeSlots: activeSlots.length,
        uniqueTeachers: new Set(activeSlots.map((s) => s.teacherId)).size,
        uniqueSections: new Set(activeSlots.map((s) => s.classSectionId)).size,
        uniqueRooms: new Set(activeSlots.map((s) => s.roomName || s.room).filter(Boolean)).size,
      };
    }
  },
};
