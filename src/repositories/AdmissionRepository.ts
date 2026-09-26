import type { SupabaseClient } from "@supabase/supabase-js";
import { getDb, mutate, nowIso, uid } from "@/lib/db";
import { formatSupabaseError } from "@/lib/errorUtils";
import { supabase } from "@/lib/supabase/client";
import { authService } from "@/services/authService";
import type { AdmissionApplication, AdmissionApplicationStatus, Gender, ID } from "@/types";
import type { Database } from "@/types/database.types";
import type { AdmissionFilter, AdmissionRepository, AdmissionStats } from "./types";

export function normalizeAdmissionApplicationRow(
  row: Record<string, unknown>,
): AdmissionApplication {
  const rawFirstName = row["first_name"] ? String(row["first_name"]).trim() : "";
  const rawLastName = row["last_name"] ? String(row["last_name"]).trim() : "";
  const rawApplicantName = String(row["applicant_name"] ?? "").trim();

  let applicantFirstName = rawFirstName;
  let applicantLastName = rawLastName;

  if (!applicantFirstName && rawApplicantName) {
    const parts = rawApplicantName.split(/\s+/);
    applicantFirstName = parts[0] ?? "";
    applicantLastName = parts.slice(1).join(" ") || "";
  }

  const classSection =
    typeof row["class_sections"] === "object" && row["class_sections"]
      ? (row["class_sections"] as Record<string, unknown>)
      : null;

  const targetClassId =
    (typeof row["desired_class_id"] === "string" && row["desired_class_id"]) ||
    (typeof classSection?.["class_id"] === "string" && classSection["class_id"]) ||
    (typeof row["desired_class_section_id"] === "string"
      ? String(row["desired_class_section_id"])
      : "") ||
    "";

  const statusMap: Record<string, AdmissionApplicationStatus> = {
    DRAFT: "draft",
    SUBMITTED: "pending",
    UNDER_REVIEW: "under_review",
    APPROVED: "approved",
    REJECTED: "rejected",
    WAITLISTED: "pending",
    ENROLLED: "enrolled",
  };

  const rawStatus = String(row["status"] ?? "").toUpperCase();
  const status: AdmissionApplicationStatus = statusMap[rawStatus] || "pending";

  return {
    id: String(row["id"] ?? ""),
    schoolId: row["school_id"] ? String(row["school_id"]) : undefined,
    applicationNo: String(row["application_number"] ?? ""),
    applicantFirstName,
    applicantLastName,
    applicantOtherName: row["middle_name"] ? String(row["middle_name"]) : undefined,
    gender: (row["gender"] as Gender) || "Male",
    dateOfBirth: String(row["date_of_birth"] ?? ""),
    targetClassId: targetClassId as ID,
    desiredSectionId: row["desired_class_section_id"]
      ? String(row["desired_class_section_id"])
      : undefined,
    academicSessionId: row["academic_session_id"] ? String(row["academic_session_id"]) : undefined,
    academicTermId: row["academic_term_id"] ? String(row["academic_term_id"]) : undefined,
    guardianName: String(row["guardian_name"] ?? ""),
    guardianPhone: String(row["guardian_phone"] ?? ""),
    guardianEmail: String(row["guardian_email"] ?? ""),
    guardianRelationship:
      (row["guardian_relationship"] as AdmissionApplication["guardianRelationship"]) || "Guardian",
    guardianAddress: row["address"] ? String(row["address"]) : undefined,
    previousSchool: row["previous_school"] ? String(row["previous_school"]) : undefined,
    entranceScore:
      typeof row["entrance_score"] === "number"
        ? Number(row["entrance_score"])
        : row["entrance_score"]
          ? Number(row["entrance_score"])
          : undefined,
    status,
    appliedDate: String(row["application_date"] ?? row["created_at"] ?? new Date().toISOString()),
    reviewNotes: row["review_note"] ? String(row["review_note"]) : undefined,
    rejectionReason: row["rejection_reason"] ? String(row["rejection_reason"]) : undefined,
    decisionDate: row["reviewed_at"] ? String(row["reviewed_at"]) : undefined,
    enrolledStudentId: row["enrolled_student_id"] ? String(row["enrolled_student_id"]) : undefined,
    enrolledEnrollmentId: row["enrolled_enrollment_id"]
      ? String(row["enrolled_enrollment_id"])
      : undefined,
    enrolledAt: row["enrolled_at"] ? String(row["enrolled_at"]) : undefined,
    createdAt: row["created_at"] ? String(row["created_at"]) : undefined,
    updatedAt: row["updated_at"] ? String(row["updated_at"]) : undefined,
  };
}

export class MockAdmissionRepository implements AdmissionRepository {
  async getApplications(filter?: AdmissionFilter): Promise<AdmissionApplication[]> {
    let list = [...getDb().applications];

    if (filter?.status) {
      list = list.filter((app) => app.status === filter.status);
    }
    if (filter?.classId) {
      list = list.filter((app) => app.targetClassId === filter.classId);
    }
    if (filter?.sessionId) {
      list = list.filter((app) => app.academicSessionId === filter.sessionId);
    }
    if (filter?.termId) {
      list = list.filter((app) => app.academicTermId === filter.termId);
    }
    if (filter?.search) {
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
  }

  async getApplication(id: ID): Promise<AdmissionApplication | undefined> {
    return getDb().applications.find((app) => app.id === id);
  }

  async createApplication(
    data: Omit<AdmissionApplication, "id" | "applicationNo" | "appliedDate" | "status"> & {
      status?: AdmissionApplicationStatus;
      applicationNo?: string;
      appliedDate?: string;
    },
  ): Promise<AdmissionApplication> {
    const id = uid("app");
    const count = getDb().applications.length + 1;
    const applicationNo =
      data.applicationNo || `APP-${new Date().getFullYear()}-${String(count).padStart(3, "0")}`;
    const newApp: AdmissionApplication = {
      ...data,
      id,
      applicationNo,
      status: data.status || "pending",
      appliedDate: data.appliedDate || nowIso().slice(0, 10),
    };

    mutate((db) => {
      db.applications.unshift(newApp);
    });

    return newApp;
  }

  async updateApplication(id: ID, data: Partial<AdmissionApplication>): Promise<void> {
    mutate((db) => {
      const idx = db.applications.findIndex((app) => app.id === id);
      if (idx !== -1) {
        db.applications[idx] = { ...db.applications[idx], ...data };
      }
    });
  }

  async submitApplication(id: ID): Promise<void> {
    mutate((db) => {
      const app = db.applications.find((a) => a.id === id);
      if (!app) throw new Error("Application not found");
      if (app.status !== "draft") {
        throw new Error(`Cannot submit application in '${app.status}' status`);
      }
      app.status = "pending";
      app.appliedDate = nowIso().slice(0, 10);
    });
  }

  async decideApplication(
    id: ID,
    status: "approved" | "rejected" | "under_review",
    reviewNotes?: string,
    rejectionReason?: string,
  ): Promise<void> {
    mutate((db) => {
      const app = db.applications.find((candidate) => candidate.id === id);
      if (!app) throw new Error("Application not found");
      if (app.status === "enrolled") {
        throw new Error("Cannot change status of an already enrolled application");
      }
      app.status = status;
      if (reviewNotes !== undefined) app.reviewNotes = reviewNotes;
      if (rejectionReason !== undefined) app.rejectionReason = rejectionReason;
      app.decisionDate = nowIso().slice(0, 10);
    });
  }

  async enrollApplicant(
    id: ID,
    classSectionId: ID,
    options?: {
      academicSessionId?: ID;
      academicTermId?: ID;
      admissionNumber?: string;
    },
  ): Promise<ID> {
    const db = getDb();
    const app = db.applications.find((candidate) => candidate.id === id);
    if (!app) throw new Error("Application not found");
    if (app.status === "enrolled" || app.enrolledStudentId) {
      throw new Error(`Application ${app.applicationNo} is already enrolled`);
    }
    if (app.status !== "approved") {
      throw new Error(`Only approved applications can be enrolled (current status: ${app.status})`);
    }

    const studentId = uid("st");
    const guardianId = uid("grd");
    const admissionNo =
      options?.admissionNumber ||
      `GISS/${new Date().getFullYear()}/${String(db.students.length + 1).padStart(3, "0")}`;

    mutate((draft) => {
      draft.guardians.push({
        id: guardianId,
        name: app.guardianName,
        phone: app.guardianPhone,
        email: app.guardianEmail,
        relationship: app.guardianRelationship,
        address: app.guardianAddress,
        notificationPreference: "Both",
      });

      draft.students.push({
        id: studentId,
        admissionNo,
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

      const targetApp = draft.applications.find((candidate) => candidate.id === id);
      if (targetApp) {
        targetApp.status = "enrolled";
        targetApp.enrolledStudentId = studentId;
        targetApp.decisionDate = nowIso().slice(0, 10);
      }
    });

    return studentId;
  }

  async deleteApplication(id: ID): Promise<void> {
    mutate((db) => {
      db.applications = db.applications.filter((app) => app.id !== id);
    });
  }

  async getStats(filter?: { sessionId?: ID; termId?: ID }): Promise<AdmissionStats> {
    let list = [...getDb().applications];
    if (filter?.sessionId) {
      list = list.filter((app) => app.academicSessionId === filter.sessionId);
    }
    if (filter?.termId) {
      list = list.filter((app) => app.academicTermId === filter.termId);
    }

    return {
      total: list.length,
      draft: list.filter((a) => a.status === "draft").length,
      submitted: list.filter((a) => a.status === "pending").length,
      underReview: list.filter((a) => a.status === "under_review").length,
      approved: list.filter((a) => a.status === "approved").length,
      rejected: list.filter((a) => a.status === "rejected").length,
      enrolled: list.filter((a) => a.status === "enrolled").length,
    };
  }
}

export class SupabaseAdmissionRepository implements AdmissionRepository {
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

  private async resolveDesiredSectionId(classId?: ID): Promise<ID | null> {
    if (!classId) return null;
    const schoolId = this.getSchoolId();
    const { data, error } = await this.client
      .from("class_sections")
      .select("id")
      .eq("school_id", schoolId)
      .eq("class_id", classId)
      .order("name")
      .limit(1)
      .maybeSingle();

    if (error && error.code !== "PGRST116") throw new Error(formatSupabaseError(error));
    return data?.id ?? null;
  }

  async getApplications(filter?: AdmissionFilter): Promise<AdmissionApplication[]> {
    const schoolId = this.getSchoolId();
    let query = this.client
      .from("admission_applications")
      .select("*, class_sections(id, name, class_id)")
      .eq("school_id", schoolId);

    if (filter?.status) {
      const statusDbMap: Record<AdmissionApplicationStatus, string[]> = {
        draft: ["DRAFT"],
        pending: ["SUBMITTED", "WAITLISTED"],
        under_review: ["UNDER_REVIEW"],
        approved: ["APPROVED"],
        rejected: ["REJECTED"],
        enrolled: ["ENROLLED"],
      };
      const dbStatuses = statusDbMap[filter.status] || [filter.status.toUpperCase()];
      if (dbStatuses.length === 1) {
        query = query.eq("status", dbStatuses[0]);
      } else {
        query = query.in("status", dbStatuses);
      }
    }

    if (filter?.classId) {
      query = query.or(
        `desired_class_id.eq.${filter.classId},desired_class_section_id.eq.${filter.classId}`,
      );
    }

    if (filter?.sessionId) {
      query = query.eq("academic_session_id", filter.sessionId);
    }

    if (filter?.termId) {
      query = query.eq("academic_term_id", filter.termId);
    }

    if (filter?.search) {
      const q = filter.search.trim();
      query = query.or(
        `applicant_name.ilike.%${q}%,application_number.ilike.%${q}%,guardian_name.ilike.%${q}%,guardian_phone.ilike.%${q}%`,
      );
    }

    const { data, error } = await query.order("application_date", { ascending: false });

    if (error) throw new Error(formatSupabaseError(error));
    return (data || []).map((row) =>
      normalizeAdmissionApplicationRow(row as Record<string, unknown>),
    );
  }

  async getApplication(id: ID): Promise<AdmissionApplication | undefined> {
    const schoolId = this.getSchoolId();
    const { data, error } = await this.client
      .from("admission_applications")
      .select("*, class_sections(id, name, class_id)")
      .eq("id", id)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (error && error.code !== "PGRST116") throw new Error(formatSupabaseError(error));
    if (!data) return undefined;

    return normalizeAdmissionApplicationRow(data as Record<string, unknown>);
  }

  async createApplication(
    data: Omit<AdmissionApplication, "id" | "applicationNo" | "appliedDate" | "status"> & {
      status?: AdmissionApplicationStatus;
      applicationNo?: string;
      appliedDate?: string;
    },
  ): Promise<AdmissionApplication> {
    const schoolId = this.getSchoolId();

    let applicationNo = data.applicationNo;
    if (!applicationNo) {
      const { count, error: countError } = await this.client
        .from("admission_applications")
        .select("id", { count: "exact", head: true })
        .eq("school_id", schoolId);

      if (countError) throw new Error(formatSupabaseError(countError));
      applicationNo = `APP-${new Date().getFullYear()}-${String((count || 0) + 1).padStart(3, "0")}`;
    }

    const desiredSectionId =
      data.desiredSectionId || (await this.resolveDesiredSectionId(data.targetClassId));

    const applicantFullName = `${data.applicantFirstName} ${data.applicantLastName}`.trim();

    const dbStatus = data.status === "draft" ? "DRAFT" : "SUBMITTED";

    const payload: Database["public"]["Tables"]["admission_applications"]["Insert"] = {
      school_id: schoolId,
      application_number: applicationNo,
      first_name: data.applicantFirstName,
      last_name: data.applicantLastName,
      middle_name: data.applicantOtherName || null,
      applicant_name: applicantFullName,
      date_of_birth: data.dateOfBirth,
      gender: data.gender,
      previous_school: data.previousSchool || null,
      guardian_name: data.guardianName,
      guardian_phone: data.guardianPhone,
      guardian_email: data.guardianEmail || null,
      guardian_relationship: data.guardianRelationship || "Guardian",
      address: data.guardianAddress || null,
      desired_class_id: data.targetClassId || null,
      desired_class_section_id: desiredSectionId || null,
      academic_session_id: data.academicSessionId || null,
      academic_term_id: data.academicTermId || null,
      entrance_score: data.entranceScore ?? null,
      application_date: data.appliedDate || new Date().toISOString().split("T")[0],
      status: dbStatus,
      review_note: data.reviewNotes || null,
      rejection_reason: data.rejectionReason || null,
      reviewed_at: null,
    };

    const { data: created, error } = await this.client
      .from("admission_applications")
      .insert(payload)
      .select("*, class_sections(id, name, class_id)")
      .single();

    if (error) throw new Error(formatSupabaseError(error));
    return normalizeAdmissionApplicationRow(created as Record<string, unknown>);
  }

  async updateApplication(id: ID, data: Partial<AdmissionApplication>): Promise<void> {
    const schoolId = this.getSchoolId();
    const updatePayload: Database["public"]["Tables"]["admission_applications"]["Update"] = {};

    if (data.applicantFirstName !== undefined) updatePayload.first_name = data.applicantFirstName;
    if (data.applicantLastName !== undefined) updatePayload.last_name = data.applicantLastName;
    if (data.applicantOtherName !== undefined)
      updatePayload.middle_name = data.applicantOtherName || null;

    if (data.applicantFirstName !== undefined || data.applicantLastName !== undefined) {
      const current = await this.getApplication(id);
      const first = data.applicantFirstName ?? current?.applicantFirstName ?? "";
      const last = data.applicantLastName ?? current?.applicantLastName ?? "";
      updatePayload.applicant_name = `${first} ${last}`.trim();
    }

    if (data.gender !== undefined) updatePayload.gender = data.gender;
    if (data.dateOfBirth !== undefined) updatePayload.date_of_birth = data.dateOfBirth;
    if (data.previousSchool !== undefined)
      updatePayload.previous_school = data.previousSchool || null;
    if (data.guardianName !== undefined) updatePayload.guardian_name = data.guardianName;
    if (data.guardianPhone !== undefined) updatePayload.guardian_phone = data.guardianPhone;
    if (data.guardianEmail !== undefined) updatePayload.guardian_email = data.guardianEmail || null;
    if (data.guardianRelationship !== undefined)
      updatePayload.guardian_relationship = data.guardianRelationship;
    if (data.guardianAddress !== undefined) updatePayload.address = data.guardianAddress || null;
    if (data.reviewNotes !== undefined) updatePayload.review_note = data.reviewNotes || null;
    if (data.rejectionReason !== undefined)
      updatePayload.rejection_reason = data.rejectionReason || null;
    if (data.entranceScore !== undefined) updatePayload.entrance_score = data.entranceScore ?? null;
    if (data.academicSessionId !== undefined)
      updatePayload.academic_session_id = data.academicSessionId || null;
    if (data.academicTermId !== undefined)
      updatePayload.academic_term_id = data.academicTermId || null;

    if (data.targetClassId !== undefined) {
      updatePayload.desired_class_id = data.targetClassId || null;
      if (!data.desiredSectionId) {
        updatePayload.desired_class_section_id = await this.resolveDesiredSectionId(
          data.targetClassId,
        );
      }
    }

    if (data.desiredSectionId !== undefined) {
      updatePayload.desired_class_section_id = data.desiredSectionId || null;
    }

    if (Object.keys(updatePayload).length > 0) {
      const { error } = await this.client
        .from("admission_applications")
        .update(updatePayload)
        .eq("id", id)
        .eq("school_id", schoolId);

      if (error) throw new Error(formatSupabaseError(error));
    }
  }

  async submitApplication(id: ID): Promise<void> {
    const schoolId = this.getSchoolId();
    const { error } = await this.client
      .from("admission_applications")
      .update({
        status: "SUBMITTED",
        application_date: new Date().toISOString().split("T")[0],
      })
      .eq("id", id)
      .eq("school_id", schoolId);

    if (error) throw new Error(formatSupabaseError(error));
  }

  async decideApplication(
    id: ID,
    status: "approved" | "rejected" | "under_review",
    reviewNotes?: string,
    rejectionReason?: string,
  ): Promise<void> {
    const schoolId = this.getSchoolId();
    const userRes = await this.client.auth.getUser();
    const updatePayload: Database["public"]["Tables"]["admission_applications"]["Update"] = {
      status: status.toUpperCase(),
      reviewed_at: new Date().toISOString(),
      reviewed_by: userRes.data.user?.id ?? null,
    };

    if (reviewNotes !== undefined) updatePayload.review_note = reviewNotes || null;
    if (rejectionReason !== undefined) updatePayload.rejection_reason = rejectionReason || null;

    const { error } = await this.client
      .from("admission_applications")
      .update(updatePayload)
      .eq("id", id)
      .eq("school_id", schoolId);

    if (error) throw new Error(formatSupabaseError(error));
  }

  async enrollApplicant(
    id: ID,
    classSectionId: ID,
    options?: {
      academicSessionId?: ID;
      academicTermId?: ID;
      admissionNumber?: string;
    },
  ): Promise<ID> {
    const { data, error } = await this.client.rpc("enroll_admission_application", {
      p_application_id: id,
      p_class_section_id: classSectionId,
      p_academic_session_id: options?.academicSessionId || undefined,
      p_academic_term_id: options?.academicTermId || undefined,
      p_admission_number: options?.admissionNumber || undefined,
    });

    if (error) throw new Error(formatSupabaseError(error));

    const result = data as { student_id?: string };
    if (!result?.student_id) {
      throw new Error("Database returned an empty student ID upon enrollment");
    }

    return result.student_id;
  }

  async deleteApplication(id: ID): Promise<void> {
    const schoolId = this.getSchoolId();
    const { error } = await this.client
      .from("admission_applications")
      .delete()
      .eq("id", id)
      .eq("school_id", schoolId);

    if (error) throw new Error(formatSupabaseError(error));
  }

  async getStats(filter?: { sessionId?: ID; termId?: ID }): Promise<AdmissionStats> {
    const apps = await this.getApplications(filter);
    return {
      total: apps.length,
      draft: apps.filter((a) => a.status === "draft").length,
      submitted: apps.filter((a) => a.status === "pending").length,
      underReview: apps.filter((a) => a.status === "under_review").length,
      approved: apps.filter((a) => a.status === "approved").length,
      rejected: apps.filter((a) => a.status === "rejected").length,
      enrolled: apps.filter((a) => a.status === "enrolled").length,
    };
  }
}

export const mockAdmissionRepository = new MockAdmissionRepository();
export const supabaseAdmissionRepository = new SupabaseAdmissionRepository();
