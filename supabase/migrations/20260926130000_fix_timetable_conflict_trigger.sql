-- ============================================================================
-- FORWARD-ONLY MIGRATION: Fix check_timetable_conflicts() UUID aggregate
-- Migration: 20260926130000_fix_timetable_conflict_trigger.sql
-- ============================================================================

create or replace function public.check_timetable_conflicts()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
    v_section_school_id uuid;
    v_teacher_school_id uuid;
    v_subject_school_id uuid;
    v_room_school_id uuid;
    v_conflicting_id uuid;
    v_conflicting_subject text;
    v_conflicting_section text;
begin
    if NEW.status is null then
        NEW.status := 'ACTIVE';
    end if;

    -- Normalize term_id and academic_term_id
    if NEW.term_id is null and NEW.academic_term_id is not null then
        NEW.term_id := NEW.academic_term_id;
    elsif NEW.academic_term_id is null and NEW.term_id is not null then
        NEW.academic_term_id := NEW.term_id;
    end if;

    -- Validate start and end times
    if NEW.end_time <= NEW.start_time then
        raise exception 'INVALID_TIME: end_time (%) must be after start_time (%)', NEW.end_time, NEW.start_time;
    end if;

    -- 2.1 Tenant Integrity Verification
    select school_id into v_section_school_id from public.class_sections where id = NEW.class_section_id;
    if v_section_school_id is null or v_section_school_id <> NEW.school_id then
        raise exception 'TENANT_CONFLICT: class_section does not belong to the active school';
    end if;

    select school_id into v_teacher_school_id from public.teachers where id = NEW.teacher_id;
    if v_teacher_school_id is null or v_teacher_school_id <> NEW.school_id then
        raise exception 'TENANT_CONFLICT: teacher does not belong to the active school';
    end if;

    select school_id into v_subject_school_id from public.subjects where id = NEW.subject_id;
    if v_subject_school_id is null or v_subject_school_id <> NEW.school_id then
        raise exception 'TENANT_CONFLICT: subject does not belong to the active school';
    end if;

    if NEW.room_id is not null then
        select school_id into v_room_school_id from public.rooms where id = NEW.room_id;
        if v_room_school_id is null or v_room_school_id <> NEW.school_id then
            raise exception 'TENANT_CONFLICT: room does not belong to the active school';
        end if;
    end if;

    -- If entry is not ACTIVE (e.g. DRAFT or CANCELLED), skip conflict blocking
    if NEW.status <> 'ACTIVE' then
        NEW.updated_at := now();
        return NEW;
    end if;

    -- 2.2 Class Section Conflict Check (Section cannot have two subjects at the same time)
    select id into v_conflicting_id
    from public.timetable_entries
    where class_section_id = NEW.class_section_id
      and academic_session_id = NEW.academic_session_id
      and (term_id = NEW.term_id or academic_term_id = NEW.term_id)
      and day_of_week = NEW.day_of_week
      and status = 'ACTIVE'
      and id <> coalesce(NEW.id, '00000000-0000-00-00-0000-000000000000'::uuid)
      and (
          period_number = NEW.period_number
          or (start_time < NEW.end_time and end_time > NEW.start_time)
      )
    limit 1;

    if v_conflicting_id is not null then
        select s.name into v_conflicting_subject
        from public.timetable_entries te
        join public.subjects s on s.id = te.subject_id
        where te.id = v_conflicting_id;

        raise exception 'CLASS_CONFLICT: Class section already has % scheduled during period % on %',
            coalesce(v_conflicting_subject, 'another subject'), NEW.period_number, NEW.day_of_week;
    end if;

    -- 2.3 Teacher Conflict Check (Teacher cannot be in two classes at the same time)
    select id into v_conflicting_id
    from public.timetable_entries
    where teacher_id = NEW.teacher_id
      and academic_session_id = NEW.academic_session_id
      and (term_id = NEW.term_id or academic_term_id = NEW.term_id)
      and day_of_week = NEW.day_of_week
      and status = 'ACTIVE'
      and id <> coalesce(NEW.id, '00000000-0000-00-00-0000-000000000000'::uuid)
      and (
          period_number = NEW.period_number
          or (start_time < NEW.end_time and end_time > NEW.start_time)
      )
    limit 1;

    if v_conflicting_id is not null then
        select cs.name into v_conflicting_section
        from public.timetable_entries te
        join public.class_sections cs on cs.id = te.class_section_id
        where te.id = v_conflicting_id;

        raise exception 'TEACHER_CONFLICT: Teacher is already scheduled for section % during period % on %',
            coalesce(v_conflicting_section, 'another class'), NEW.period_number, NEW.day_of_week;
    end if;

    -- 2.4 Room Conflict Check (Room cannot be occupied twice at the same time)
    if NEW.room_id is not null then
        select id into v_conflicting_id
        from public.timetable_entries
        where room_id = NEW.room_id
          and academic_session_id = NEW.academic_session_id
          and (term_id = NEW.term_id or academic_term_id = NEW.term_id)
          and day_of_week = NEW.day_of_week
          and status = 'ACTIVE'
          and id <> coalesce(NEW.id, '00000000-0000-00-00-0000-000000000000'::uuid)
          and (
              period_number = NEW.period_number
              or (start_time < NEW.end_time and end_time > NEW.start_time)
          )
        limit 1;

        if v_conflicting_id is not null then
            raise exception 'ROOM_CONFLICT: Room is already occupied by another class during period % on %',
                NEW.period_number, NEW.day_of_week;
        end if;
    elsif NEW.room_name is not null and trim(NEW.room_name) <> '' then
        select id into v_conflicting_id
        from public.timetable_entries
        where school_id = NEW.school_id
          and lower(trim(room_name)) = lower(trim(NEW.room_name))
          and academic_session_id = NEW.academic_session_id
          and (term_id = NEW.term_id or academic_term_id = NEW.term_id)
          and day_of_week = NEW.day_of_week
          and status = 'ACTIVE'
          and id <> coalesce(NEW.id, '00000000-0000-00-00-0000-000000000000'::uuid)
          and (
              period_number = NEW.period_number
              or (start_time < NEW.end_time and end_time > NEW.start_time)
          )
        limit 1;

        if v_conflicting_id is not null then
            raise exception 'ROOM_CONFLICT: Room "%" is already occupied by another class during period % on %',
                NEW.room_name, NEW.period_number, NEW.day_of_week;
        end if;
    end if;

    NEW.updated_at := now();
    return NEW;
end;
$$;
