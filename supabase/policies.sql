-- ==============================================================================
-- GISS SCHOOL MANAGEMENT SYSTEM: ROW LEVEL SECURITY (RLS) POLICIES
-- Target Database: PostgreSQL 15+ (Supabase)
-- ==============================================================================

-- 1. HELPER FUNCTIONS
create or replace function public.current_user_school_id()
returns uuid language sql stable as $$
  select school_id from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_role()
returns text language sql stable as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin_or_principal()
returns boolean language sql stable as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('administrator', 'principal')
  );
$$;

-- Enable RLS across all tables
alter table public.schools enable row level security;
alter table public.profiles enable row level security;
alter table public.academic_sessions enable row level security;
alter table public.terms enable row level security;
alter table public.classes enable row level security;
alter table public.class_sections enable row level security;
alter table public.guardians enable row level security;
alter table public.students enable row level security;
alter table public.teachers enable row level security;
alter table public.subjects enable row level security;
alter table public.teacher_assignments enable row level security;
alter table public.assessment_schemes enable row level security;
alter table public.assessment_components enable row level security;
alter table public.score_submissions enable row level security;
alter table public.scores enable row level security;
alter table public.term_results enable row level security;
alter table public.report_cards enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notifications enable row level security;

-- ==============================================================================
-- 2. SCHOOL TENANT ISOLATION POLICIES
-- ==============================================================================

-- Profiles: Users can read profiles in the same school; users can update their own profile
create policy "Users can view members of their own school"
on public.profiles for select
using (school_id = public.current_user_school_id() or auth.uid() = id);

create policy "Users can update their own profile"
on public.profiles for update
using (auth.uid() = id);

-- Classes & Sections: Visible to everyone in the school; manageable by Admin
create policy "Class viewing within school"
on public.classes for select
using (school_id = public.current_user_school_id());

create policy "Class management by admins"
on public.classes for all
using (public.is_admin_or_principal() and school_id = public.current_user_school_id());

create policy "Section viewing within school"
on public.class_sections for select
using (class_id in (select id from public.classes where school_id = public.current_user_school_id()));

-- ==============================================================================
-- 3. STUDENT & GUARDIAN ACCESS RULES
-- ==============================================================================

-- Students:
-- Admins/Principals/Teachers: see all active students in their school
-- Parents: see only their assigned children
-- Students: see only their own record
create policy "Student selective access"
on public.students for select
using (
  school_id = public.current_user_school_id() and (
    public.current_user_role() in ('administrator', 'principal', 'exam_officer', 'teacher', 'form_master', 'accountant')
    or (public.current_user_role() = 'parent' and guardian_id in (select id from public.guardians where user_id = auth.uid()))
    or (public.current_user_role() = 'student' and user_id = auth.uid())
  )
);

create policy "Student management by admins"
on public.students for all
using (public.is_admin_or_principal() and school_id = public.current_user_school_id());

-- ==============================================================================
-- 4. TEACHER ASSIGNMENTS & SCORE ENTRY RULES
-- ==============================================================================

-- Score Submissions:
-- Teachers can create/edit score submissions ONLY for classes & subjects assigned to them
create policy "Teachers manage their assigned score submissions"
on public.score_submissions for all
using (
  public.is_admin_or_principal()
  or (
    submitted_by = auth.uid()
    and exists (
      select 1 from public.teacher_assignments ta
      join public.teachers t on ta.teacher_id = t.id
      where t.user_id = auth.uid()
        and ta.class_section_id = score_submissions.class_section_id
        and ta.subject_id = score_submissions.subject_id
    )
  )
);

-- Scores:
-- Accessible if submission is accessible
create policy "Scores access governed by submission"
on public.scores for all
using (
  exists (
    select 1 from public.score_submissions s
    where s.id = scores.submission_id
  )
);

-- ==============================================================================
-- 5. FORM MASTER CLASS REVIEW RULES
-- ==============================================================================

-- Form masters can view/review results for their class arm
create policy "Form master term results review"
on public.term_results for select
using (
  public.is_admin_or_principal()
  or public.current_user_role() = 'exam_officer'
  or (
    public.current_user_role() = 'form_master'
    and class_section_id in (
      select id from public.class_sections where form_master_id = auth.uid()
    )
  )
  or (
    -- Published results visible to parents and students
    status = 'published'
    and (
      (public.current_user_role() = 'student' and student_id in (select id from public.students where user_id = auth.uid()))
      or (public.current_user_role() = 'parent' and student_id in (select s.id from public.students s join public.guardians g on s.guardian_id = g.id where g.user_id = auth.uid()))
    )
  )
);

-- ==============================================================================
-- 6. ATTENDANCE & NOTIFICATIONS
-- ==============================================================================

-- Attendance:
-- Teachers/Form masters can take attendance; parents and students can only view
create policy "Attendance session recording"
on public.attendance_sessions for all
using (
  public.is_admin_or_principal()
  or recorded_by = auth.uid()
  or exists (
    select 1 from public.class_sections cs
    where cs.id = attendance_sessions.class_section_id
      and cs.form_master_id = auth.uid()
  )
);

create policy "Attendance record view"
on public.attendance_records for select
using (
  public.is_admin_or_principal()
  or public.current_user_role() in ('teacher', 'form_master')
  or (public.current_user_role() = 'student' and student_id in (select id from public.students where user_id = auth.uid()))
  or (public.current_user_role() = 'parent' and student_id in (select s.id from public.students s join public.guardians g on s.guardian_id = g.id where g.user_id = auth.uid()))
);

-- Notifications:
-- Users can strictly view and update their own notifications
create policy "Users own their notifications"
on public.notifications for all
using (user_id = auth.uid());
