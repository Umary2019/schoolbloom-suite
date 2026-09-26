import { mutate } from "@/lib/db";
import {
  schoolRepository,
  studentRepository,
  guardianRepository,
  classRepository,
  subjectRepository,
  teacherRepository,
  assignmentRepository,
  attendanceRepository,
  assessmentRepository,
  scoreRepository,
  resultRepository,
  admissionRepository,
} from "@/repositories";
import { authService } from "./authService";

/**
 * Synchronizes core modules, attendance, assessments, and scores from Supabase into the active reactive store:
 * 1. Schools / Settings
 * 2. Students
 * 3. Guardians
 * 4. Classes / Class Sections
 * 5. Subjects
 * 6. Teachers
 * 7. Teacher Assignments
 * 8. Attendance (Sessions & Records)
 * 9. Assessments (Schemes & Components)
 * 10. Scores (Submissions & Student Scores)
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
      attendanceSessions,
      attendanceRecords,
      schemes,
      components,
      submissions,
      scores,
      results,
      applications,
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
      attendanceRepository.getSessions().catch(() => []),
      attendanceRepository.getRecords().catch(() => []),
      assessmentRepository.getSchemes().catch(() => []),
      assessmentRepository.getComponents().catch(() => []),
      scoreRepository.getSubmissions().catch(() => []),
      scoreRepository.getScores().catch(() => []),
      resultRepository.getResults().catch(() => []),
      admissionRepository.getApplications().catch(() => []),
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
      if (attendanceSessions) db.attendanceSessions = attendanceSessions;
      if (attendanceRecords) db.attendanceRecords = attendanceRecords;
      if (schemes && schemes.length > 0) db.schemes = schemes;
      if (components && components.length > 0) db.components = components;
      if (submissions) db.submissions = submissions;
      if (scores) db.scores = scores;
      if (results) db.results = results;
      if (applications) db.applications = applications;
    });
  } catch (err) {
    console.error("Failed to sync core data from Supabase:", err);
  }
}
