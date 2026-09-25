-- ==============================================================================
-- RESULTS MODULE WORKFLOW, POLICIES, AND AUTHORITATIVE CALCULATION
-- Migration: 20260925090000_results_workflow_policies.sql
-- ==============================================================================

-- 1. Ensure status check constraints include 'REOPENED'
alter table public.subject_results drop constraint if exists subject_results_status_check;
alter table public.subject_results add constraint subject_results_status_check
    check (status in ('DRAFT', 'CALCULATED', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED', 'LOCKED', 'INCOMPLETE', 'REOPENED'));

alter table public.term_results drop constraint if exists term_results_status_check;
alter table public.term_results add constraint term_results_status_check
    check (status in ('DRAFT', 'CALCULATED', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED', 'LOCKED', 'INCOMPLETE', 'REOPENED'));

-- 2. Ensure result_comments unique constraint on (term_result_id, author_role)
do $$
begin
    if not exists (
        select 1 from pg_constraint
        where conname = 'result_comments_term_role_unique'
    ) then
        alter table public.result_comments
            add constraint result_comments_term_role_unique unique (term_result_id, author_role);
    end if;
end;
$$;

-- 3. RLS Policies on term_results
drop policy if exists "Term results selective view" on public.term_results;
drop policy if exists "Term results staff manage" on public.term_results;

create policy "Term results selective view"
on public.term_results for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.has_school_role(school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER'])
        or exists (
            select 1 from public.student_enrollments se
            where se.id = term_results.student_enrollment_id
              and (
                  public.is_form_master_of_section(se.class_section_id)
                  or public.is_teacher_of_class_section(se.class_section_id)
              )
        )
        or (
            status in ('PUBLISHED', 'LOCKED') and exists (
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
    (public.is_school_admin(school_id) or public.has_school_role(school_id, array['SUPER_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER']))
    and (
        status != 'LOCKED'
        or public.is_school_admin(school_id)
        or public.has_school_role(school_id, array['SUPER_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER'])
    )
)
with check (
    public.is_school_admin(school_id) or public.has_school_role(school_id, array['SUPER_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER'])
);

-- 4. RLS Policies on subject_results
drop policy if exists "Subject results selective view" on public.subject_results;
drop policy if exists "Subject results staff manage" on public.subject_results;

create policy "Subject results selective view"
on public.subject_results for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.has_school_role(school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER'])
        or exists (
            select 1 from public.student_enrollments se
            where se.id = subject_results.student_enrollment_id
              and (
                  public.is_form_master_of_section(se.class_section_id)
                  or public.is_teacher_of_class_section(se.class_section_id)
              )
        )
        or (
            status in ('PUBLISHED', 'LOCKED') and exists (
                select 1 from public.student_enrollments se
                where se.id = subject_results.student_enrollment_id
                  and (public.is_parent_of_student(se.student_id) or public.is_student_user(se.student_id))
            )
        )
    )
);

create policy "Subject results staff manage"
on public.subject_results for all
using (
    public.is_school_admin(school_id) or public.has_school_role(school_id, array['SUPER_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER'])
)
with check (
    public.is_school_admin(school_id) or public.has_school_role(school_id, array['SUPER_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER'])
);

-- 5. RLS Policies on result_comments
drop policy if exists "Result comments selective view" on public.result_comments;
drop policy if exists "Result comments staff insert and update" on public.result_comments;
drop policy if exists "Result comments staff delete" on public.result_comments;

create policy "Result comments selective view"
on public.result_comments for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.has_school_role(school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER', 'TEACHER', 'FORM_MASTER'])
        or exists (
            select 1 from public.term_results tr
            join public.student_enrollments se on se.id = tr.student_enrollment_id
            where tr.id = result_comments.term_result_id
              and tr.status in ('PUBLISHED', 'LOCKED')
              and (public.is_parent_of_student(se.student_id) or public.is_student_user(se.student_id))
        )
    )
);

create policy "Result comments staff insert and update"
on public.result_comments for all
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
        or public.has_school_role(school_id, array['SUPER_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER', 'TEACHER', 'FORM_MASTER'])
    )
)
with check (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
        or public.has_school_role(school_id, array['SUPER_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER', 'TEACHER', 'FORM_MASTER'])
    )
);

-- 6. Authoritative Database Calculation Function (RPC)
create or replace function public.calculate_class_results(p_class_section_id uuid, p_term_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_school_id uuid;
    v_session_id uuid;
    v_ranking_method text := 'COMPETITION';
    v_pass_mark numeric(5,2) := 50.0;
    v_include_incomplete boolean := false;
    v_grading_scale_id uuid;
    v_student record;
    v_subject record;
    v_component_count int;
    v_score_count int;
    v_total_subject_score numeric(5,2);
    v_has_null boolean;
    v_grade text;
    v_remark text;
    v_is_incomplete boolean;
    v_student_has_incomplete boolean;
    v_term_result_id uuid;
    v_existing_status text;
    v_calc_version int;
    v_subjects_taken int;
    v_subjects_passed int;
    v_subjects_failed int;
    v_total_term_score numeric(7,2);
    v_counted_subjects int;
    v_average_score numeric(5,2);
    v_attendance_pct numeric(5,2);
    v_daily_attended int;
    v_daily_total int;
    v_updated_count int := 0;
begin
    -- 1. Get school_id and session_id
    select cs.school_id into v_school_id
    from public.class_sections cs
    where cs.id = p_class_section_id;

    if v_school_id is null then
        raise exception 'Class section not found';
    end if;

    -- Verify authorization: only School Admin, Principal, or Exam Officer
    if not (public.is_school_admin(v_school_id) or public.has_school_role(v_school_id, array['SUPER_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER'])) then
        raise exception 'Unauthorized: Only Administrators, Principals, or Exam Officers can calculate results.';
    end if;

    select t.academic_session_id into v_session_id
    from public.terms t
    where t.id = p_term_id;

    if v_session_id is null then
        raise exception 'Term not found';
    end if;

    -- 2. Read school settings
    select
        coalesce(ss.ranking_config ->> 'method', 'COMPETITION'),
        coalesce((ss.grading_config ->> 'pass_mark')::numeric, 50.0),
        coalesce((ss.ranking_config ->> 'include_incomplete')::boolean, false)
    into v_ranking_method, v_pass_mark, v_include_incomplete
    from public.school_settings ss
    where ss.school_id = v_school_id;

    -- Read default grading scale
    select id into v_grading_scale_id
    from public.grading_scales
    where school_id = v_school_id and is_default = true
    limit 1;

    if v_grading_scale_id is null then
        select id into v_grading_scale_id
        from public.grading_scales
        where school_id = v_school_id
        limit 1;
    end if;

    -- 3. Loop over all active student enrollments in this class section
    for v_student in
        select se.id as enrollment_id, se.student_id
        from public.student_enrollments se
        where se.class_section_id = p_class_section_id
          and se.academic_session_id = v_session_id
          and se.status = 'ACTIVE'
    loop
        -- Check if student already has a LOCKED term result that is NOT reopened
        select tr.status, tr.calculation_version
        into v_existing_status, v_calc_version
        from public.term_results tr
        where tr.student_enrollment_id = v_student.enrollment_id
          and tr.term_id = p_term_id;

        if v_existing_status = 'LOCKED' then
            -- Skip locked results
            continue;
        end if;

        v_calc_version := coalesce(v_calc_version, 0) + 1;
        v_student_has_incomplete := false;

        -- Loop over all subjects taught in this class section
        for v_subject in
            select
                cs.subject_id,
                coalesce(cs.counts_for_overall, true) as counts_for_overall,
                coalesce(cs.counts_for_position, true) as counts_for_position,
                coalesce(cs.grading_scale_id, v_grading_scale_id) as grading_scale_id,
                ta.id as teacher_assignment_id
            from public.class_subjects cs
            left join public.teacher_assignments ta
              on ta.class_subject_id = cs.id
             and ta.academic_session_id = v_session_id
            where cs.class_section_id = p_class_section_id
        loop
            -- Find assessment components for the school's scheme
            select count(*) into v_component_count
            from public.assessment_components ac
            join public.assessment_schemes asch on asch.id = ac.assessment_scheme_id
            where asch.school_id = v_school_id and asch.status = 'ACTIVE';

            -- Calculate sum and count of non-null scores for this student + teacher assignment
            select
                count(s.score),
                coalesce(sum(s.score), 0),
                bool_or(s.score is null)
            into v_score_count, v_total_subject_score, v_has_null
            from public.scores s
            where s.student_enrollment_id = v_student.enrollment_id
              and s.teacher_assignment_id = v_subject.teacher_assignment_id;

            -- Incomplete if score count does not match component count, or any score is null, or component count == 0
            if v_component_count = 0 or v_score_count < v_component_count or coalesce(v_has_null, false) then
                v_is_incomplete := true;
                v_student_has_incomplete := true;
                v_grade := null;
                v_remark := 'Incomplete';
            else
                v_is_incomplete := false;
                -- Lookup grade from grading scale
                select gsi.grade, gsi.remark
                into v_grade, v_remark
                from public.grading_scale_items gsi
                where gsi.grading_scale_id = v_subject.grading_scale_id
                  and v_total_subject_score >= gsi.min_score
                  and v_total_subject_score <= gsi.max_score
                limit 1;

                if v_grade is null then
                    v_grade := '-';
                    v_remark := 'Not graded';
                end if;
            end if;

            -- Upsert into subject_results
            insert into public.subject_results (
                school_id,
                student_enrollment_id,
                term_id,
                subject_id,
                total_score,
                grade,
                remark,
                subject_position,
                status,
                calculation_version,
                updated_at
            ) values (
                v_school_id,
                v_student.enrollment_id,
                p_term_id,
                v_subject.subject_id,
                case when v_is_incomplete and v_score_count = 0 then null else v_total_subject_score end,
                v_grade,
                v_remark,
                null,
                case when v_is_incomplete then 'INCOMPLETE' else 'CALCULATED' end,
                v_calc_version,
                now()
            )
            on conflict (student_enrollment_id, term_id, subject_id)
            do update set
                total_score = excluded.total_score,
                grade = excluded.grade,
                remark = excluded.remark,
                status = excluded.status,
                calculation_version = subject_results.calculation_version + 1,
                updated_at = now();

        end loop;

        -- Calculate attendance for student in term (DAILY sessions only)
        select
            count(*) filter (where ar.status in ('PRESENT', 'LATE', 'EXCUSED')),
            count(*)
        into v_daily_attended, v_daily_total
        from public.attendance_records ar
        join public.attendance_sessions asess on asess.id = ar.attendance_session_id
        where ar.student_enrollment_id = v_student.enrollment_id
          and asess.term_id = p_term_id
          and asess.session_type = 'DAILY';

        if v_daily_total > 0 then
            v_attendance_pct := round((v_daily_attended::numeric / v_daily_total::numeric) * 100.0, 1);
        else
            v_attendance_pct := 100.0;
        end if;

        -- Calculate overall term totals
        select
            count(*),
            count(*) filter (where sr.status != 'INCOMPLETE' and sr.total_score >= v_pass_mark),
            count(*) filter (where sr.status != 'INCOMPLETE' and sr.total_score < v_pass_mark),
            coalesce(sum(sr.total_score) filter (where coalesce(cs.counts_for_overall, true)), 0),
            count(*) filter (where coalesce(cs.counts_for_overall, true) and sr.total_score is not null)
        into v_subjects_taken, v_subjects_passed, v_subjects_failed, v_total_term_score, v_counted_subjects
        from public.subject_results sr
        left join public.class_subjects cs
          on cs.class_section_id = p_class_section_id
         and cs.subject_id = sr.subject_id
        where sr.student_enrollment_id = v_student.enrollment_id
          and sr.term_id = p_term_id;

        if v_counted_subjects > 0 then
            v_average_score := round(v_total_term_score / v_counted_subjects, 2);
        else
            v_average_score := 0;
        end if;

        -- Upsert into term_results
        insert into public.term_results (
            school_id,
            student_enrollment_id,
            term_id,
            total_score,
            average_score,
            overall_position,
            subjects_taken,
            subjects_passed,
            subjects_failed,
            attendance_percentage,
            status,
            calculation_version,
            calculated_at,
            updated_at
        ) values (
            v_school_id,
            v_student.enrollment_id,
            p_term_id,
            v_total_term_score,
            v_average_score,
            null,
            v_subjects_taken,
            v_subjects_passed,
            v_subjects_failed,
            v_attendance_pct,
            case when v_student_has_incomplete then 'INCOMPLETE' else 'CALCULATED' end,
            v_calc_version,
            now(),
            now()
        )
        on conflict (student_enrollment_id, term_id)
        do update set
            total_score = excluded.total_score,
            average_score = excluded.average_score,
            subjects_taken = excluded.subjects_taken,
            subjects_passed = excluded.subjects_passed,
            subjects_failed = excluded.subjects_failed,
            attendance_percentage = excluded.attendance_percentage,
            status = excluded.status,
            calculation_version = term_results.calculation_version + 1,
            calculated_at = now(),
            updated_at = now()
        returning id into v_term_result_id;

        -- Default comments
        insert into public.result_comments (school_id, term_result_id, author_id, author_role, comment)
        values
            (v_school_id, v_term_result_id, auth.uid(), 'FORM_MASTER',
             case when v_student_has_incomplete then 'Result is incomplete. Outstanding scores must be submitted.'
                  when v_average_score >= 70 then 'Excellent performance this term. Keep it up.'
                  when v_average_score >= 50 then 'Good performance this term. Keep it up.'
                  else 'Fair performance this term. More effort required.' end),
            (v_school_id, v_term_result_id, auth.uid(), 'PRINCIPAL',
             case when v_student_has_incomplete then 'Awaiting complete records.'
                  when v_average_score >= 50 then 'A commendable result. Promoted to the next term.'
                  else 'More effort is required next term.' end)
        on conflict (term_result_id, author_role)
        do update set
            comment = excluded.comment,
            updated_at = now();

        v_updated_count := v_updated_count + 1;
    end loop;

    -- 4. Calculate Subject Positions across the class section
    if v_ranking_method = 'DENSE' then
        with ranked as (
            select
                sr.id,
                dense_rank() over (partition by sr.subject_id order by sr.total_score desc) as pos
            from public.subject_results sr
            join public.student_enrollments se on se.id = sr.student_enrollment_id
            where se.class_section_id = p_class_section_id
              and sr.term_id = p_term_id
              and sr.status != 'INCOMPLETE'
              and sr.total_score is not null
        )
        update public.subject_results sr
        set subject_position = r.pos
        from ranked r
        where sr.id = r.id;
    else
        with ranked as (
            select
                sr.id,
                rank() over (partition by sr.subject_id order by sr.total_score desc) as pos
            from public.subject_results sr
            join public.student_enrollments se on se.id = sr.student_enrollment_id
            where se.class_section_id = p_class_section_id
              and sr.term_id = p_term_id
              and sr.status != 'INCOMPLETE'
              and sr.total_score is not null
        )
        update public.subject_results sr
        set subject_position = r.pos
        from ranked r
        where sr.id = r.id;
    end if;

    -- Clear subject position for incomplete results
    update public.subject_results sr
    set subject_position = null
    from public.student_enrollments se
    where se.id = sr.student_enrollment_id
      and se.class_section_id = p_class_section_id
      and sr.term_id = p_term_id
      and (sr.status = 'INCOMPLETE' or sr.total_score is null);

    -- 5. Calculate Overall Positions across the class section
    if v_ranking_method = 'DENSE' then
        with ranked as (
            select
                tr.id,
                dense_rank() over (order by tr.total_score desc) as pos
            from public.term_results tr
            join public.student_enrollments se on se.id = tr.student_enrollment_id
            where se.class_section_id = p_class_section_id
              and tr.term_id = p_term_id
              and (v_include_incomplete or tr.status != 'INCOMPLETE')
              and tr.total_score is not null
        )
        update public.term_results tr
        set overall_position = r.pos
        from ranked r
        where tr.id = r.id;
    else
        with ranked as (
            select
                tr.id,
                rank() over (order by tr.total_score desc) as pos
            from public.term_results tr
            join public.student_enrollments se on se.id = tr.student_enrollment_id
            where se.class_section_id = p_class_section_id
              and tr.term_id = p_term_id
              and (v_include_incomplete or tr.status != 'INCOMPLETE')
              and tr.total_score is not null
        )
        update public.term_results tr
        set overall_position = r.pos
        from ranked r
        where tr.id = r.id;
    end if;

    -- Clear overall position for incomplete if incomplete not included in ranking
    if not v_include_incomplete then
        update public.term_results tr
        set overall_position = null
        from public.student_enrollments se
        where se.id = tr.student_enrollment_id
          and se.class_section_id = p_class_section_id
          and tr.term_id = p_term_id
          and tr.status = 'INCOMPLETE';
    end if;

    return jsonb_build_object(
        'success', true,
        'class_section_id', p_class_section_id,
        'term_id', p_term_id,
        'calculated_students', v_updated_count,
        'ranking_method', v_ranking_method
    );
end;
$$;

-- 7. Workflow Transition RPC: set_class_result_status
create or replace function public.set_class_result_status(
    p_class_section_id uuid,
    p_term_id uuid,
    p_status text,
    p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_school_id uuid;
    v_target_status text;
    v_count int := 0;
begin
    -- Normalize status to uppercase
    v_target_status := upper(trim(p_status));

    if v_target_status not in ('UNDER_REVIEW', 'APPROVED', 'PUBLISHED', 'LOCKED', 'REOPENED') then
        raise exception 'Invalid result status: %', p_status;
    end if;

    -- Get school_id
    select cs.school_id into v_school_id
    from public.class_sections cs
    where cs.id = p_class_section_id;

    if v_school_id is null then
        raise exception 'Class section not found';
    end if;

    -- Check permission: School Admin, Principal, Exam Officer
    if not (public.is_school_admin(v_school_id) or public.has_school_role(v_school_id, array['SUPER_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER'])) then
        raise exception 'Unauthorized: Only Administrators, Principals, or Exam Officers can transition result status.';
    end if;

    -- If target is REOPENED, reason is required
    if v_target_status = 'REOPENED' and (p_reason is null or length(trim(p_reason)) = 0) then
        raise exception 'A valid reason is required to reopen locked results.';
    end if;

    -- Update term_results
    update public.term_results tr
    set
        status = case
            -- Prevent publishing incomplete results
            when v_target_status in ('PUBLISHED', 'APPROVED') and tr.status = 'INCOMPLETE' then tr.status
            else v_target_status
        end,
        approved_at = case when v_target_status = 'APPROVED' then now() else tr.approved_at end,
        published_at = case when v_target_status = 'PUBLISHED' then now() else tr.published_at end,
        updated_at = now()
    from public.student_enrollments se
    where se.id = tr.student_enrollment_id
      and se.class_section_id = p_class_section_id
      and tr.term_id = p_term_id;

    get diagnostics v_count = row_count;

    -- Also update child subject_results
    update public.subject_results sr
    set
        status = case
            when v_target_status in ('PUBLISHED', 'APPROVED') and sr.status = 'INCOMPLETE' then sr.status
            else v_target_status
        end,
        updated_at = now()
    from public.student_enrollments se
    where se.id = sr.student_enrollment_id
      and se.class_section_id = p_class_section_id
      and sr.term_id = p_term_id;

    return jsonb_build_object(
        'success', true,
        'status', v_target_status,
        'affected_rows', v_count
    );
end;
$$;
