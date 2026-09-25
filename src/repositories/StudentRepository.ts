import { delay, getDb, mutate, uid } from "@/lib/db";
import { formatSupabaseError } from "@/lib/errorUtils";
import { supabase } from "@/lib/supabase/client";
import { authService } from "@/services/authService";
import type { Database } from "@/types/database.types";
import type { Gender, ID, Student, StudentStatus } from "@/types";
import type { StudentEnrollmentHistoryItem, StudentRepository } from "./types";

export class MockStudentRepository implements StudentRepository {
  async getStudents(): Promise<Student[]> {
    return [...getDb().students];
  }

  async getStudent(id: ID): Promise<Student | undefined> {
    return getDb().students.find((s) => s.id === id);
  }

  async getEnrollmentHistory(studentId: ID): Promise<StudentEnrollmentHistoryItem[]> {
    const db = getDb();
    const student = db.students.find((s) => s.id === studentId);
    if (!student) return [];
    const sec = db.sections.find((s) => s.id === student.classSectionId);
    const cls = db.classes.find((c) => c.id === sec?.classId);
    return [
      {
        id: `enr-${student.id}`,
        sectionName: sec?.name || "Unassigned",
        className: cls?.name || "—",
        sessionName: db.sessions[0]?.name || "2026/2027",
        startDate: student.admissionDate,
        status: student.status.toUpperCase(),
      },
    ];
  }

  async createStudent(
    data: Omit<Student, "id" | "admissionNo"> & { admissionNo?: string },
  ): Promise<ID> {
    await delay();
    const id = uid("stu");
    const admissionNo = data.admissionNo || `GISS/2026/${1000 + getDb().students.length + 1}`;
    mutate((db) => {
      db.students.push({
        ...data,
        id,
        admissionNo,
      });
    });
    return id;
  }

  async updateStudent(id: ID, data: Partial<Student>): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.students.findIndex((s) => s.id === id);
      if (idx >= 0) db.students[idx] = { ...db.students[idx], ...data };
    });
  }

  async archiveStudent(id: ID): Promise<void> {
    await delay();
    mutate((db) => {
      const s = db.students.find((x) => x.id === id);
      if (s) s.status = "withdrawn";
    });
  }
}

export class SupabaseStudentRepository implements StudentRepository {
  private getSchoolId(): string {
    const school = authService.getActiveSchool();
    if (!school?.id) {
      throw new Error("No active school context found.");
    }
    return school.id;
  }

  async getStudents(): Promise<Student[]> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("students")
      .select("*, student_enrollments(*), student_guardians(*)")
      .eq("school_id", schoolId)
      .order("admission_number");

    if (error) throw new Error(formatSupabaseError(error));

    return (data || []).map((row) => {
      // Find active enrollment
      const activeEnrollment = (row.student_enrollments || []).find(
        (e: { status: string }) => e.status === "ACTIVE",
      );
      // Find primary guardian
      const primaryGuardian = (row.student_guardians || []).find(
        (g: { is_primary: boolean }) => g.is_primary,
      );

      const statusMap: Record<string, StudentStatus> = {
        ACTIVE: "active",
        WITHDRAWN: "withdrawn",
        GRADUATED: "graduated",
      };

      return {
        id: row.id,
        admissionNo: row.admission_number,
        firstName: row.first_name,
        lastName: row.last_name,
        otherName: row.middle_name || undefined,
        gender: (row.gender as Gender) || "Male",
        dateOfBirth: row.date_of_birth,
        admissionDate: row.admission_date,
        classSectionId: activeEnrollment?.class_section_id || "",
        guardianId: primaryGuardian?.guardian_id || "",
        status: statusMap[row.status] || "active",
        photoUrl: row.photo_url || undefined,
        address: row.address || undefined,
      };
    });
  }

  async getStudent(id: ID): Promise<Student | undefined> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("students")
      .select("*, student_enrollments(*), student_guardians(*)")
      .eq("id", id)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (error) throw new Error(formatSupabaseError(error));
    if (!data) return undefined;

    const activeEnrollment = (data.student_enrollments || []).find(
      (e: { status: string }) => e.status === "ACTIVE",
    );
    const primaryGuardian = (data.student_guardians || []).find(
      (g: { is_primary: boolean }) => g.is_primary,
    );

    const statusMap: Record<string, StudentStatus> = {
      ACTIVE: "active",
      WITHDRAWN: "withdrawn",
      GRADUATED: "graduated",
    };

    return {
      id: data.id,
      admissionNo: data.admission_number,
      firstName: data.first_name,
      lastName: data.last_name,
      otherName: data.middle_name || undefined,
      gender: (data.gender as Gender) || "Male",
      dateOfBirth: data.date_of_birth,
      admissionDate: data.admission_date,
      classSectionId: activeEnrollment?.class_section_id || "",
      guardianId: primaryGuardian?.guardian_id || "",
      status: statusMap[data.status] || "active",
      photoUrl: data.photo_url || undefined,
      address: data.address || undefined,
    };
  }

  async getEnrollmentHistory(studentId: ID): Promise<StudentEnrollmentHistoryItem[]> {
    const schoolId = this.getSchoolId();
    const { data, error } = await supabase
      .from("student_enrollments")
      .select("*, class_sections(name, classes(name)), academic_sessions(name)")
      .eq("student_id", studentId)
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false });

    if (error) throw new Error(formatSupabaseError(error));

    return (data || []).map((row) => {
      const sec = row.class_sections as { name: string; classes: { name: string } | null } | null;
      const sess = row.academic_sessions as { name: string } | null;
      return {
        id: row.id,
        sectionName: sec?.name || "Unassigned",
        className: sec?.classes?.name || "—",
        sessionName: sess?.name || "Session",
        startDate: row.start_date,
        endDate: row.end_date || undefined,
        status: row.status,
      };
    });
  }

  async createStudent(
    data: Omit<Student, "id" | "admissionNo"> & { admissionNo?: string },
  ): Promise<ID> {
    const schoolId = this.getSchoolId();

    // 1. Generate admission number if not provided
    let admissionNo = data.admissionNo;
    if (!admissionNo) {
      const { count } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true })
        .eq("school_id", schoolId);
      const school = authService.getActiveSchool();
      admissionNo = `${school?.code || "SCH"}/${new Date().getFullYear()}/${1000 + (count || 0) + 1}`;
    }

    // 2. Insert into students table
    const { data: created, error } = await supabase
      .from("students")
      .insert({
        school_id: schoolId,
        admission_number: admissionNo,
        first_name: data.firstName,
        last_name: data.lastName,
        middle_name: data.otherName || null,
        gender: data.gender,
        date_of_birth: data.dateOfBirth,
        admission_date: data.admissionDate || new Date().toISOString().split("T")[0],
        address: data.address || null,
        photo_url: data.photoUrl || null,
        status: "ACTIVE",
      })
      .select("id")
      .single();

    if (error) throw new Error(formatSupabaseError(error));
    const studentId = created.id;

    // 3. Get active academic session
    let sessionId: string | null = null;
    const { data: settings } = await supabase
      .from("school_settings")
      .select("current_session_id")
      .eq("school_id", schoolId)
      .maybeSingle();

    sessionId = settings?.current_session_id || null;
    if (!sessionId) {
      const { data: activeSession } = await supabase
        .from("academic_sessions")
        .select("id")
        .eq("school_id", schoolId)
        .eq("is_current", true)
        .maybeSingle();
      sessionId = activeSession?.id || null;
    }

    // 4. Create active enrollment record if classSectionId is provided
    if (data.classSectionId && sessionId) {
      const { error: enrollError } = await supabase.from("student_enrollments").insert({
        school_id: schoolId,
        student_id: studentId,
        class_section_id: data.classSectionId,
        academic_session_id: sessionId,
        status: "ACTIVE",
        start_date: new Date().toISOString().split("T")[0],
      });
      if (enrollError) throw new Error(formatSupabaseError(enrollError));
    }

    // 5. Link guardian if provided
    if (data.guardianId) {
      const { error: guardError } = await supabase.from("student_guardians").insert({
        student_id: studentId,
        guardian_id: data.guardianId,
        is_primary: true,
        receives_notifications: true,
      });
      if (guardError) throw new Error(formatSupabaseError(guardError));
    }

    return studentId;
  }

  async updateStudent(id: ID, data: Partial<Student>): Promise<void> {
    const schoolId = this.getSchoolId();

    // 1. Update students table
    const updatePayload: Database["public"]["Tables"]["students"]["Update"] = {};
    if (data.firstName !== undefined) updatePayload.first_name = data.firstName;
    if (data.lastName !== undefined) updatePayload.last_name = data.lastName;
    if (data.otherName !== undefined) updatePayload.middle_name = data.otherName || null;
    if (data.gender !== undefined) updatePayload.gender = data.gender;
    if (data.dateOfBirth !== undefined) updatePayload.date_of_birth = data.dateOfBirth;
    if (data.admissionDate !== undefined) updatePayload.admission_date = data.admissionDate;
    if (data.address !== undefined) updatePayload.address = data.address || null;
    if (data.photoUrl !== undefined) updatePayload.photo_url = data.photoUrl || null;
    if (data.status !== undefined) {
      updatePayload.status = data.status.toUpperCase();
    }

    if (Object.keys(updatePayload).length > 0) {
      const { error } = await supabase
        .from("students")
        .update(updatePayload)
        .eq("id", id)
        .eq("school_id", schoolId);
      if (error) throw new Error(formatSupabaseError(error));
    }

    // 2. Handle class section / enrollment update (preserves historical enrollments!)
    if (data.classSectionId !== undefined && data.classSectionId !== "") {
      const { data: currentEnrollment } = await supabase
        .from("student_enrollments")
        .select("id, class_section_id, academic_session_id")
        .eq("student_id", id)
        .eq("status", "ACTIVE")
        .maybeSingle();

      if (!currentEnrollment || currentEnrollment.class_section_id !== data.classSectionId) {
        // Close previous active enrollment if exists
        if (currentEnrollment) {
          await supabase
            .from("student_enrollments")
            .update({
              status: "TRANSFERRED",
              end_date: new Date().toISOString().split("T")[0],
            })
            .eq("id", currentEnrollment.id);
        }

        // Determine session
        let sessionId: string | null = currentEnrollment?.academic_session_id || null;
        if (!sessionId) {
          const { data: settings } = await supabase
            .from("school_settings")
            .select("current_session_id")
            .eq("school_id", schoolId)
            .maybeSingle();
          sessionId = settings?.current_session_id || null;
        }
        if (!sessionId) {
          const { data: activeSession } = await supabase
            .from("academic_sessions")
            .select("id")
            .eq("school_id", schoolId)
            .eq("is_current", true)
            .maybeSingle();
          sessionId = activeSession?.id || null;
        }

        if (sessionId) {
          const { error: newEnrollErr } = await supabase.from("student_enrollments").insert({
            school_id: schoolId,
            student_id: id,
            class_section_id: data.classSectionId,
            academic_session_id: sessionId,
            status: "ACTIVE",
            start_date: new Date().toISOString().split("T")[0],
          });
          if (newEnrollErr) throw new Error(formatSupabaseError(newEnrollErr));
        }
      }
    }

    // 3. Handle guardian link update
    if (data.guardianId !== undefined && data.guardianId !== "") {
      // Clear previous primary guardian
      await supabase.from("student_guardians").update({ is_primary: false }).eq("student_id", id);

      const { data: existingLink } = await supabase
        .from("student_guardians")
        .select("id")
        .eq("student_id", id)
        .eq("guardian_id", data.guardianId)
        .maybeSingle();

      if (existingLink) {
        await supabase
          .from("student_guardians")
          .update({ is_primary: true })
          .eq("id", existingLink.id);
      } else {
        await supabase.from("student_guardians").insert({
          student_id: id,
          guardian_id: data.guardianId,
          is_primary: true,
          receives_notifications: true,
        });
      }
    }
  }

  async archiveStudent(id: ID): Promise<void> {
    const schoolId = this.getSchoolId();
    const { error } = await supabase
      .from("students")
      .update({ status: "WITHDRAWN" })
      .eq("id", id)
      .eq("school_id", schoolId);

    if (error) throw new Error(formatSupabaseError(error));
  }
}
