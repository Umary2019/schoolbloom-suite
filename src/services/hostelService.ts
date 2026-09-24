import { getDb, mutate, uid } from "@/lib/db";
import { auditService } from "@/services/auditService";
import type { Hostel, HostelBed, HostelRoom, ID } from "@/types";

export const hostelService = {
  getHostels(): Hostel[] {
    return getDb().hostels;
  },

  createHostel(data: Omit<Hostel, "id">): Hostel {
    const hostel: Hostel = { ...data, id: uid("hst") };
    mutate((db) => {
      db.hostels.push(hostel);
    });
    auditService.log("Hostel Created", "Hostel", `Created hostel: ${data.name}`);
    return hostel;
  },

  getRooms(hostelId?: ID): HostelRoom[] {
    const list = getDb().rooms;
    return hostelId ? list.filter((r) => r.hostelId === hostelId) : list;
  },

  createRoom(data: Omit<HostelRoom, "id">): HostelRoom {
    const room: HostelRoom = { ...data, id: uid("rm") };
    mutate((db) => {
      db.rooms.push(room);
    });
    auditService.log("Hostel Room Created", "HostelRoom", `Created room ${data.roomNumber}`);
    return room;
  },

  getBeds(roomId?: ID): HostelBed[] {
    const list = getDb().beds;
    return roomId ? list.filter((b) => b.roomId === roomId) : list;
  },

  createBed(data: Omit<HostelBed, "id">): HostelBed {
    const bed: HostelBed = { ...data, id: uid("bed") };
    mutate((db) => {
      db.beds.push(bed);
    });
    auditService.log("Hostel Bed Added", "HostelBed", `Added bed ${data.bedNumber}`);
    return bed;
  },

  assignBed(bedId: ID, studentId: ID): { success: boolean; error?: string } {
    const db = getDb();
    const bed = db.beds.find((b) => b.id === bedId);
    if (!bed) return { success: false, error: "Bed not found." };
    if (bed.status === "occupied" && bed.studentId && bed.studentId !== studentId) {
      return { success: false, error: "This bed is already occupied." };
    }

    // Unassign student from any other bed first
    mutate((draft) => {
      draft.beds.forEach((b) => {
        if (b.studentId === studentId) {
          b.studentId = undefined;
          b.status = "available";
        }
      });
      const targetBed = draft.beds.find((b) => b.id === bedId);
      if (targetBed) {
        targetBed.studentId = studentId;
        targetBed.status = "occupied";
      }
    });

    auditService.log(
      "Bed Assigned",
      "HostelBed",
      `Assigned bed ${bed.bedNumber} to student ${studentId}`,
    );
    return { success: true };
  },

  vacateBed(bedId: ID): void {
    mutate((db) => {
      const bed = db.beds.find((b) => b.id === bedId);
      if (bed) {
        bed.studentId = undefined;
        bed.status = "available";
      }
    });
    auditService.log("Bed Vacated", "HostelBed", `Vacated bed ${bedId}`);
  },

  updateBedStatus(bedId: ID, status: HostelBed["status"]): void {
    mutate((db) => {
      const bed = db.beds.find((b) => b.id === bedId);
      if (bed) {
        bed.status = status;
        if (status === "available" || status === "maintenance") {
          bed.studentId = undefined;
        }
      }
    });
    auditService.log("Bed Status Updated", "HostelBed", `Updated bed ${bedId} status to ${status}`);
  },
};
