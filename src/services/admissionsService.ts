import { getDb, mutate, uid, nowIso } from "@/lib/db";
import { auditService } from "@/services/auditService";
import type { AdmissionApplication, ID } from "@/types";

export const admissionsService = {
  getApplications(): AdmissionApplication[] {
    return getDb().applications;
  },

  getApplication(id: ID): AdmissionApplication | undefined {
    return getDb().applications.find((a) => a.id === id);
  },

  createApplication(
    data: Omit<AdmissionApplication, "id" | "applicationNo" | "appliedDate" | "status">,
  ): AdmissionApplication {
    const id = uid("app");
    const count = getDb().applications.length + 1;
    const applicationNo = `APP-2026-${String(count).padStart(3, "0")}`;
    const newApp: AdmissionApplication = {
      ...data,
      id,
      applicationNo,
      status: "pending",
      appliedDate: nowIso().slice(0, 10),
    };

    mutate((db) => {
      db.applications.unshift(newApp);
    });

    auditService.log(
      "Application Created",
      "AdmissionApplication",
      `Submitted application ${applicationNo} for ${data.applicantFirstName} ${data.applicantLastName}`,
    );

    return newApp;
  },

  updateApplication(id: ID, data: Partial<AdmissionApplication>): void {
    mutate((db) => {
      const idx = db.applications.findIndex((a) => a.id === id);
      if (idx !== -1) {
        db.applications[idx] = { ...db.applications[idx], ...data };
      }
    });

    auditService.log("Application Updated", "AdmissionApplication", `Updated details for ${id}`);
  },

  decideApplication(
    id: ID,
    status: "approved" | "rejected" | "under_review",
    reviewNotes?: string,
  ): void {
    const today = nowIso().slice(0, 10);
    mutate((db) => {
      const app = db.applications.find((a) => a.id === id);
      if (app) {
        app.status = status;
        if (reviewNotes !== undefined) app.reviewNotes = reviewNotes;
        app.decisionDate = today;
      }
    });

    auditService.log(
      "Admission Decision",
      "AdmissionApplication",
      `Application ${id} status set to ${status}`,
    );
  },

  enrollApplicant(id: ID, classSectionId: ID): void {
    const db = getDb();
    const app = db.applications.find((a) => a.id === id);
    if (!app) throw new Error("Application not found");

    const studentId = uid("st");
    const guardianId = uid("grd");
    const year = new Date().getFullYear();
    const admNo = `GISS/${year}/${String(db.students.length + 1).padStart(3, "0")}`;

    mutate((draft) => {
      // 1. Create guardian
      draft.guardians.push({
        id: guardianId,
        name: app.guardianName,
        phone: app.guardianPhone,
        email: app.guardianEmail,
        relationship: app.guardianRelationship,
        notificationPreference: "Both",
        address: app.guardianAddress,
      });

      // 2. Create student
      draft.students.push({
        id: studentId,
        admissionNo: admNo,
        firstName: app.applicantFirstName,
        lastName: app.applicantLastName,
        gender: app.gender,
        dateOfBirth: app.dateOfBirth,
        admissionDate: nowIso().slice(0, 10),
        classSectionId,
        guardianId,
        status: "active",
        address: app.guardianAddress,
      });

      // 3. Mark application as enrolled
      const targetApp = draft.applications.find((a) => a.id === id);
      if (targetApp) {
        targetApp.status = "enrolled";
        targetApp.decisionDate = nowIso().slice(0, 10);
      }
    });

    auditService.log(
      "Applicant Enrolled",
      "Student",
      `Enrolled ${app.applicantFirstName} ${app.applicantLastName} as ${admNo}`,
    );
  },

  deleteApplication(id: ID): void {
    mutate((db) => {
      db.applications = db.applications.filter((a) => a.id !== id);
    });
    auditService.log("Application Deleted", "AdmissionApplication", `Deleted application ${id}`);
  },
};
