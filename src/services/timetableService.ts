import { getDb, mutate, uid } from "@/lib/db";
import { auditService } from "@/services/auditService";
import type { ID, TimetableSlot } from "@/types";

export interface TimetableConflict {
  type: "teacher" | "room" | "section";
  message: string;
  conflictingSlot: TimetableSlot;
}

export const timetableService = {
  getSlots(): TimetableSlot[] {
    return getDb().timetables;
  },

  getSlotsForSection(sectionId: ID): TimetableSlot[] {
    return getDb().timetables.filter((s) => s.classSectionId === sectionId);
  },

  getSlotsForTeacher(teacherId: ID): TimetableSlot[] {
    return getDb().timetables.filter((s) => s.teacherId === teacherId);
  },

  findConflicts(slot: Omit<TimetableSlot, "id">, excludeId?: ID): TimetableConflict[] {
    const slots = getDb().timetables.filter((s) => s.id !== excludeId);
    const conflicts: TimetableConflict[] = [];

    for (const existing of slots) {
      if (existing.dayOfWeek !== slot.dayOfWeek || existing.period !== slot.period) {
        continue;
      }

      if (existing.teacherId === slot.teacherId) {
        conflicts.push({
          type: "teacher",
          message: `Teacher is already scheduled for period ${slot.period} on ${slot.dayOfWeek}.`,
          conflictingSlot: existing,
        });
      }

      if (
        slot.room &&
        existing.room &&
        existing.room.trim().toLowerCase() === slot.room.trim().toLowerCase()
      ) {
        conflicts.push({
          type: "room",
          message: `Room "${slot.room}" is already occupied during period ${slot.period} on ${slot.dayOfWeek}.`,
          conflictingSlot: existing,
        });
      }

      if (existing.classSectionId === slot.classSectionId) {
        conflicts.push({
          type: "section",
          message: `This class section already has a scheduled subject during period ${slot.period} on ${slot.dayOfWeek}.`,
          conflictingSlot: existing,
        });
      }
    }

    return conflicts;
  },

  createSlot(slot: Omit<TimetableSlot, "id">): {
    success: boolean;
    slot?: TimetableSlot;
    error?: string;
  } {
    const conflicts = this.findConflicts(slot);
    if (conflicts.length > 0) {
      return { success: false, error: conflicts.map((c) => c.message).join(" ") };
    }

    const newSlot: TimetableSlot = { ...slot, id: uid("tt") };
    mutate((db) => {
      db.timetables.push(newSlot);
    });

    auditService.log(
      "Timetable Slot Created",
      "TimetableSlot",
      `Scheduled ${slot.dayOfWeek} period ${slot.period} in ${slot.room}`,
    );

    return { success: true, slot: newSlot };
  },

  updateSlot(id: ID, slot: Omit<TimetableSlot, "id">): { success: boolean; error?: string } {
    const conflicts = this.findConflicts(slot, id);
    if (conflicts.length > 0) {
      return { success: false, error: conflicts.map((c) => c.message).join(" ") };
    }

    mutate((db) => {
      const idx = db.timetables.findIndex((s) => s.id === id);
      if (idx !== -1) {
        db.timetables[idx] = { ...slot, id };
      }
    });

    auditService.log("Timetable Slot Updated", "TimetableSlot", `Updated timetable slot ${id}`);

    return { success: true };
  },

  deleteSlot(id: ID): void {
    mutate((db) => {
      db.timetables = db.timetables.filter((s) => s.id !== id);
    });
    auditService.log("Timetable Slot Deleted", "TimetableSlot", `Deleted slot ${id}`);
  },
};
