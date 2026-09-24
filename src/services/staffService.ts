import { getDb, mutate, uid } from "@/lib/db";
import { auditService } from "@/services/auditService";
import type { ID, StaffMember } from "@/types";

export const staffService = {
  getStaff(): StaffMember[] {
    return getDb().staff;
  },

  createStaff(data: Omit<StaffMember, "id">): StaffMember {
    const member: StaffMember = { ...data, id: uid("stf") };
    mutate((db) => {
      db.staff.unshift(member);
    });
    auditService.log(
      "Staff Member Registered",
      "StaffMember",
      `Registered staff ${data.name} (${data.jobTitle})`,
    );
    return member;
  },

  updateStaff(id: ID, data: Partial<StaffMember>): void {
    mutate((db) => {
      const idx = db.staff.findIndex((s) => s.id === id);
      if (idx !== -1) {
        db.staff[idx] = { ...db.staff[idx], ...data };
      }
    });
    auditService.log("Staff Member Updated", "StaffMember", `Updated staff record ${id}`);
  },

  deleteStaff(id: ID): void {
    mutate((db) => {
      db.staff = db.staff.filter((s) => s.id !== id);
    });
    auditService.log("Staff Member Deleted", "StaffMember", `Deleted staff record ${id}`);
  },
};
