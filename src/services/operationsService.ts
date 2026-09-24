import { getDb, mutate, uid, nowIso } from "@/lib/db";
import { auditService } from "@/services/auditService";
import type {
  Announcement,
  CalendarEvent,
  DisciplineRecord,
  ID,
  MedicalIncident,
  StudentHealthProfile,
} from "@/types";

export const operationsService = {
  // --- Calendar Events ---
  getEvents(): CalendarEvent[] {
    return getDb().events;
  },

  createEvent(data: Omit<CalendarEvent, "id">): CalendarEvent {
    const newEvent: CalendarEvent = { ...data, id: uid("evt") };
    mutate((db) => {
      db.events.push(newEvent);
    });
    auditService.log("Event Created", "CalendarEvent", `Added event: ${data.title}`);
    return newEvent;
  },

  updateEvent(id: ID, data: Partial<CalendarEvent>): void {
    mutate((db) => {
      const idx = db.events.findIndex((e) => e.id === id);
      if (idx !== -1) {
        db.events[idx] = { ...db.events[idx], ...data };
      }
    });
    auditService.log("Event Updated", "CalendarEvent", `Updated event ${id}`);
  },

  deleteEvent(id: ID): void {
    mutate((db) => {
      db.events = db.events.filter((e) => e.id !== id);
    });
    auditService.log("Event Deleted", "CalendarEvent", `Deleted event ${id}`);
  },

  // --- Announcements ---
  getAnnouncements(): Announcement[] {
    return getDb().announcements;
  },

  createAnnouncement(data: Omit<Announcement, "id" | "postedAt">): Announcement {
    const newAnn: Announcement = {
      ...data,
      id: uid("ann"),
      postedAt: nowIso(),
    };
    mutate((db) => {
      db.announcements.unshift(newAnn);
    });
    auditService.log("Announcement Posted", "Announcement", `Posted: ${data.title}`);
    return newAnn;
  },

  updateAnnouncement(id: ID, data: Partial<Announcement>): void {
    mutate((db) => {
      const idx = db.announcements.findIndex((a) => a.id === id);
      if (idx !== -1) {
        db.announcements[idx] = { ...db.announcements[idx], ...data };
      }
    });
    auditService.log("Announcement Updated", "Announcement", `Updated announcement ${id}`);
  },

  deleteAnnouncement(id: ID): void {
    mutate((db) => {
      db.announcements = db.announcements.filter((a) => a.id !== id);
    });
    auditService.log("Announcement Deleted", "Announcement", `Deleted announcement ${id}`);
  },

  // --- Discipline Records ---
  getDisciplineRecords(): DisciplineRecord[] {
    return getDb().disciplineRecords;
  },

  createDisciplineRecord(data: Omit<DisciplineRecord, "id">): DisciplineRecord {
    const record: DisciplineRecord = { ...data, id: uid("disc") };
    mutate((db) => {
      db.disciplineRecords.unshift(record);
    });
    auditService.log(
      "Discipline Record Logged",
      "DisciplineRecord",
      `Recorded ${data.category} infraction for student ${data.studentId}`,
    );
    return record;
  },

  updateDisciplineRecord(id: ID, data: Partial<DisciplineRecord>): void {
    mutate((db) => {
      const idx = db.disciplineRecords.findIndex((r) => r.id === id);
      if (idx !== -1) {
        db.disciplineRecords[idx] = { ...db.disciplineRecords[idx], ...data };
      }
    });
    auditService.log("Discipline Record Updated", "DisciplineRecord", `Updated record ${id}`);
  },

  deleteDisciplineRecord(id: ID): void {
    mutate((db) => {
      db.disciplineRecords = db.disciplineRecords.filter((r) => r.id !== id);
    });
    auditService.log("Discipline Record Deleted", "DisciplineRecord", `Deleted record ${id}`);
  },

  // --- Health Profiles & Medical Incidents ---
  getHealthProfiles(): StudentHealthProfile[] {
    return getDb().healthProfiles;
  },

  getHealthProfile(studentId: ID): StudentHealthProfile | undefined {
    return getDb().healthProfiles.find((hp) => hp.studentId === studentId);
  },

  saveHealthProfile(data: Omit<StudentHealthProfile, "id">): StudentHealthProfile {
    let saved: StudentHealthProfile;
    mutate((db) => {
      const idx = db.healthProfiles.findIndex((hp) => hp.studentId === data.studentId);
      if (idx !== -1) {
        saved = { ...db.healthProfiles[idx], ...data };
        db.healthProfiles[idx] = saved;
      } else {
        saved = { ...data, id: uid("hp") };
        db.healthProfiles.push(saved);
      }
    });
    auditService.log(
      "Health Profile Saved",
      "StudentHealthProfile",
      `Saved profile for ${data.studentId}`,
    );
    return saved!;
  },

  getMedicalIncidents(studentId?: ID): MedicalIncident[] {
    const list = getDb().medicalIncidents;
    return studentId ? list.filter((m) => m.studentId === studentId) : list;
  },

  logMedicalIncident(data: Omit<MedicalIncident, "id">): MedicalIncident {
    const record: MedicalIncident = { ...data, id: uid("med") };
    mutate((db) => {
      db.medicalIncidents.unshift(record);
    });
    auditService.log(
      "Medical Incident Logged",
      "MedicalIncident",
      `Recorded visit for student ${data.studentId}`,
    );
    return record;
  },
};
