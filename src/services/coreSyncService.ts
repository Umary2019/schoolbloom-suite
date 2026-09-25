import { mutate } from "@/lib/db";
import {
  schoolRepository,
  studentRepository,
  guardianRepository,
  classRepository,
  subjectRepository,
  teacherRepository,
  assignmentRepository,
} from "@/repositories";
import { authService } from "./authService";

/**
 * Synchronizes the 7 core modules from Supabase into the active reactive store:
 * 1. Schools / Settings
 * 2. Students
 * 3. Guardians
 * 4. Classes / Class Sections
 * 5. Subjects
 * 6. Teachers
 * 7. Teacher Assignments
 */
export async function syncCoreDataFromSupabase(schoolId?: string): Promise<void> {
  if (authService.isDemoMode()) return;

  const activeSchool = authService.getActiveSchool();
  const targetSchoolId = schoolId || activeSchool?.id;
  if (!targetSchoolId) return;

  try {
    const [
      school,
      settings,
      classes,
      sections,
      subjects,
      teachers,
      assignments,
      guardians,
      students,
    ] = await Promise.all([
      schoolRepository.getSchool().catch(() => null),
      schoolRepository.getSettings().catch(() => null),
      classRepository.getClasses().catch(() => []),
      classRepository.getSections().catch(() => []),
      subjectRepository.getSubjects().catch(() => []),
      teacherRepository.getTeachers().catch(() => []),
      assignmentRepository.getAssignments().catch(() => []),
      guardianRepository.getGuardians().catch(() => []),
      studentRepository.getStudents().catch(() => []),
    ]);

    mutate((db) => {
      if (school) db.school = school;
      if (settings) db.settings = settings;
      if (classes) db.classes = classes;
      if (sections) db.sections = sections;
      if (subjects) db.subjects = subjects;
      if (teachers) db.teachers = teachers;
      if (assignments) db.assignments = assignments;
      if (guardians) db.guardians = guardians;
      if (students) db.students = students;
    });
  } catch (err) {
    console.error("Failed to sync core data from Supabase:", err);
  }
}
