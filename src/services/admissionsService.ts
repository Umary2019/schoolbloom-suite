import { getDb, mutate } from "@/lib/db";
import { admissionRepository, studentRepository, guardianRepository } from "@/repositories";
import type { AdmissionFilter, AdmissionStats } from "@/repositories/types";
import { auditService } from "@/services/auditService";
import { notificationService } from "@/services/notificationService";
import type { AdmissionApplication, AdmissionApplicationStatus, ID } from "@/types";

export const admissionsService = {
  getApplications(filter?: AdmissionFilter): AdmissionApplication[] {
    let list = getDb().applications;
    if (!filter) return list;

    if (filter.status) {
      list = list.filter((app) => app.status === filter.status);
    }
    if (filter.classId) {
      list = list.filter((app) => app.targetClassId === filter.classId);
    }
    if (filter.sessionId) {
      list = list.filter((app) => app.academicSessionId === filter.sessionId);
    }
    if (filter.termId) {
      list = list.filter((app) => app.academicTermId === filter.termId);
    }
    if (filter.search) {
      const q = filter.search.toLowerCase();
      list = list.filter(
        (app) =>
          app.applicationNo.toLowerCase().includes(q) ||
          app.applicantFirstName.toLowerCase().includes(q) ||
          app.applicantLastName.toLowerCase().includes(q) ||
          app.guardianName.toLowerCase().includes(q) ||
          app.guardianPhone.toLowerCase().includes(q),
      );
    }
    return list;
  },

  async syncFromSupabase(filter?: AdmissionFilter): Promise<AdmissionApplication[]> {
    const applications = await admissionRepository.getApplications(filter);
    mutate((db) => {
      db.applications = applications;
    });
    return applications;
  },

  async fetchApplications(filter?: AdmissionFilter): Promise<AdmissionApplication[]> {
    return this.syncFromSupabase(filter);
  },

  async getApplication(id: ID): Promise<AdmissionApplication | undefined> {
    const app = await admissionRepository.getApplication(id);
    if (app) {
      mutate((db) => {
        const idx = db.applications.findIndex((candidate) => candidate.id === id);
        if (idx >= 0) db.applications[idx] = app;
        else db.applications.unshift(app);
      });
    }
    return app;
  },

  async createApplication(
    data: Omit<AdmissionApplication, "id" | "applicationNo" | "appliedDate" | "status"> & {
      status?: AdmissionApplicationStatus;
      applicationNo?: string;
      appliedDate?: string;
    },
  ): Promise<AdmissionApplication> {
    if (!data.applicantFirstName?.trim() || !data.applicantLastName?.trim()) {
      throw new Error("Applicant first and last name are required");
    }
    if (!data.guardianName?.trim() || !data.guardianPhone?.trim()) {
      throw new Error("Guardian contact name and phone number are required");
    }
    if (!data.dateOfBirth?.trim()) {
      throw new Error("Applicant date of birth is required");
    }

    const app = await admissionRepository.createApplication(data);
    await this.syncFromSupabase();

    auditService.log(
      "CREATE",
      "AdmissionApplication",
      `Registered admission application ${app.applicationNo} for ${data.applicantFirstName} ${data.applicantLastName}`,
    );

    try {
      await notificationService.push({
        title: "New Admission Application",
        body: `Application ${app.applicationNo} submitted for ${data.applicantFirstName} ${data.applicantLastName}.`,
        audience: ["administrator", "principal"],
        category: "system",
      });
    } catch {
      // Non-blocking notification
    }

    return app;
  },

  async updateApplication(id: ID, data: Partial<AdmissionApplication>): Promise<void> {
    await admissionRepository.updateApplication(id, data);
    await this.syncFromSupabase();

    auditService.log("UPDATE", "AdmissionApplication", `Updated admission application ${id}`);
  },

  async submitApplication(id: ID): Promise<void> {
    await admissionRepository.submitApplication(id);
    await this.syncFromSupabase();

    auditService.log(
      "SUBMIT",
      "AdmissionApplication",
      `Submitted admission application ${id} for formal review`,
    );
  },

  async approveApplication(id: ID, reviewNotes?: string): Promise<void> {
    await this.decideApplication(id, "approved", reviewNotes);
  },

  async rejectApplication(id: ID, rejectionReason?: string, reviewNotes?: string): Promise<void> {
    await this.decideApplication(id, "rejected", reviewNotes, rejectionReason);
  },

  async decideApplication(
    id: ID,
    status: "approved" | "rejected" | "under_review",
    reviewNotes?: string,
    rejectionReason?: string,
  ): Promise<void> {
    await admissionRepository.decideApplication(id, status, reviewNotes, rejectionReason);
    await this.syncFromSupabase();

    auditService.log(
      status.toUpperCase(),
      "AdmissionApplication",
      `Application ${id} decision updated to ${status}${rejectionReason ? ` (Reason: ${rejectionReason})` : ""}`,
    );

    try {
      if (status === "approved") {
        await notificationService.push({
          title: "Admission Approved",
          body: `Application ${id} was officially approved for enrollment.`,
          audience: ["administrator", "principal"],
          category: "system",
        });
      }
    } catch {
      // Non-blocking notification
    }
  },

  async enrollApplicant(
    id: ID,
    classSectionId: ID,
    options?: {
      academicSessionId?: ID;
      academicTermId?: ID;
      admissionNumber?: string;
    },
  ): Promise<ID> {
    if (!classSectionId) {
      throw new Error("Class section is required to enroll applicant");
    }

    const studentId = await admissionRepository.enrollApplicant(id, classSectionId, options);

    // Refresh reactive stores across admissions, students, and guardians
    await Promise.all([
      this.syncFromSupabase(),
      studentRepository
        .getStudents()
        .then((students) => {
          mutate((db) => {
            db.students = students;
          });
        })
        .catch(() => null),
      guardianRepository
        .getGuardians()
        .then((guardians) => {
          mutate((db) => {
            db.guardians = guardians;
          });
        })
        .catch(() => null),
    ]);

    auditService.log(
      "ENROLL",
      "Student",
      `Converted approved application ${id} into enrolled student ${studentId} in section ${classSectionId}`,
    );

    try {
      await notificationService.push({
        title: "Student Enrolled",
        body: `Applicant from application ${id} was successfully enrolled as a student.`,
        audience: ["administrator", "principal"],
        category: "system",
      });
    } catch {
      // Non-blocking notification
    }

    return studentId;
  },

  async deleteApplication(id: ID): Promise<void> {
    await admissionRepository.deleteApplication(id);
    await this.syncFromSupabase();

    auditService.log("DELETE", "AdmissionApplication", `Deleted admission application ${id}`);
  },

  async getStats(filter?: { sessionId?: ID; termId?: ID }): Promise<AdmissionStats> {
    return admissionRepository.getStats(filter);
  },
};

export const admissionService = admissionsService;
