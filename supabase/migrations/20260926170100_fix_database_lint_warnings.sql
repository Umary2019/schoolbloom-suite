-- Replace two database functions to eliminate unused variables/parameters
-- while preserving their existing public signatures and behavior.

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
    select * into v_app
    from public.admission_applications
    where id = p_application_id
    for update;

    if not found then
        raise exception 'Application % not found', p_application_id;
    end if;

    v_school_id := v_app.school_id;

    if not (auth.role() = 'service_role' or public.is_school_admin(v_school_id)) then
        raise exception 'Unauthorized: Only school administrators can enroll applicants';
    end if;

    if v_app.status = 'ENROLLED' or v_app.enrolled_student_id is not null then
        raise exception 'Application % is already enrolled', v_app.application_number;
    end if;

    if v_app.status != 'APPROVED' then
        raise exception 'Only approved applications can be enrolled (current status: %)', v_app.status;
    end if;

    if not exists (
        select 1
        from public.class_sections
        where id = p_class_section_id and school_id = v_school_id
    ) then
        raise exception 'Class section % does not exist in school %', p_class_section_id, v_school_id;
    end if;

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

    if p_academic_term_id is not null and not exists (
        select 1
        from public.terms
        where id = p_academic_term_id
          and school_id = v_school_id
          and academic_session_id = v_session_id
    ) then
        raise exception 'Academic term does not belong to the selected school and session';
    end if;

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

    if exists (
        select 1
        from public.students
        where school_id = v_school_id and admission_number = v_admission_no
    ) then
        v_admission_no := v_admission_no || '-' || floor(random() * 899 + 100)::int::text;
    end if;

    v_applicant_first := coalesce(v_app.first_name, split_part(v_app.applicant_name, ' ', 1));
    v_applicant_last := coalesce(
        v_app.last_name,
        nullif(trim(substr(v_app.applicant_name, length(v_applicant_first) + 1)), '')
    );
    if v_applicant_last is null or v_applicant_last = '' then
        v_applicant_last := v_applicant_first;
    end if;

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

create or replace function public.validate_timetable_conflicts(
    p_school_id uuid,
    p_session_id uuid,
    p_term_id uuid,
    p_section_id uuid,
    p_teacher_id uuid,
    p_subject_id uuid,
    p_day text,
    p_period int,
    p_start time,
    p_end time,
    p_room_id uuid default null,
    p_room_name text default null,
    p_exclude_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
    v_conflicts jsonb := '[]'::jsonb;
    v_rec record;
begin
    if p_subject_id is not null and not exists (
        select 1
        from public.subjects
        where id = p_subject_id
          and school_id = p_school_id
    ) then
        v_conflicts := v_conflicts || jsonb_build_object(
            'type', 'subject',
            'message', 'The selected subject does not belong to this school.',
            'conflicting_id', p_subject_id
        );
    end if;

    for v_rec in
        select te.id, s.name as subject_name, cs.name as section_name
        from public.timetable_entries te
        left join public.subjects s on s.id = te.subject_id
        left join public.class_sections cs on cs.id = te.class_section_id
        where te.class_section_id = p_section_id
          and te.academic_session_id = p_session_id
          and (te.term_id = p_term_id or te.academic_term_id = p_term_id)
          and te.day_of_week = p_day
          and te.status = 'ACTIVE'
          and (p_exclude_id is null or te.id <> p_exclude_id)
          and (
              te.period_number = p_period
              or (te.start_time < p_end and te.end_time > p_start)
          )
    loop
        v_conflicts := v_conflicts || jsonb_build_object(
            'type', 'class',
            'message', format('Class section already has %s scheduled during period %s.', coalesce(v_rec.subject_name, 'a subject'), p_period),
            'conflicting_id', v_rec.id
        );
    end loop;

    for v_rec in
        select te.id, cs.name as section_name, s.name as subject_name
        from public.timetable_entries te
        left join public.class_sections cs on cs.id = te.class_section_id
        left join public.subjects s on s.id = te.subject_id
        where te.teacher_id = p_teacher_id
          and te.academic_session_id = p_session_id
          and (te.term_id = p_term_id or te.academic_term_id = p_term_id)
          and te.day_of_week = p_day
          and te.status = 'ACTIVE'
          and (p_exclude_id is null or te.id <> p_exclude_id)
          and (
              te.period_number = p_period
              or (te.start_time < p_end and te.end_time > p_start)
          )
    loop
        v_conflicts := v_conflicts || jsonb_build_object(
            'type', 'teacher',
            'message', format('Teacher is already teaching in section %s during period %s.', coalesce(v_rec.section_name, 'another class'), p_period),
            'conflicting_id', v_rec.id
        );
    end loop;

    if p_room_id is not null then
        for v_rec in
            select te.id, cs.name as section_name, s.name as subject_name
            from public.timetable_entries te
            left join public.class_sections cs on cs.id = te.class_section_id
            left join public.subjects s on s.id = te.subject_id
            where te.room_id = p_room_id
              and te.academic_session_id = p_session_id
              and (te.term_id = p_term_id or te.academic_term_id = p_term_id)
              and te.day_of_week = p_day
              and te.status = 'ACTIVE'
              and (p_exclude_id is null or te.id <> p_exclude_id)
              and (
                  te.period_number = p_period
                  or (te.start_time < p_end and te.end_time > p_start)
              )
        loop
            v_conflicts := v_conflicts || jsonb_build_object(
                'type', 'room',
                'message', format('Room is already occupied by section %s for %s.', coalesce(v_rec.section_name, 'another class'), coalesce(v_rec.subject_name, 'a subject')),
                'conflicting_id', v_rec.id
            );
        end loop;
    elsif p_room_name is not null and trim(p_room_name) <> '' then
        for v_rec in
            select te.id, cs.name as section_name, s.name as subject_name
            from public.timetable_entries te
            left join public.class_sections cs on cs.id = te.class_section_id
            left join public.subjects s on s.id = te.subject_id
            where te.school_id = p_school_id
              and lower(trim(te.room_name)) = lower(trim(p_room_name))
              and te.academic_session_id = p_session_id
              and (te.term_id = p_term_id or te.academic_term_id = p_term_id)
              and te.day_of_week = p_day
              and te.status = 'ACTIVE'
              and (p_exclude_id is null or te.id <> p_exclude_id)
              and (
                  te.period_number = p_period
                  or (te.start_time < p_end and te.end_time > p_start)
              )
        loop
            v_conflicts := v_conflicts || jsonb_build_object(
                'type', 'room',
                'message', format('Room "%s" is already occupied by section %s.', p_room_name, coalesce(v_rec.section_name, 'another class')),
                'conflicting_id', v_rec.id
            );
        end loop;
    end if;

    return v_conflicts;
end;
$$;

grant execute on function public.validate_timetable_conflicts(
    uuid, uuid, uuid, uuid, uuid, uuid, text, int, time, time, uuid, text, uuid
) to authenticated, anon;
