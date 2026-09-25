import { getDb, mutate } from "@/lib/db";
import { guardianRepository, studentRepository } from "@/repositories";
import type { Guardian, ID, Student } from "@/types";

export interface StudentWithRelations extends Student {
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

  async fetchStudents(): Promise<StudentWithRelations[]> {
    const list = await studentRepository.getStudents();
    mutate((db) => {
      db.students = list;
    });
    return list.map(decorate);
  },

  async fetchStudent(id: ID): Promise<StudentWithRelations | undefined> {
    const student = await studentRepository.getStudent(id);
    if (student) {
      mutate((db) => {
        const idx = db.students.findIndex((s) => s.id === id);
        if (idx >= 0) db.students[idx] = student;
        else db.students.push(student);
      });
      return decorate(student);
    }
    return undefined;
  },

  async getEnrollmentHistory(id: ID) {
    return studentRepository.getEnrollmentHistory(id);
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
    const id = await studentRepository.createStudent(data);
    const students = await studentRepository.getStudents();
    mutate((db) => {
      db.students = students;
    });
    return id;
  },

  async updateStudent(id: ID, data: Partial<Student>) {
    await studentRepository.updateStudent(id, data);
    const students = await studentRepository.getStudents();
    mutate((db) => {
      db.students = students;
    });
  },

  async setStatus(id: ID, status: Student["status"]) {
    if (status === "withdrawn") {
      await studentRepository.archiveStudent(id);
    } else {
      await studentRepository.updateStudent(id, { status });
    }
    const students = await studentRepository.getStudents();
    mutate((db) => {
      db.students = students;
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

  async fetchGuardians() {
    const list = await guardianRepository.getGuardians();
    mutate((db) => {
      db.guardians = list;
    });
    return this.getGuardians();
  },

  async createGuardian(data: Omit<Guardian, "id">) {
    const id = await guardianRepository.createGuardian(data);
    const list = await guardianRepository.getGuardians();
    mutate((db) => {
      db.guardians = list;
    });
    return id;
  },

  async updateGuardian(id: ID, data: Partial<Guardian>) {
    await guardianRepository.updateGuardian(id, data);
    const list = await guardianRepository.getGuardians();
    mutate((db) => {
      db.guardians = list;
    });
  },

  async linkGuardian(studentId: ID, guardianId: ID, isPrimary = true) {
    await guardianRepository.linkGuardian(studentId, guardianId, isPrimary);
    const students = await studentRepository.getStudents();
    mutate((db) => {
      db.students = students;
    });
  },
};
