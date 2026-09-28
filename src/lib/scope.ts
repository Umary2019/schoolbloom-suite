/**
 * What each signed-in user may see. UI-level scoping is applied in the client
 * alongside the backend enforcement for each authenticated school context.
 */
import { getDb } from "@/lib/db";
import type { ClassSection, ID, Student, User } from "@/types";

export function sectionsFor(user: User | null): ClassSection[] {
  if (!user) return [];
  const db = getDb();
  const sorted = [...db.sections].sort((a, b) => a.name.localeCompare(b.name));
  if (["administrator", "principal", "exam_officer"].includes(user.role)) return sorted;
  if (user.role === "teacher" || user.role === "form_master") {
    const ids = new Set(
      db.assignments
        .filter((a) => a.teacherId === user.linkedId || a.teacherId === user.id)
        .map((a) => a.classSectionId),
    );
    db.sections
      .filter((s) => s.formMasterId === user.linkedId || s.formMasterId === user.id)
      .forEach((s) => ids.add(s.id));
    return sorted.filter((s) => ids.has(s.id));
  }
  return [];
}

/** Subjects a user may enter scores for in a section. */
export function subjectIdsFor(user: User | null, sectionId: ID): ID[] {
  if (!user) return [];
  const db = getDb();
  const assigned = db.assignments.filter((a) => a.classSectionId === sectionId);
  if (user.role === "administrator" || user.role === "principal" || user.role === "exam_officer") {
    return [...new Set(assigned.map((a) => a.subjectId))];
  }
  return assigned
    .filter((a) => a.teacherId === user.linkedId || a.teacherId === user.id)
    .map((a) => a.subjectId);
}

/** Children a parent may see, or the student themselves. */
export function linkedStudents(user: User | null): Student[] {
  if (!user) return [];
  const db = getDb();
  if (user.role === "parent") return db.students.filter((s) => s.guardianId === user.linkedId);
  if (user.role === "student") return db.students.filter((s) => s.id === user.linkedId);
  return [];
}

export function canSeeStudent(user: User | null, studentId: ID): boolean {
  if (!user) return false;
  if (user.role === "parent" || user.role === "student")
    return linkedStudents(user).some((s) => s.id === studentId);
  const student = getDb().students.find((s) => s.id === studentId);
  return !!student && sectionsFor(user).some((s) => s.id === student.classSectionId);
}

export const sectionOptions = (sections: ClassSection[]) =>
  sections.map((s) => ({ value: s.id, label: s.name }));
