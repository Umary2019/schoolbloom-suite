-- ============================================================================
-- FORWARD-ONLY MIGRATION: Timetable Module Enhancements & Conflict Rules
-- Migration: 20260926120000_timetable_module_enhancements.sql
-- ============================================================================

-- 1. ENHANCE TIMETABLE_ENTRIES SCHEMA
alter table public.timetable_entries
    add column if not exists teacher_assignment_id uuid references public.teacher_assignments(id) on delete set null,
    add column if not exists academic_term_id uuid references public.terms(id) on delete cascade,
    add column if not exists room_name text,
    add column if not exists status text not null default 'ACTIVE',
    add column if not exists notes text,
    add column if not exists created_by uuid references public.profiles(id) on delete set null;

-- Add check constraint for status if not exists
do $$
begin
    if not exists (
        select 1 from pg_constraint
        where conname = 'timetable_entries_status_check'
    ) then
        alter table public.timetable_entries
            add constraint timetable_entries_status_check
            check (status in ('ACTIVE', 'CANCELLED', 'DRAFT'));
    end if;
end;
$$;

-- Create performance indexes for timetable lookups
create index if not exists idx_timetable_school_session on public.timetable_entries(school_id, academic_session_id);
create index if not exists idx_timetable_teacher on public.timetable_entries(teacher_id, day_of_week);
create index if not exists idx_timetable_section on public.timetable_entries(class_section_id, day_of_week);
create index if not exists idx_timetable_room on public.timetable_entries(room_id, day_of_week);
create index if not exists idx_timetable_term on public.timetable_entries(term_id);

-- 2. TIMETABLE CONFLICT PREVENTION TRIGGER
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
    v_conflict_count int;
    v_conflicting_id uuid;
    v_conflicting_subject text;
    v_conflicting_teacher text;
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
    select count(*), max(id) into v_conflict_count, v_conflicting_id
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
      );

    if v_conflict_count > 0 then
        select s.name into v_conflicting_subject
        from public.timetable_entries te
        join public.subjects s on s.id = te.subject_id
        where te.id = v_conflicting_id;

        raise exception 'CLASS_CONFLICT: Class section already has % scheduled during period % on %',
            coalesce(v_conflicting_subject, 'another subject'), NEW.period_number, NEW.day_of_week;
    end if;

    -- 2.3 Teacher Conflict Check (Teacher cannot be in two classes at the same time)
    select count(*), max(id) into v_conflict_count, v_conflicting_id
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
      );

    if v_conflict_count > 0 then
        select cs.name into v_conflicting_section
        from public.timetable_entries te
        join public.class_sections cs on cs.id = te.class_section_id
        where te.id = v_conflicting_id;

        raise exception 'TEACHER_CONFLICT: Teacher is already scheduled for section % during period % on %',
            coalesce(v_conflicting_section, 'another class'), NEW.period_number, NEW.day_of_week;
    end if;

    -- 2.4 Room Conflict Check (Room cannot be occupied twice at the same time)
    if NEW.room_id is not null then
        select count(*) into v_conflict_count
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
          );

        if v_conflict_count > 0 then
            raise exception 'ROOM_CONFLICT: Room is already occupied by another class during period % on %',
                NEW.period_number, NEW.day_of_week;
        end if;
    elsif NEW.room_name is not null and trim(NEW.room_name) <> '' then
        select count(*) into v_conflict_count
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
          );

        if v_conflict_count > 0 then
            raise exception 'ROOM_CONFLICT: Room "%" is already occupied by another class during period % on %',
                NEW.room_name, NEW.period_number, NEW.day_of_week;
        end if;
    end if;

    NEW.updated_at := now();
    return NEW;
end;
$$;

-- Drop existing trigger if any and recreate
drop trigger if exists trg_timetable_conflicts on public.timetable_entries;
create trigger trg_timetable_conflicts
    before insert or update on public.timetable_entries
    for each row execute function public.check_timetable_conflicts();

-- 3. CONFLICT VALIDATION RPC (Non-throwing checker for frontend pre-validation)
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
    -- 1. Class conflict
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

    -- 2. Teacher conflict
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

    -- 3. Room conflict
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

-- 4. BATCH CREATION RPC
create or replace function public.batch_create_timetable_entries(
    p_school_id uuid,
    p_entries jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
    v_entry jsonb;
    v_inserted_ids jsonb := '[]'::jsonb;
    v_new_id uuid;
begin
    -- Ensure authorized user
    if not (public.is_school_admin(p_school_id) or public.has_school_role(p_school_id, array['PRINCIPAL', 'EXAM_OFFICER'])) then
        raise exception 'ACCESS_DENIED: Unauthorized to manage school timetable';
    end if;

    for v_entry in select * from jsonb_array_elements(p_entries)
    loop
        insert into public.timetable_entries (
            school_id,
            academic_session_id,
            term_id,
            academic_term_id,
            class_section_id,
            subject_id,
            teacher_id,
            room_id,
            room_name,
            day_of_week,
            period_number,
            start_time,
            end_time,
            status,
            notes,
            created_by
        ) values (
            p_school_id,
            (v_entry->>'academic_session_id')::uuid,
            (v_entry->>'term_id')::uuid,
            (v_entry->>'term_id')::uuid,
            (v_entry->>'class_section_id')::uuid,
            (v_entry->>'subject_id')::uuid,
            (v_entry->>'teacher_id')::uuid,
            nullif(v_entry->>'room_id', '')::uuid,
            v_entry->>'room_name',
            v_entry->>'day_of_week',
            (v_entry->>'period_number')::int,
            (v_entry->>'start_time')::time,
            (v_entry->>'end_time')::time,
            coalesce(v_entry->>'status', 'ACTIVE'),
            v_entry->>'notes',
            public.auth_uid()
        )
        returning id into v_new_id;

        v_inserted_ids := v_inserted_ids || to_jsonb(v_new_id);
    end loop;

    return jsonb_build_object(
        'success', true,
        'count', jsonb_array_length(v_inserted_ids),
        'inserted_ids', v_inserted_ids
    );
end;
$$;

-- 5. COPY TIMETABLE SCHEDULE RPC
create or replace function public.copy_timetable_schedule(
    p_school_id uuid,
    p_source_session_id uuid,
    p_source_term_id uuid,
    p_target_session_id uuid,
    p_target_term_id uuid,
    p_class_section_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
    v_copied_count int := 0;
    v_rec record;
begin
    if not (public.is_school_admin(p_school_id) or public.has_school_role(p_school_id, array['PRINCIPAL', 'EXAM_OFFICER'])) then
        raise exception 'ACCESS_DENIED: Unauthorized to manage school timetable';
    end if;

    for v_rec in
        select * from public.timetable_entries
        where school_id = p_school_id
          and academic_session_id = p_source_session_id
          and (term_id = p_source_term_id or academic_term_id = p_source_term_id)
          and (p_class_section_id is null or class_section_id = p_class_section_id)
          and status = 'ACTIVE'
    loop
        begin
            insert into public.timetable_entries (
                school_id,
                academic_session_id,
                term_id,
                academic_term_id,
                class_section_id,
                subject_id,
                teacher_id,
                room_id,
                room_name,
                day_of_week,
                period_number,
                start_time,
                end_time,
                status,
                notes,
                created_by
            ) values (
                p_school_id,
                p_target_session_id,
                p_target_term_id,
                p_target_term_id,
                v_rec.class_section_id,
                v_rec.subject_id,
                v_rec.teacher_id,
                v_rec.room_id,
                v_rec.room_name,
                v_rec.day_of_week,
                v_rec.period_number,
                v_rec.start_time,
                v_rec.end_time,
                'ACTIVE',
                v_rec.notes,
                public.auth_uid()
            );
            v_copied_count := v_copied_count + 1;
        exception when others then
            -- Skip slot if target already has an overlapping slot
            null;
        end;
    end loop;

    return jsonb_build_object(
        'success', true,
        'copied_count', v_copied_count
    );
end;
$$;

-- 6. REFINED ROW LEVEL SECURITY POLICIES
drop policy if exists "Timetable entries viewable" on public.timetable_entries;
drop policy if exists "Timetable entries manage" on public.timetable_entries;
drop policy if exists "Timetable entries select policy" on public.timetable_entries;
drop policy if exists "Timetable entries insert policy" on public.timetable_entries;
drop policy if exists "Timetable entries update policy" on public.timetable_entries;
drop policy if exists "Timetable entries delete policy" on public.timetable_entries;

-- SELECT POLICY: Multi-tenant safe + Role-scoped
create policy "Timetable entries select policy"
on public.timetable_entries for select
using (
    school_id in (select school_id from public.get_my_school_ids())
    and (
        -- Admins, Principals, Exam Officers see all entries in their school
        public.is_school_admin(school_id)
        or public.has_school_role(school_id, array['PRINCIPAL', 'EXAM_OFFICER'])
        -- Teachers see entries where they are the assigned teacher OR form master
        or exists (
            select 1 from public.teachers t
            where t.id = timetable_entries.teacher_id and t.user_id = public.auth_uid()
        )
        or public.is_form_master_of_section(class_section_id)
        -- Students see entries for their currently enrolled active class section
        or exists (
            select 1 from public.student_enrollments se
            join public.students s on s.id = se.student_id
            where se.class_section_id = timetable_entries.class_section_id
              and s.user_id = public.auth_uid()
              and se.status = 'ACTIVE'
        )
        -- Parents see entries for sections where their children are actively enrolled
        or exists (
            select 1 from public.student_enrollments se
            join public.student_guardians sg on sg.student_id = se.student_id
            join public.guardians g on g.id = sg.guardian_id
            where se.class_section_id = timetable_entries.class_section_id
              and g.user_id = public.auth_uid()
              and se.status = 'ACTIVE'
        )
    )
);

-- INSERT POLICY: Admin / Principal / Exam Officer only
create policy "Timetable entries insert policy"
on public.timetable_entries for insert
with check (
    public.is_school_admin(school_id)
    or public.has_school_role(school_id, array['PRINCIPAL', 'EXAM_OFFICER'])
);

-- UPDATE POLICY: Admin / Principal / Exam Officer only
create policy "Timetable entries update policy"
on public.timetable_entries for update
using (
    public.is_school_admin(school_id)
    or public.has_school_role(school_id, array['PRINCIPAL', 'EXAM_OFFICER'])
);

-- DELETE POLICY: Admin / Principal / Exam Officer only
create policy "Timetable entries delete policy"
on public.timetable_entries for delete
using (
    public.is_school_admin(school_id)
    or public.has_school_role(school_id, array['PRINCIPAL', 'EXAM_OFFICER'])
);

-- Grant function execute permissions
grant execute on function public.check_timetable_conflicts() to authenticated, anon;
grant execute on function public.validate_timetable_conflicts(uuid, uuid, uuid, uuid, uuid, uuid, text, int, time, time, uuid, text, uuid) to authenticated, anon;
grant execute on function public.batch_create_timetable_entries(uuid, jsonb) to authenticated, anon;
grant execute on function public.copy_timetable_schedule(uuid, uuid, uuid, uuid, uuid, uuid) to authenticated, anon;
