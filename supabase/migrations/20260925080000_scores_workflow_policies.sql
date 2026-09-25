-- Migration: 20260925080000_scores_workflow_policies.sql
-- Refine scores RLS policies to support:
-- 1. Teacher editing rejected scores (status in 'DRAFT', 'SUBMITTED', 'REJECTED' in USING clause)
-- 2. Form master class-level visibility for scores
-- 3. Exam officer / Admin verification, rejection, and locking workflows

drop policy if exists "Scores selective view" on public.scores;
drop policy if exists "Scores update by assigned teacher or exam officer" on public.scores;

create policy "Scores selective view"
on public.scores for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.has_school_role(school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER'])
        or public.is_teacher_of_assignment(teacher_assignment_id)
        or exists (
            select 1 from public.student_enrollments se
            where se.id = scores.student_enrollment_id
              and public.is_form_master_of_section(se.class_section_id)
        )
        or (
            status in ('VERIFIED', 'LOCKED') and exists (
                select 1 from public.student_enrollments se
                where se.id = scores.student_enrollment_id
                  and (public.is_parent_of_student(se.student_id) or public.is_student_user(se.student_id))
            )
        )
    )
);

create policy "Scores update by assigned teacher or exam officer"
on public.scores for update
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
        or public.has_school_role(school_id, array['EXAM_OFFICER'])
        or (
            public.is_teacher_of_assignment(teacher_assignment_id)
            and status in ('DRAFT', 'SUBMITTED', 'REJECTED')
        )
    )
)
with check (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
        or public.has_school_role(school_id, array['EXAM_OFFICER'])
        or (
            public.is_teacher_of_assignment(teacher_assignment_id)
            and status in ('DRAFT', 'SUBMITTED')
        )
    )
);
