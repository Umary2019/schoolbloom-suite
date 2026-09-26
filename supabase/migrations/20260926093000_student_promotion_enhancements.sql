-- ==============================================================================
-- MIGRATION: STUDENT PROMOTION & ACADEMIC PROGRESSION ENHANCEMENTS
-- ==============================================================================

-- 1. ADD HELPFUL COLUMNS TO PROMOTIONS TABLE
alter table public.promotions
    add column if not exists from_section_id uuid references public.class_sections(id) on delete set null,
    add column if not exists to_section_id uuid references public.class_sections(id) on delete set null,
    add column if not exists average_score numeric(5, 2),
    add column if not exists decision_date date not null default current_date;

-- 2. UPDATE ACTION CHECK CONSTRAINT ON PROMOTIONS TABLE
alter table public.promotions drop constraint if exists promotions_action_check;
alter table public.promotions add constraint promotions_action_check
    check (action in ('PROMOTED', 'REPEATED', 'NOT_PROMOTED', 'GRADUATED', 'WITHDRAWN', 'TRANSFERRED', 'HELD'));

-- 3. UPDATE STATUS CHECK CONSTRAINT ON STUDENT_ENROLLMENTS TABLE
alter table public.student_enrollments drop constraint if exists student_enrollments_status_check;
alter table public.student_enrollments add constraint student_enrollments_status_check
    check (status in ('ACTIVE', 'PROMOTED', 'REPEATED', 'TRANSFERRED', 'WITHDRAWN', 'GRADUATED'));

-- 4. PREVENT ACCIDENTAL DUPLICATE ACTIVE ENROLLMENTS PER SESSION
create unique index if not exists idx_unique_active_enrollment_per_session
    on public.student_enrollments(student_id, academic_session_id)
    where status = 'ACTIVE';

-- 5. PERFORMANCE & LOOKUP INDEXES
create index if not exists idx_promotions_school_session on public.promotions(school_id, from_session_id, to_session_id);
create index if not exists idx_promotions_student on public.promotions(student_id);
create index if not exists idx_promotions_created_at on public.promotions(created_at desc);
create index if not exists idx_promotions_from_section on public.promotions(from_section_id);
create index if not exists idx_promotions_to_section on public.promotions(to_section_id);

-- 6. ROW LEVEL SECURITY POLICIES FOR PROMOTIONS
drop policy if exists "Promotions viewable" on public.promotions;
drop policy if exists "Promotions manage" on public.promotions;

create policy "Promotions viewable"
on public.promotions for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
        or public.has_school_role(school_id, array['EXAM_OFFICER', 'PRINCIPAL'])
    )
);

create policy "Promotions manage"
on public.promotions for all
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
        or public.has_school_role(school_id, array['EXAM_OFFICER', 'PRINCIPAL'])
    )
)
with check (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
        or public.has_school_role(school_id, array['EXAM_OFFICER', 'PRINCIPAL'])
    )
);

-- 7. ATOMIC SINGLE STUDENT PROMOTION RPC
create or replace function public.execute_student_promotion(
    p_student_id uuid,
    p_from_enrollment_id uuid,
    p_from_session_id uuid,
    p_to_session_id uuid,
    p_action text, -- 'PROMOTED', 'REPEATED', 'NOT_PROMOTED', 'GRADUATED', 'WITHDRAWN', 'TRANSFERRED'
    p_to_section_id uuid default null,
    p_average_score numeric default null,
    p_reason text default null
)
returns json language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
    v_school_id uuid;
    v_from_enrollment public.student_enrollments%rowtype;
    v_to_enrollment_id uuid := null;
    v_existing_active_enrollment public.student_enrollments%rowtype;
    v_promotion_id uuid;
    v_approved_by uuid;
    v_action text := upper(trim(p_action));
    v_from_section_id uuid;
begin
    -- 1. Lock and fetch current enrollment
    select * into v_from_enrollment
    from public.student_enrollments
    where id = p_from_enrollment_id and student_id = p_student_id
    for update;

    if not found then
        raise exception 'Current enrollment % for student % not found', p_from_enrollment_id, p_student_id;
    end if;

    v_school_id := v_from_enrollment.school_id;
    v_from_section_id := v_from_enrollment.class_section_id;

    -- 2. Authorization check
    if not (
        auth.role() = 'service_role'
        or public.is_school_admin(v_school_id)
        or public.has_school_role(v_school_id, array['EXAM_OFFICER', 'PRINCIPAL'])
    ) then
        raise exception 'Unauthorized: Only school administrators, principals, or exam officers can process promotions';
    end if;

    -- 3. Resolve approver profile
    v_approved_by := public.auth_uid();
    if v_approved_by is null then
        select user_id into v_approved_by
        from public.school_memberships
        where school_id = v_school_id and role in ('SCHOOL_ADMIN', 'SUPER_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER')
        limit 1;
    end if;
    if v_approved_by is null then
        select id into v_approved_by from public.profiles limit 1;
    end if;

    -- 4. Process Action
    if v_action in ('PROMOTED', 'REPEATED') then
        if p_to_section_id is null then
            raise exception 'Destination class section is required for action %', v_action;
        end if;

        -- Verify destination section exists in same school
        if not exists (
            select 1 from public.class_sections
            where id = p_to_section_id and school_id = v_school_id
        ) then
            raise exception 'Destination class section % does not exist in school %', p_to_section_id, v_school_id;
        end if;

        -- Check for existing active enrollment in destination session (Idempotence & Duplicate Prevention)
        select * into v_existing_active_enrollment
        from public.student_enrollments
        where student_id = p_student_id
          and academic_session_id = p_to_session_id
          and status = 'ACTIVE'
        limit 1;

        if v_existing_active_enrollment.id is not null then
            -- Student already has an active enrollment in target session
            v_to_enrollment_id := v_existing_active_enrollment.id;

            -- If it's in a different section, update it to the requested target section
            if v_existing_active_enrollment.class_section_id != p_to_section_id then
                update public.student_enrollments
                set class_section_id = p_to_section_id, updated_at = now()
                where id = v_existing_active_enrollment.id;
            end if;
        else
            -- Archive previous enrollment
            update public.student_enrollments
            set status = v_action,
                end_date = coalesce(end_date, current_date),
                updated_at = now()
            where id = p_from_enrollment_id;

            -- Create new active enrollment
            insert into public.student_enrollments (
                school_id,
                student_id,
                academic_session_id,
                class_section_id,
                status,
                start_date
            ) values (
                v_school_id,
                p_student_id,
                p_to_session_id,
                p_to_section_id,
                'ACTIVE',
                current_date
            ) returning id into v_to_enrollment_id;
        end if;

        -- Ensure student status remains ACTIVE
        update public.students
        set status = 'ACTIVE', updated_at = now()
        where id = p_student_id;

    elsif v_action = 'GRADUATED' then
        -- Archive previous enrollment as GRADUATED
        update public.student_enrollments
        set status = 'GRADUATED',
            end_date = coalesce(end_date, current_date),
            updated_at = now()
        where id = p_from_enrollment_id;

        -- Update student status to GRADUATED
        update public.students
        set status = 'GRADUATED', updated_at = now()
        where id = p_student_id;

    elsif v_action in ('WITHDRAWN', 'TRANSFERRED') then
        -- Archive previous enrollment as WITHDRAWN / TRANSFERRED
        update public.student_enrollments
        set status = v_action,
            end_date = coalesce(end_date, current_date),
            updated_at = now()
        where id = p_from_enrollment_id;

        -- Update student status to WITHDRAWN
        update public.students
        set status = 'WITHDRAWN', updated_at = now()
        where id = p_student_id;

    elsif v_action in ('NOT_PROMOTED', 'HELD') then
        -- Retain current enrollment without creating next session enrollment
        -- Keep enrollment active or mark review note
        null;
    else
        raise exception 'Unknown promotion action: %', v_action;
    end if;

    -- 5. Record / Update in promotions table
    insert into public.promotions (
        school_id,
        student_id,
        from_enrollment_id,
        to_enrollment_id,
        from_session_id,
        to_session_id,
        from_section_id,
        to_section_id,
        action,
        average_score,
        reason,
        approved_by,
        decision_date
    ) values (
        v_school_id,
        p_student_id,
        p_from_enrollment_id,
        v_to_enrollment_id,
        p_from_session_id,
        p_to_session_id,
        v_from_section_id,
        p_to_section_id,
        v_action,
        p_average_score,
        p_reason,
        v_approved_by,
        current_date
    ) returning id into v_promotion_id;

    return json_build_object(
        'promotion_id', v_promotion_id,
        'student_id', p_student_id,
        'from_enrollment_id', p_from_enrollment_id,
        'to_enrollment_id', v_to_enrollment_id,
        'from_session_id', p_from_session_id,
        'to_session_id', p_to_session_id,
        'action', v_action,
        'status', 'success'
    );
end;
$$;

grant execute on function public.execute_student_promotion to authenticated;
grant execute on function public.execute_student_promotion to service_role;

-- 8. ATOMIC BATCH PROMOTIONS RPC
create or replace function public.execute_batch_promotions(
    p_promotions jsonb
)
returns json language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
    v_item jsonb;
    v_result json;
    v_results jsonb := '[]'::jsonb;
    v_successful int := 0;
    v_failed int := 0;
begin
    for v_item in select * from jsonb_array_elements(p_promotions)
    loop
        begin
            v_result := public.execute_student_promotion(
                (v_item->>'student_id')::uuid,
                (v_item->>'from_enrollment_id')::uuid,
                (v_item->>'from_session_id')::uuid,
                (v_item->>'to_session_id')::uuid,
                v_item->>'action',
                nullif(v_item->>'to_section_id', '')::uuid,
                case when v_item->>'average_score' is not null and trim(v_item->>'average_score') != ''
                     then (v_item->>'average_score')::numeric else null end,
                v_item->>'reason'
            );

            v_results := v_results || jsonb_build_array(v_result::jsonb);
            v_successful := v_successful + 1;
        exception when others then
            v_failed := v_failed + 1;
            v_results := v_results || jsonb_build_array(jsonb_build_object(
                'student_id', v_item->>'student_id',
                'status', 'error',
                'message', SQLERRM
            ));
        end;
    end loop;

    return json_build_object(
        'total', jsonb_array_length(p_promotions),
        'successful', v_successful,
        'failed', v_failed,
        'results', v_results
    );
end;
$$;

grant execute on function public.execute_batch_promotions to authenticated;
grant execute on function public.execute_batch_promotions to service_role;
