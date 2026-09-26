-- ==============================================================================
-- MIGRATION: ADMISSIONS MODULE ENHANCEMENTS & WORKFLOW INTEGRITY
-- ==============================================================================

-- 1. ADD MISSING ADMISSIONS COLUMNS
alter table public.admission_applications
    add column if not exists first_name text,
    add column if not exists last_name text,
    add column if not exists middle_name text,
    add column if not exists guardian_relationship text default 'Guardian',
    add column if not exists entrance_score numeric check (entrance_score is null or (entrance_score >= 0 and entrance_score <= 100)),
    add column if not exists desired_class_id uuid references public.classes(id) on delete set null,
    add column if not exists academic_session_id uuid references public.academic_sessions(id) on delete set null,
    add column if not exists academic_term_id uuid references public.terms(id) on delete set null,
    add column if not exists rejection_reason text,
    add column if not exists enrolled_student_id uuid references public.students(id) on delete set null,
    add column if not exists enrolled_enrollment_id uuid references public.student_enrollments(id) on delete set null,
    add column if not exists enrolled_at timestamptz;

-- 2. UPDATE STATUS CHECK CONSTRAINT TO INCLUDE 'DRAFT'
alter table public.admission_applications drop constraint if exists admission_applications_status_check;
alter table public.admission_applications add constraint admission_applications_status_check
    check (status in ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'WAITLISTED', 'ENROLLED'));

-- 3. ENSURE 1:1 CONVERSION (ONE APPLICATION CANNOT ENROLL MULTIPLE STUDENTS)
alter table public.admission_applications drop constraint if exists admission_applications_enrolled_student_id_unique;
alter table public.admission_applications add constraint admission_applications_enrolled_student_id_unique
    unique (enrolled_student_id);

-- 4. PERFORMANCE & LOOKUP INDEXES
create index if not exists idx_admission_applications_school_status on public.admission_applications(school_id, status);
create index if not exists idx_admission_applications_school_session on public.admission_applications(school_id, academic_session_id);
create index if not exists idx_admission_applications_school_term on public.admission_applications(school_id, academic_term_id);
create index if not exists idx_admission_applications_date on public.admission_applications(application_date desc);
create index if not exists idx_admission_applications_enrolled_student on public.admission_applications(enrolled_student_id);

-- 5. WORKFLOW STATUS TRANSITION VALIDATION TRIGGER
create or replace function public.check_admission_application_status_transition()
returns trigger language plpgsql as $$
begin
    -- Enrolled is a terminal state
    if old.status = 'ENROLLED' and new.status != 'ENROLLED' then
        raise exception 'Cannot change status of an already enrolled application';
    end if;

    -- Only approved applications can transition to ENROLLED
    if new.status = 'ENROLLED' and old.status != 'APPROVED' then
        raise exception 'Only approved applications can be enrolled (current status: %)', old.status;
    end if;

    -- APPROVED can only come from SUBMITTED, UNDER_REVIEW, WAITLISTED (or idempotent update)
    if new.status = 'APPROVED' and old.status not in ('SUBMITTED', 'UNDER_REVIEW', 'WAITLISTED', 'APPROVED') then
        raise exception 'Invalid status transition to APPROVED from %', old.status;
    end if;

    -- REJECTED can only come from SUBMITTED, UNDER_REVIEW, APPROVED, WAITLISTED (or idempotent update)
    if new.status = 'REJECTED' and old.status not in ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'WAITLISTED', 'REJECTED') then
        raise exception 'Invalid status transition to REJECTED from %', old.status;
    end if;

    -- SUBMITTED can only come from DRAFT or UNDER_REVIEW (or idempotent update)
    if new.status = 'SUBMITTED' and old.status not in ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW') then
        raise exception 'Invalid status transition to SUBMITTED from %', old.status;
    end if;

    -- UNDER_REVIEW can come from DRAFT, SUBMITTED, WAITLISTED, REJECTED, APPROVED
    if new.status = 'UNDER_REVIEW' and old.status not in ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'WAITLISTED', 'REJECTED', 'APPROVED') then
        raise exception 'Invalid status transition to UNDER_REVIEW from %', old.status;
    end if;

    new.updated_at := now();
    return new;
end;
$$;

drop trigger if exists trg_admission_application_status_transition on public.admission_applications;
create trigger trg_admission_application_status_transition
    before update on public.admission_applications
    for each row
    execute function public.check_admission_application_status_transition();

-- 6. STRICT ROW LEVEL SECURITY POLICIES
drop policy if exists "Admissions viewable by admin" on public.admission_applications;
drop policy if exists "Admissions public insert" on public.admission_applications;
drop policy if exists "Admissions admin manage" on public.admission_applications;
drop policy if exists "Admissions admin select" on public.admission_applications;
drop policy if exists "Admissions insert policy" on public.admission_applications;
drop policy if exists "Admissions admin update" on public.admission_applications;
drop policy if exists "Admissions admin delete" on public.admission_applications;

create policy "Admissions admin select"
on public.admission_applications for select
using (
    school_id in (select school_id from public.get_my_school_ids())
    and public.is_school_admin(school_id)
);

create policy "Admissions insert policy"
on public.admission_applications for insert
with check (
    -- Allow public admissions portal submissions
    (auth.role() = 'anon')
    -- Or authenticated staff if they are school admin for this school
    or (
        school_id in (select school_id from public.get_my_school_ids())
        and public.is_school_admin(school_id)
    )
);

create policy "Admissions admin update"
on public.admission_applications for update
using (
    school_id in (select school_id from public.get_my_school_ids())
    and public.is_school_admin(school_id)
)
with check (
    school_id in (select school_id from public.get_my_school_ids())
    and public.is_school_admin(school_id)
);

create policy "Admissions admin delete"
on public.admission_applications for delete
using (
    school_id in (select school_id from public.get_my_school_ids())
    and public.is_school_admin(school_id)
);

-- 7. ATOMIC APPLICATION-TO-STUDENT CONVERSION RPC
create or replace function public.enroll_admission_application(
    p_application_id uuid,
    p_class_section_id uuid,
    p_academic_session_id uuid default null,
    p_academic_term_id uuid default null,
    p_admission_number text default null
)
returns json language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
    v_app public.admission_applications%rowtype;
    v_school_id uuid;
    v_session_id uuid;
    v_section public.class_sections%rowtype;
    v_guardian_id uuid;
    v_admission_no text;
    v_student_id uuid;
    v_enrollment_id uuid;
    v_counter int;
    v_school_code text;
    v_guardian_phone text;
    v_applicant_first text;
    v_applicant_last text;
begin
    -- 1. Lock and retrieve application row
    select * into v_app
    from public.admission_applications
    where id = p_application_id
    for update;

    if not found then
        raise exception 'Application % not found', p_application_id;
    end if;

    v_school_id := v_app.school_id;

    -- 2. Authorization check
    if not (auth.role() = 'service_role' or public.is_school_admin(v_school_id)) then
        raise exception 'Unauthorized: Only school administrators can enroll applicants';
    end if;

    -- 3. Check status & duplicate enrollment
    if v_app.status = 'ENROLLED' or v_app.enrolled_student_id is not null then
        raise exception 'Application % is already enrolled', v_app.application_number;
    end if;

    if v_app.status != 'APPROVED' then
        raise exception 'Only approved applications can be enrolled (current status: %)', v_app.status;
    end if;

    -- 4. Verify class section exists and belongs to the same school
    select * into v_section
    from public.class_sections
    where id = p_class_section_id and school_id = v_school_id;

    if not found then
        raise exception 'Class section % does not exist in school %', p_class_section_id, v_school_id;
    end if;

    -- 5. Determine academic session
    v_session_id := coalesce(p_academic_session_id, v_app.academic_session_id);
    if v_session_id is null then
        select current_session_id into v_session_id
        from public.school_settings
        where school_id = v_school_id;
    end if;
    if v_session_id is null then
        select id into v_session_id
        from public.academic_sessions
        where school_id = v_school_id and is_current = true
        limit 1;
    end if;
    if v_session_id is null then
        raise exception 'No active academic session found for school %', v_school_id;
    end if;

    -- 6. Guardian preservation / creation
    v_guardian_phone := trim(v_app.guardian_phone);
    select id into v_guardian_id
    from public.guardians
    where school_id = v_school_id and phone = v_guardian_phone
    limit 1;

    if v_guardian_id is null then
        insert into public.guardians (
            school_id,
            full_name,
            phone,
            email,
            relationship,
            address
        ) values (
            v_school_id,
            v_app.guardian_name,
            v_guardian_phone,
            v_app.guardian_email,
            coalesce(v_app.guardian_relationship, 'Guardian'),
            v_app.address
        ) returning id into v_guardian_id;
    end if;

    -- 7. Determine admission number
    if p_admission_number is not null and trim(p_admission_number) != '' then
        v_admission_no := trim(p_admission_number);
    else
        select code into v_school_code from public.schools where id = v_school_id;
        if v_school_code is null or trim(v_school_code) = '' then
            v_school_code := 'SCH';
        end if;

        select count(*) into v_counter
        from public.students
        where school_id = v_school_id;

        v_admission_no := v_school_code || '/' || to_char(current_date, 'YYYY') || '/' || (1000 + v_counter + 1)::text;
    end if;

    -- Check if admission number is already taken
    if exists (select 1 from public.students where school_id = v_school_id and admission_number = v_admission_no) then
        v_admission_no := v_admission_no || '-' || floor(random() * 899 + 100)::int::text;
    end if;

    -- 8. Extract applicant name
    v_applicant_first := coalesce(v_app.first_name, split_part(v_app.applicant_name, ' ', 1));
    v_applicant_last := coalesce(v_app.last_name, nullif(trim(substr(v_app.applicant_name, length(v_applicant_first) + 1)), ''));
    if v_applicant_last is null or v_applicant_last = '' then
        v_applicant_last := v_applicant_first;
    end if;

    -- 9. Insert student record
    insert into public.students (
        school_id,
        admission_number,
        first_name,
        last_name,
        middle_name,
        gender,
        date_of_birth,
        admission_date,
        address,
        status
    ) values (
        v_school_id,
        v_admission_no,
        v_applicant_first,
        v_applicant_last,
        v_app.middle_name,
        v_app.gender,
        v_app.date_of_birth,
        current_date,
        v_app.address,
        'ACTIVE'
    ) returning id into v_student_id;

    -- 10. Link guardian in student_guardians
    insert into public.student_guardians (
        student_id,
        guardian_id,
        is_primary,
        receives_notifications
    ) values (
        v_student_id,
        v_guardian_id,
        true,
        true
    );

    -- 11. Create student enrollment in student_enrollments
    insert into public.student_enrollments (
        school_id,
        student_id,
        class_section_id,
        academic_session_id,
        status,
        start_date
    ) values (
        v_school_id,
        v_student_id,
        p_class_section_id,
        v_session_id,
        'ACTIVE',
        current_date
    ) returning id into v_enrollment_id;

    -- 12. Mark application as ENROLLED and record links
    update public.admission_applications
    set
        status = 'ENROLLED',
        enrolled_student_id = v_student_id,
        enrolled_enrollment_id = v_enrollment_id,
        enrolled_at = now(),
        reviewed_at = coalesce(reviewed_at, now()),
        reviewed_by = coalesce(reviewed_by, public.auth_uid()),
        updated_at = now()
    where id = p_application_id;

    return json_build_object(
        'student_id', v_student_id,
        'enrollment_id', v_enrollment_id,
        'guardian_id', v_guardian_id,
        'admission_number', v_admission_no,
        'session_id', v_session_id,
        'class_section_id', p_class_section_id
    );
end;
$$;

grant execute on function public.enroll_admission_application to authenticated;
grant execute on function public.enroll_admission_application to service_role;
