-- ==============================================================================
-- MIGRATION 5: ROW LEVEL SECURITY (RLS) POLICIES & SECURITY DEFINER HELPERS
-- ==============================================================================

-- 1. SPECIFIC SCOPE HELPER FUNCTIONS
create or replace function public.is_teacher_of_assignment(p_assignment_id uuid)
returns boolean language sql stable security definer as $$
    select exists (
        select 1
        from public.teacher_assignments ta
        join public.teachers t on ta.teacher_id = t.id
        where ta.id = p_assignment_id
          and t.user_id = auth.uid()
    );
$$;

create or replace function public.is_form_master_of_section(p_section_id uuid)
returns boolean language sql stable security definer as $$
    select exists (
        select 1
        from public.class_sections cs
        where cs.id = p_section_id
          and cs.form_master_id = auth.uid()
    );
$$;

create or replace function public.is_parent_of_student(p_student_id uuid)
returns boolean language sql stable security definer as $$
    select exists (
        select 1
        from public.student_guardians sg
        join public.guardians g on sg.guardian_id = g.id
        where sg.student_id = p_student_id
          and g.user_id = auth.uid()
    );
$$;

create or replace function public.is_student_user(p_student_id uuid)
returns boolean language sql stable security definer as $$
    select exists (
        select 1
        from public.students s
        where s.id = p_student_id
          and s.user_id = auth.uid()
    );
$$;

-- 2. ENABLE RLS ACROSS ALL TABLES
alter table public.schools enable row level security;
alter table public.school_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.school_memberships enable row level security;
alter table public.academic_sessions enable row level security;
alter table public.terms enable row level security;
alter table public.classes enable row level security;
alter table public.class_sections enable row level security;
alter table public.rooms enable row level security;
alter table public.guardians enable row level security;
alter table public.students enable row level security;
alter table public.student_enrollments enable row level security;
alter table public.student_guardians enable row level security;
alter table public.staff_departments enable row level security;
alter table public.teachers enable row level security;
alter table public.subjects enable row level security;
alter table public.class_subjects enable row level security;
alter table public.teacher_assignments enable row level security;
alter table public.assessment_schemes enable row level security;
alter table public.assessment_components enable row level security;
alter table public.grading_scales enable row level security;
alter table public.grading_scale_items enable row level security;
alter table public.scores enable row level security;
alter table public.subject_results enable row level security;
alter table public.term_results enable row level security;
alter table public.result_comments enable row level security;
alter table public.report_cards enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;
alter table public.admission_applications enable row level security;
alter table public.promotions enable row level security;
alter table public.timetable_entries enable row level security;
alter table public.examinations enable row level security;
alter table public.exam_venues enable row level security;
alter table public.exam_candidates enable row level security;
alter table public.exam_invigilators enable row level security;
alter table public.exam_attendance enable row level security;
alter table public.fee_structures enable row level security;
alter table public.student_invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.payments enable row level security;
alter table public.receipts enable row level security;
alter table public.library_categories enable row level security;
alter table public.library_books enable row level security;
alter table public.library_members enable row level security;
alter table public.library_loans enable row level security;
alter table public.inventory_categories enable row level security;
alter table public.inventory_assets enable row level security;
alter table public.inventory_assignments enable row level security;
alter table public.inventory_maintenance enable row level security;
alter table public.transport_vehicles enable row level security;
alter table public.transport_drivers enable row level security;
alter table public.transport_routes enable row level security;
alter table public.transport_stops enable row level security;
alter table public.transport_assignments enable row level security;
alter table public.hostels enable row level security;
alter table public.hostel_blocks enable row level security;
alter table public.hostel_rooms enable row level security;
alter table public.hostel_beds enable row level security;
alter table public.hostel_assignments enable row level security;
alter table public.discipline_records enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- ==============================================================================
-- 3. CORE POLICIES
-- ==============================================================================

-- SCHOOLS
create policy "Schools viewable by members"
on public.schools for select
using (id in (select school_id from public.get_my_school_ids()));

create policy "Schools admin manage"
on public.schools for all
using (public.is_school_admin(id));

-- SCHOOL SETTINGS
create policy "Settings viewable by school members"
on public.school_settings for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Settings manageable by school admin"
on public.school_settings for all
using (public.is_school_admin(school_id));

-- PROFILES
create policy "Profiles viewable by same-school members or self"
on public.profiles for select
using (
    id = auth.uid()
    or exists (
        select 1 from public.school_memberships sm1
        where sm1.user_id = auth.uid()
          and sm1.school_id in (
              select sm2.school_id from public.school_memberships sm2 where sm2.user_id = profiles.id
          )
    )
);

create policy "Profiles self update"
on public.profiles for update
using (id = auth.uid());

-- SCHOOL MEMBERSHIPS
create policy "Memberships viewable by school members"
on public.school_memberships for select
using (school_id in (select school_id from public.get_my_school_ids()) or user_id = auth.uid());

create policy "Memberships manageable by school admin"
on public.school_memberships for all
using (public.is_school_admin(school_id));

-- ACADEMIC SESSIONS & TERMS
create policy "Sessions viewable by school members"
on public.academic_sessions for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Sessions admin manage"
on public.academic_sessions for all
using (public.is_school_admin(school_id));

create policy "Terms viewable by school members"
on public.terms for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Terms admin manage"
on public.terms for all
using (public.is_school_admin(school_id));

-- CLASSES & SECTIONS
create policy "Classes viewable by school members"
on public.classes for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Classes admin manage"
on public.classes for all
using (public.is_school_admin(school_id));

create policy "Sections viewable by school members"
on public.class_sections for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Sections admin manage"
on public.class_sections for all
using (public.is_school_admin(school_id));

-- STUDENTS & ENROLLMENTS
create policy "Students selective view"
on public.students for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.has_school_role(school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER', 'TEACHER', 'FORM_MASTER', 'ACCOUNTANT'])
        or public.is_parent_of_student(id)
        or public.is_student_user(id)
    )
);

create policy "Students admin manage"
on public.students for all
using (public.is_school_admin(school_id));

create policy "Enrollments selective view"
on public.student_enrollments for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.has_school_role(school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER', 'TEACHER', 'FORM_MASTER', 'ACCOUNTANT'])
        or public.is_parent_of_student(student_id)
        or public.is_student_user(student_id)
    )
);

create policy "Enrollments admin manage"
on public.student_enrollments for all
using (public.is_school_admin(school_id));

-- TEACHERS & ASSIGNMENTS
create policy "Teachers viewable by school members"
on public.teachers for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Teachers admin manage"
on public.teachers for all
using (public.is_school_admin(school_id));

create policy "Assignments viewable by school members"
on public.teacher_assignments for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Assignments admin manage"
on public.teacher_assignments for all
using (public.is_school_admin(school_id));

-- SUBJECTS
create policy "Subjects viewable by school members"
on public.subjects for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Subjects admin manage"
on public.subjects for all
using (public.is_school_admin(school_id));

create policy "Class subjects viewable by school members"
on public.class_subjects for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Class subjects admin manage"
on public.class_subjects for all
using (public.is_school_admin(school_id));

-- SCORES & ASSESSMENTS
create policy "Scores selective view"
on public.scores for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.has_school_role(school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER'])
        or public.is_teacher_of_assignment(teacher_assignment_id)
        or (
            status in ('VERIFIED', 'LOCKED') and (
                exists (
                    select 1 from public.student_enrollments se
                    where se.id = scores.student_enrollment_id
                      and (public.is_parent_of_student(se.student_id) or public.is_student_user(se.student_id))
                )
            )
        )
    )
);

create policy "Scores teacher insert or update"
on public.scores for all
using (
    public.is_school_admin(school_id)
    or (
        public.is_teacher_of_assignment(teacher_assignment_id)
        and status in ('DRAFT', 'SUBMITTED')
    )
);

-- RESULTS & REPORT CARDS
create policy "Term results selective view"
on public.term_results for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.has_school_role(school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER'])
        or exists (
            select 1 from public.student_enrollments se
            where se.id = term_results.student_enrollment_id
              and public.is_form_master_of_section(se.class_section_id)
        )
        or (
            status = 'PUBLISHED' and exists (
                select 1 from public.student_enrollments se
                where se.id = term_results.student_enrollment_id
                  and (public.is_parent_of_student(se.student_id) or public.is_student_user(se.student_id))
            )
        )
    )
);

create policy "Term results staff manage"
on public.term_results for all
using (
    public.is_school_admin(school_id)
    or public.has_school_role(school_id, array['EXAM_OFFICER'])
);

create policy "Report cards selective view"
on public.report_cards for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.has_school_role(school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER'])
        or (
            status = 'PUBLISHED' and exists (
                select 1 from public.student_enrollments se
                where se.id = report_cards.student_enrollment_id
                  and (public.is_parent_of_student(se.student_id) or public.is_student_user(se.student_id))
            )
        )
    )
);

-- ATTENDANCE
create policy "Attendance sessions view"
on public.attendance_sessions for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Attendance sessions recording"
on public.attendance_sessions for all
using (
    public.is_school_admin(school_id)
    or public.has_school_role(school_id, array['TEACHER', 'FORM_MASTER'])
);

create policy "Attendance records view"
on public.attendance_records for select
using (
    exists (
        select 1 from public.attendance_sessions s
        where s.id = attendance_records.attendance_session_id
          and s.school_id in (select school_id from public.get_my_school_ids())
    ) and (
        exists (
            select 1 from public.attendance_sessions s
            where s.id = attendance_records.attendance_session_id
              and (public.is_school_admin(s.school_id) or public.has_school_role(s.school_id, array['TEACHER', 'FORM_MASTER']))
        )
        or exists (
            select 1 from public.student_enrollments se
            where se.id = attendance_records.student_enrollment_id
              and (public.is_parent_of_student(se.student_id) or public.is_student_user(se.student_id))
        )
    )
);

create policy "Attendance records manage"
on public.attendance_records for all
using (
    exists (
        select 1 from public.attendance_sessions s
        where s.id = attendance_records.attendance_session_id
          and (public.is_school_admin(s.school_id) or public.has_school_role(s.school_id, array['TEACHER', 'FORM_MASTER']))
    )
);

-- FINANCE & INVOICES
create policy "Invoices selective view"
on public.student_invoices for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.has_school_role(school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'ACCOUNTANT'])
        or public.is_parent_of_student(student_id)
        or public.is_student_user(student_id)
    )
);

create policy "Invoices finance staff manage"
on public.student_invoices for all
using (
    public.is_school_admin(school_id)
    or public.has_school_role(school_id, array['ACCOUNTANT'])
);

-- NOTIFICATIONS & AUDIT LOGS
create policy "Notifications personal access"
on public.notifications for all
using (recipient_user_id = auth.uid());

create policy "Audit logs admin view"
on public.audit_logs for select
using (
    public.is_school_admin(school_id)
);

create policy "Audit logs write"
on public.audit_logs for insert
with check (
    school_id in (select school_id from public.get_my_school_ids())
);
