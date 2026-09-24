import { delay, getDb, mutate, uid } from "@/lib/db";
import type { Guardian, ID, Student } from "@/types";

export interface StudentWithRelations extends Student {
  // decorated view model

  fullName: string;
  sectionName: string;
  className: string;
  guardian?: Guardian | undefined;
}

function decorate(student: Student): StudentWithRelations {
  const db = getDb();
  const section = db.sections.find((s) => s.id === student.classSectionId);
  const klass = db.classes.find((c) => c.id === section?.classId);
  return {
    ...student,
    fullName: `${student.firstName} ${student.lastName}`,
    sectionName: section?.name ?? "Unassigned",
    className: klass?.name ?? "—",
    guardian: db.guardians.find((g) => g.id === student.guardianId),
  };
}

export const studentService = {
  getStudents(): StudentWithRelations[] {
    return getDb().students.map(decorate);
  },
  getStudent(id: ID): StudentWithRelations | undefined {
    const student = getDb().students.find((s) => s.id === id);
    return student ? decorate(student) : undefined;
  },
  getBySection(sectionId: ID): StudentWithRelations[] {
    return getDb()
      .students.filter((s) => s.classSectionId === sectionId && s.status === "active")
      .map(decorate)
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  },
  getByGuardian(guardianId: ID): StudentWithRelations[] {
    return getDb()
      .students.filter((s) => s.guardianId === guardianId)
      .map(decorate);
  },
  async createStudent(data: Omit<Student, "id" | "admissionNo"> & { admissionNo?: string }) {
    await delay();
    const id = uid("stu");
    mutate((db) => {
      db.students.push({
        ...data,
        id,
        admissionNo: data.admissionNo || `GISS/2026/${1000 + db.students.length + 1}`,
      });
    });
    return id;
  },
  async updateStudent(id: ID, data: Partial<Student>) {
    await delay();
    mutate((db) => {
      const idx = db.students.findIndex((s) => s.id === id);
      if (idx >= 0) db.students[idx] = { ...db.students[idx], ...data };
    });
  },
  async setStatus(id: ID, status: Student["status"]) {
    await delay();
    mutate((db) => {
      const s = db.students.find((x) => x.id === id);
      if (s) s.status = status;
    });
  },
  toCsv(rows: StudentWithRelations[]): string {
    const header = ["Admission No", "Name", "Gender", "Class", "Guardian", "Phone", "Status"];
    const body = rows.map((r) =>
      [
        r.admissionNo,
        r.fullName,
        r.gender,
        r.sectionName,
        r.guardian?.name ?? "",
        r.guardian?.phone ?? "",
        r.status,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    return [header.join(","), ...body].join("\n");
  },
};

export const guardianService = {
  getGuardians(): (Guardian & { children: StudentWithRelations[] })[] {
    return getDb().guardians.map((g) => ({
      ...g,
      children: getDb()
        .students.filter((s) => s.guardianId === g.id)
        .map(decorate),
    }));
  },
  getGuardian(id: ID) {
    return this.getGuardians().find((g) => g.id === id);
  },
  async createGuardian(data: Omit<Guardian, "id">) {
    await delay();
    const id = uid("grd");
    mutate((db) => {
      db.guardians.push({ ...data, id });
    });
    return id;
  },
  async updateGuardian(id: ID, data: Partial<Guardian>) {
    await delay();
    mutate((db) => {
      const idx = db.guardians.findIndex((g) => g.id === id);
      if (idx >= 0) db.guardians[idx] = { ...db.guardians[idx], ...data };
    });
  },
};
