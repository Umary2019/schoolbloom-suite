import { delay, getDb, mutate, uid } from "@/lib/db";
import { isSupabaseConfigured, supabase } from "@/lib/supabase/client";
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
    await delay();
    const id = uid("sec");
    mutate((db) => {
      db.sections.push({ ...data, id });
    });
    return id;
  },
  async updateSection(id: ID, data: Partial<ClassSection>) {
    await delay();
    mutate((db) => {
      const idx = db.sections.findIndex((s) => s.id === id);
      if (idx >= 0) db.sections[idx] = { ...db.sections[idx], ...data };
    });
  },
  async createClass(data: Omit<SchoolClass, "id">) {
    await delay();
    const id = uid("cls");
    mutate((db) => {
      db.classes.push({ ...data, id });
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
    await delay();
    const id = uid("sub");
    mutate((db) => {
      db.subjects.push({ ...data, id });
    });
    return id;
  },
  async updateSubject(id: ID, data: Partial<Subject>) {
    await delay();
    mutate((db) => {
      const idx = db.subjects.findIndex((s) => s.id === id);
      if (idx >= 0) db.subjects[idx] = { ...db.subjects[idx], ...data };
    });
  },
  async deleteSubject(id: ID) {
    await delay();
    mutate((db) => {
      db.subjects = db.subjects.filter((s) => s.id !== id);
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
    await delay();
    const id = uid("tch");
    mutate((db) => {
      db.teachers.push({
        ...data,
        id,
        staffNo: data.staffNo || `GISS/STF/${100 + db.teachers.length + 1}`,
      });
    });
    return id;
  },
  async updateTeacher(id: ID, data: Partial<Teacher>) {
    await delay();
    mutate((db) => {
      const idx = db.teachers.findIndex((t) => t.id === id);
      if (idx >= 0) db.teachers[idx] = { ...db.teachers[idx], ...data };
    });
  },
  async assign(data: Omit<TeacherAssignment, "id">) {
    await delay();
    const id = uid("asg");
    mutate((db) => {
      const exists = db.assignments.some(
        (a) =>
          a.teacherId === data.teacherId &&
          a.subjectId === data.subjectId &&
          a.classSectionId === data.classSectionId &&
          a.termId === data.termId,
      );
      if (!exists) db.assignments.push({ ...data, id });
    });
    return id;
  },
  async unassign(id: ID) {
    await delay();
    mutate((db) => {
      db.assignments = db.assignments.filter((a) => a.id !== id);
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
  getSettings() {
    return getDb().settings;
  },
  async updateSchool(data: Partial<School>) {
    await delay();
    mutate((db) => {
      db.school = { ...db.school, ...data };
    });
  },
  async updateSettings(data: Partial<Settings>) {
    await delay();
    mutate((db) => {
      db.settings = { ...db.settings, ...data };
    });
  },
};
