import { delay, getDb, mutate, uid } from "@/lib/db";
import { isSupabaseConfigured, supabase } from "@/lib/supabase/client";
import {
  assignmentRepository,
  classRepository,
  schoolRepository,
  subjectRepository,
  teacherRepository,
} from "@/repositories";
import { authService } from "@/services/authService";
import type {
  AcademicSession,
  ClassSection,
  ID,
  School,
  SchoolClass,
  Settings,
  Subject,
  Teacher,
  TeacherAssignment,
  Term,
  User,
} from "@/types";

export const classService = {
  getClasses(): SchoolClass[] {
    return [...getDb().classes].sort((a, b) => a.order - b.order);
  },

  getSections(): ClassSection[] {
    return getDb().sections;
  },

  getSection(id: ID) {
    return getDb().sections.find((s) => s.id === id);
  },

  getSectionsForClass(classId: ID) {
    return getDb().sections.filter((s) => s.classId === classId);
  },

  async createSection(data: Omit<ClassSection, "id">) {
    const id = await classRepository.createSection(data);
    const sections = await classRepository.getSections();
    mutate((db) => {
      db.sections = sections;
    });
    return id;
  },

  async updateSection(id: ID, data: Partial<ClassSection>) {
    await classRepository.updateSection(id, data);
    const sections = await classRepository.getSections();
    mutate((db) => {
      db.sections = sections;
    });
  },

  async createClass(data: Omit<SchoolClass, "id">) {
    const id = await classRepository.createClass(data);
    const classes = await classRepository.getClasses();
    mutate((db) => {
      db.classes = classes;
    });
    return id;
  },
};

export const subjectService = {
  getSubjects(): Subject[] {
    return [...getDb().subjects].sort((a, b) => a.name.localeCompare(b.name));
  },

  getSubject(id: ID) {
    return getDb().subjects.find((s) => s.id === id);
  },

  /** Subjects offered to a class section (arm-aware). */
  getForSection(sectionId: ID): Subject[] {
    const db = getDb();
    const section = db.sections.find((s) => s.id === sectionId);
    if (!section) return [];
    const assigned = db.assignments
      .filter((a) => a.classSectionId === sectionId)
      .map((a) => a.subjectId);
    if (assigned.length > 0) {
      return db.subjects.filter((s) => assigned.includes(s.id));
    }
    return db.subjects.filter((s) => s.classIds.includes(section.classId));
  },

  async createSubject(data: Omit<Subject, "id">) {
    const id = await subjectRepository.createSubject(data);
    const subjects = await subjectRepository.getSubjects();
    mutate((db) => {
      db.subjects = subjects;
    });
    return id;
  },

  async updateSubject(id: ID, data: Partial<Subject>) {
    await subjectRepository.updateSubject(id, data);
    const subjects = await subjectRepository.getSubjects();
    mutate((db) => {
      db.subjects = subjects;
    });
  },

  async deleteSubject(id: ID) {
    await subjectRepository.deleteSubject(id);
    const subjects = await subjectRepository.getSubjects();
    mutate((db) => {
      db.subjects = subjects;
      db.assignments = db.assignments.filter((a) => a.subjectId !== id);
    });
  },
};

export const teacherService = {
  getTeachers(): Teacher[] {
    return [...getDb().teachers].sort((a, b) => a.name.localeCompare(b.name));
  },

  getTeacher(id: ID) {
    return getDb().teachers.find((t) => t.id === id);
  },

  getAssignments(filter?: { teacherId?: ID; sectionId?: ID; termId?: ID }): TeacherAssignment[] {
    return getDb().assignments.filter(
      (a) =>
        (!filter?.teacherId || a.teacherId === filter.teacherId) &&
        (!filter?.sectionId || a.classSectionId === filter.sectionId) &&
        (!filter?.termId || a.termId === filter.termId),
    );
  },

  async createTeacher(data: Omit<Teacher, "id" | "staffNo"> & { staffNo?: string }) {
    const id = await teacherRepository.createTeacher(data);
    const teachers = await teacherRepository.getTeachers();
    mutate((db) => {
      db.teachers = teachers;
    });
    return id;
  },

  async updateTeacher(id: ID, data: Partial<Teacher>) {
    await teacherRepository.updateTeacher(id, data);
    const teachers = await teacherRepository.getTeachers();
    mutate((db) => {
      db.teachers = teachers;
    });
  },

  async assign(data: Omit<TeacherAssignment, "id">) {
    const id = await assignmentRepository.assign(data);
    const assignments = await assignmentRepository.getAssignments();
    mutate((db) => {
      db.assignments = assignments;
    });
    return id;
  },

  async unassign(id: ID) {
    await assignmentRepository.unassign(id);
    const assignments = await assignmentRepository.getAssignments();
    mutate((db) => {
      db.assignments = assignments;
    });
  },
};

export const sessionService = {
  getSessions(): AcademicSession[] {
    return getDb().sessions;
  },

  getTerms(sessionId?: ID): Term[] {
    return getDb().terms.filter((t) => !sessionId || t.sessionId === sessionId);
  },

  getTerm(id: ID) {
    return getDb().terms.find((t) => t.id === id);
  },

  currentTerm(): Term | undefined {
    const db = getDb();
    return db.terms.find((t) => t.id === db.settings.currentTermId) ?? db.terms[0];
  },

  currentSession(): AcademicSession | undefined {
    const db = getDb();
    return db.sessions.find((s) => s.id === db.settings.currentSessionId) ?? db.sessions[0];
  },

  async createSession(data: Omit<AcademicSession, "id">) {
    await delay();
    const id = uid("ses");
    mutate((db) => {
      db.sessions.push({ ...data, id, current: false });
    });
    return id;
  },

  async updateSession(id: ID, data: Partial<AcademicSession>) {
    await delay();
    mutate((db) => {
      const idx = db.sessions.findIndex((s) => s.id === id);
      if (idx >= 0) db.sessions[idx] = { ...db.sessions[idx], ...data };
    });
  },

  async updateTerm(id: ID, data: Partial<Term>) {
    await delay();
    mutate((db) => {
      const idx = db.terms.findIndex((t) => t.id === id);
      if (idx >= 0) db.terms[idx] = { ...db.terms[idx], ...data };
    });
  },
};

export const userService = {
  getUsers(): User[] {
    return getDb().users;
  },

  async updateUser(id: ID, data: Partial<User>) {
    await delay();
    mutate((db) => {
      const idx = db.users.findIndex((u) => u.id === id);
      if (idx >= 0) db.users[idx] = { ...db.users[idx], ...data };
    });
    if (isSupabaseConfigured()) {
      try {
        const updatePayload: { full_name?: string; phone?: string | null } = {};
        if (data.name !== undefined) updatePayload.full_name = data.name;
        if (data.phone !== undefined) updatePayload.phone = data.phone;
        if (Object.keys(updatePayload).length > 0) {
          await supabase.from("profiles").update(updatePayload).eq("id", id);
        }
      } catch (err) {
        console.warn("Could not sync profile update to Supabase:", err);
      }
    }
  },

  async createUser(data: Omit<User, "id">) {
    await delay();
    const id = uid("usr");
    mutate((db) => {
      db.users.push({ ...data, id });
    });
    return id;
  },
};

export const settingsService = {
  getSchool(): School {
    const active = authService.getActiveSchool();
    const base = getDb().school;
    if (active) {
      return {
        ...base,
        id: active.id,
        name: active.name,
        code: active.code,
      };
    }
    return base;
  },

  getSettings(): Settings {
    return getDb().settings;
  },

  async updateSchool(data: Partial<School>) {
    await schoolRepository.updateSchool(data);
    const updated = await schoolRepository.getSchool();
    mutate((db) => {
      db.school = updated;
    });
  },

  async updateSettings(data: Partial<Settings>) {
    await schoolRepository.updateSettings(data);
    const updated = await schoolRepository.getSettings();
    mutate((db) => {
      db.settings = updated;
    });
  },
};
