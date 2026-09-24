-- ==============================================================================
-- MIGRATION 7: SUPABASE AUTH INTEGRATION, ADVANCED RLS POLICIES & SECURITY
-- ==============================================================================

-- 1. SECURE HELPER FUNCTIONS (Explicit search_path to prevent hijacking)
create or replace function public.auth_uid()
returns uuid language sql stable
set search_path = public, pg_temp as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

create or replace function public.get_my_school_ids()
returns table(school_id uuid) language sql stable security definer
set search_path = public, pg_temp as $$
    select distinct sm.school_id
    from public.school_memberships sm
    where sm.user_id = public.auth_uid() and sm.status = 'ACTIVE';
$$;

create or replace function public.has_school_role(p_school_id uuid, p_roles text[])
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
    select exists (
        select 1
        from public.school_memberships sm
        where sm.school_id = p_school_id
          and sm.user_id = public.auth_uid()
          and sm.status = 'ACTIVE'
          and sm.role = any(p_roles)
    );
$$;

create or replace function public.is_school_admin(p_school_id uuid)
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
    select exists (
        select 1
        from public.school_memberships sm
        where sm.school_id = p_school_id
          and sm.user_id = public.auth_uid()
          and sm.status = 'ACTIVE'
          and sm.role in ('SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL')
    );
$$;

create or replace function public.is_teacher_of_assignment(p_assignment_id uuid)
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
    select exists (
        select 1
        from public.teacher_assignments ta
        join public.teachers t on ta.teacher_id = t.id
        where ta.id = p_assignment_id
          and t.user_id = public.auth_uid()
    );
$$;

create or replace function public.is_teacher_of_class_section(p_section_id uuid)
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
    select exists (
        select 1
        from public.teacher_assignments ta
        join public.class_subjects cs on ta.class_subject_id = cs.id
        join public.teachers t on ta.teacher_id = t.id
        where cs.class_section_id = p_section_id
          and t.user_id = public.auth_uid()
    );
$$;

create or replace function public.is_form_master_of_section(p_section_id uuid)
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
    select exists (
        select 1
        from public.class_sections cs
        where cs.id = p_section_id
          and (
            cs.form_master_id = public.auth_uid()
            or exists (
                select 1 from public.teachers t
                where t.id = cs.form_master_id and t.user_id = public.auth_uid()
            )
          )
    );
$$;

create or replace function public.is_parent_of_student(p_student_id uuid)
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
    select exists (
        select 1
        from public.student_guardians sg
        join public.guardians g on sg.guardian_id = g.id
        where sg.student_id = p_student_id
          and g.user_id = public.auth_uid()
    );
$$;

create or replace function public.is_student_user(p_student_id uuid)
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
    select exists (
        select 1
        from public.students s
        where s.id = p_student_id
          and s.user_id = public.auth_uid()
    );
$$;

-- Grant execution permissions on helper functions
grant execute on function public.auth_uid() to authenticated, anon;
grant execute on function public.get_my_school_ids() to authenticated, anon;
grant execute on function public.has_school_role(uuid, text[]) to authenticated, anon;
grant execute on function public.is_school_admin(uuid) to authenticated, anon;
grant execute on function public.is_teacher_of_assignment(uuid) to authenticated, anon;
grant execute on function public.is_teacher_of_class_section(uuid) to authenticated, anon;
grant execute on function public.is_form_master_of_section(uuid) to authenticated, anon;
grant execute on function public.is_parent_of_student(uuid) to authenticated, anon;
grant execute on function public.is_student_user(uuid) to authenticated, anon;

-- 2. TRIGGER: AUTOMATIC PROFILE & MEMBERSHIP CREATION ON AUTH SIGNUP
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
declare
    v_full_name text;
    v_phone text;
    v_avatar_url text;
    v_school_id uuid;
    v_role text;
    v_role_upper text;
begin
    v_full_name := coalesce(
        new.raw_user_meta_data->>'full_name',
        new.raw_user_meta_data->>'name',
        split_part(new.email, '@', 1)
    );
    v_phone := new.raw_user_meta_data->>'phone';
    v_avatar_url := new.raw_user_meta_data->>'avatar_url';

    -- Determine school
    if (new.raw_user_meta_data->>'school_id') is not null then
        begin
            v_school_id := (new.raw_user_meta_data->>'school_id')::uuid;
        exception when others then
            v_school_id := null;
        end;
    end if;

    if v_school_id is null then
        select id into v_school_id from public.schools order by created_at asc limit 1;
    end if;

    -- Determine role
    v_role := coalesce(new.raw_user_meta_data->>'role', '');
    v_role_upper := upper(trim(v_role));

    if v_role_upper in ('ADMIN', 'ADMINISTRATOR') then
        v_role_upper := 'SCHOOL_ADMIN';
    elsif v_role_upper = '' then
        if not exists (select 1 from public.school_memberships) then
            v_role_upper := 'SCHOOL_ADMIN';
        else
            v_role_upper := 'TEACHER';
        end if;
    end if;

    -- Upsert profile
    insert into public.profiles (id, full_name, phone, avatar_url)
    values (new.id, v_full_name, v_phone, v_avatar_url)
    on conflict (id) do update set
        full_name = excluded.full_name,
        phone = coalesce(excluded.phone, profiles.phone),
        avatar_url = coalesce(excluded.avatar_url, profiles.avatar_url),
        updated_at = now();

    -- Upsert membership
    if v_school_id is not null and exists (select 1 from public.schools where id = v_school_id) then
        insert into public.school_memberships (user_id, school_id, role, status)
        values (new.id, v_school_id, v_role_upper, 'ACTIVE')
        on conflict (school_id, user_id, role) do update set
            status = 'ACTIVE',
            updated_at = now();

        -- Link to teacher if applicable
        if v_role_upper = 'TEACHER' then
            update public.teachers
            set user_id = new.id, updated_at = now()
            where school_id = v_school_id
              and (user_id is null or user_id = new.id)
              and (
                (new.raw_user_meta_data->>'staff_number' is not null and staff_number = new.raw_user_meta_data->>'staff_number')
                or (v_phone is not null and phone = v_phone)
              );
        -- Link to student if applicable
        elsif v_role_upper = 'STUDENT' then
            update public.students
            set user_id = new.id, updated_at = now()
            where school_id = v_school_id
              and (user_id is null or user_id = new.id)
              and (new.raw_user_meta_data->>'admission_number' is not null and admission_number = new.raw_user_meta_data->>'admission_number');
        -- Link to guardian if applicable
        elsif v_role_upper = 'PARENT' then
            update public.guardians
            set user_id = new.id, updated_at = now()
            where school_id = v_school_id
              and (user_id is null or user_id = new.id)
              and (
                (new.email is not null and email = new.email)
                or (v_phone is not null and phone = v_phone)
              );
        end if;
    end if;

    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert or update of raw_user_meta_data on auth.users
    for each row execute function public.handle_new_user();

-- 3. CURRENT USER IDENTITY RPC
create or replace function public.get_current_user_profile()
returns json language plpgsql stable security definer
set search_path = public, pg_temp as $$
declare
    v_user_id uuid;
    v_profile record;
    v_membership record;
    v_result json;
begin
    v_user_id := public.auth_uid();
    if v_user_id is null then
        return null;
    end if;

    select * into v_profile from public.profiles where id = v_user_id;
    select sm.*, s.name as school_name, s.code as school_code
    into v_membership
    from public.school_memberships sm
    join public.schools s on sm.school_id = s.id
    where sm.user_id = v_user_id and sm.status = 'ACTIVE'
    order by sm.created_at asc limit 1;

    select json_build_object(
        'id', v_user_id,
        'profile', row_to_json(v_profile),
        'membership', row_to_json(v_membership)
    ) into v_result;

    return v_result;
end;
$$;
grant execute on function public.get_current_user_profile() to authenticated;

-- 4. REFINED RLS POLICIES FOR SCORES
drop policy if exists "Scores teacher insert or update" on public.scores;
drop policy if exists "Scores selective view" on public.scores;

create policy "Scores selective view"
on public.scores for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.has_school_role(school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER'])
        or public.is_teacher_of_assignment(teacher_assignment_id)
        or (
            status in ('VERIFIED', 'LOCKED') and exists (
                select 1 from public.student_enrollments se
                where se.id = scores.student_enrollment_id
                  and (public.is_parent_of_student(se.student_id) or public.is_student_user(se.student_id))
            )
        )
    )
);

create policy "Scores insert by assigned teacher or admin"
on public.scores for insert
with check (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
        or (
            public.is_teacher_of_assignment(teacher_assignment_id)
            and status in ('DRAFT', 'SUBMITTED')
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
            and status in ('DRAFT', 'SUBMITTED')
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

create policy "Scores delete by admin only"
on public.scores for delete
using (public.is_school_admin(school_id));

-- 5. REFINED RLS POLICIES FOR ATTENDANCE
drop policy if exists "Attendance sessions recording" on public.attendance_sessions;
drop policy if exists "Attendance records manage" on public.attendance_records;

create policy "Attendance sessions insert"
on public.attendance_sessions for insert
with check (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
        or public.is_form_master_of_section(class_section_id)
        or public.is_teacher_of_class_section(class_section_id)
    )
);

create policy "Attendance sessions update"
on public.attendance_sessions for update
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
        or (
            (public.is_form_master_of_section(class_section_id) or public.is_teacher_of_class_section(class_section_id))
            and status = 'DRAFT'
        )
    )
);

create policy "Attendance sessions delete"
on public.attendance_sessions for delete
using (public.is_school_admin(school_id));

create policy "Attendance records insert"
on public.attendance_records for insert
with check (
    exists (
        select 1 from public.attendance_sessions s
        where s.id = attendance_records.attendance_session_id
          and s.school_id in (select school_id from public.get_my_school_ids())
          and (
            public.is_school_admin(s.school_id)
            or public.is_form_master_of_section(s.class_section_id)
            or public.is_teacher_of_class_section(s.class_section_id)
          )
    )
);

create policy "Attendance records update"
on public.attendance_records for update
using (
    exists (
        select 1 from public.attendance_sessions s
        where s.id = attendance_records.attendance_session_id
          and s.school_id in (select school_id from public.get_my_school_ids())
          and (
            public.is_school_admin(s.school_id)
            or (
                (public.is_form_master_of_section(s.class_section_id) or public.is_teacher_of_class_section(s.class_section_id))
                and s.status = 'DRAFT'
            )
          )
    )
);

create policy "Attendance records delete"
on public.attendance_records for delete
using (
    exists (
        select 1 from public.attendance_sessions s
        where s.id = attendance_records.attendance_session_id
          and public.is_school_admin(s.school_id)
    )
);

-- 6. DISCIPLINE RECORDS POLICIES
create policy "Discipline records view"
on public.discipline_records for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
        or public.has_school_role(school_id, array['EXAM_OFFICER', 'TEACHER', 'FORM_MASTER'])
        or public.is_parent_of_student(student_id)
        or public.is_student_user(student_id)
    )
);

create policy "Discipline records insert"
on public.discipline_records for insert
with check (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
        or public.has_school_role(school_id, array['TEACHER', 'FORM_MASTER'])
    )
);

create policy "Discipline records update"
on public.discipline_records for update
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
        or public.has_school_role(school_id, array['FORM_MASTER'])
    )
);

create policy "Discipline records delete"
on public.discipline_records for delete
using (public.is_school_admin(school_id));

-- 7. GUARDIANS & LINKS
create policy "Guardians viewable by school members or self"
on public.guardians for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.has_school_role(school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER', 'TEACHER', 'FORM_MASTER', 'ACCOUNTANT'])
        or user_id = public.auth_uid()
    )
);

create policy "Guardians admin manage"
on public.guardians for all
using (public.is_school_admin(school_id));

create policy "Student guardians viewable"
on public.student_guardians for select
using (
    exists (
        select 1 from public.students s
        where s.id = student_guardians.student_id
          and s.school_id in (select school_id from public.get_my_school_ids())
          and (
            public.has_school_role(s.school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'EXAM_OFFICER', 'TEACHER', 'FORM_MASTER', 'ACCOUNTANT'])
            or public.is_parent_of_student(s.id)
            or public.is_student_user(s.id)
          )
    )
);

create policy "Student guardians admin manage"
on public.student_guardians for all
using (
    exists (
        select 1 from public.students s
        where s.id = student_guardians.student_id
          and public.is_school_admin(s.school_id)
    )
);

-- 8. FINANCE: FEES, PAYMENTS, RECEIPTS
create policy "Fee structures viewable by school members"
on public.fee_structures for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Fee structures admin manage"
on public.fee_structures for all
using (
    public.is_school_admin(school_id)
    or public.has_school_role(school_id, array['ACCOUNTANT'])
);

create policy "Invoice items viewable with invoice"
on public.invoice_items for select
using (
    exists (
        select 1 from public.student_invoices inv
        where inv.id = invoice_items.invoice_id
          and inv.school_id in (select school_id from public.get_my_school_ids())
          and (
            public.has_school_role(inv.school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'ACCOUNTANT'])
            or public.is_parent_of_student(inv.student_id)
            or public.is_student_user(inv.student_id)
          )
    )
);

create policy "Invoice items accountant manage"
on public.invoice_items for all
using (
    exists (
        select 1 from public.student_invoices inv
        where inv.id = invoice_items.invoice_id
          and (public.is_school_admin(inv.school_id) or public.has_school_role(inv.school_id, array['ACCOUNTANT']))
    )
);

create policy "Payments viewable"
on public.payments for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.has_school_role(school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'ACCOUNTANT'])
        or exists (
            select 1 from public.student_invoices inv
            where inv.id = payments.invoice_id
              and (public.is_parent_of_student(inv.student_id) or public.is_student_user(inv.student_id))
        )
    )
);

create policy "Payments accountant manage"
on public.payments for all
using (
    public.is_school_admin(school_id)
    or public.has_school_role(school_id, array['ACCOUNTANT'])
);

create policy "Receipts viewable"
on public.receipts for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.has_school_role(school_id, array['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'ACCOUNTANT'])
        or exists (
            select 1 from public.payments p
            where p.id = receipts.payment_id
              and (public.is_parent_of_student(p.student_id) or public.is_student_user(p.student_id))
        )
    )
);

create policy "Receipts accountant manage"
on public.receipts for all
using (
    public.is_school_admin(school_id)
    or public.has_school_role(school_id, array['ACCOUNTANT'])
);

-- 9. LIBRARY POLICIES
create policy "Library categories viewable"
on public.library_categories for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Library categories manage"
on public.library_categories for all
using (public.is_school_admin(school_id) or public.has_school_role(school_id, array['LIBRARIAN']));

create policy "Library books viewable"
on public.library_books for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Library books manage"
on public.library_books for all
using (public.is_school_admin(school_id) or public.has_school_role(school_id, array['LIBRARIAN']));

create policy "Library members viewable"
on public.library_members for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
        or public.has_school_role(school_id, array['LIBRARIAN'])
        or user_id = public.auth_uid()
    )
);

create policy "Library members manage"
on public.library_members for all
using (public.is_school_admin(school_id) or public.has_school_role(school_id, array['LIBRARIAN']));

create policy "Library loans viewable"
on public.library_loans for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
        or public.has_school_role(school_id, array['LIBRARIAN'])
        or exists (
            select 1 from public.library_members lm
            where lm.id = library_loans.member_id and lm.user_id = public.auth_uid()
        )
    )
);

create policy "Library loans manage"
on public.library_loans for all
using (public.is_school_admin(school_id) or public.has_school_role(school_id, array['LIBRARIAN']));

-- 10. TIMETABLE, ADMISSIONS & PROMOTIONS
create policy "Timetable entries viewable"
on public.timetable_entries for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Timetable entries manage"
on public.timetable_entries for all
using (public.is_school_admin(school_id));

create policy "Admissions viewable by admin"
on public.admission_applications for select
using (
    school_id in (select school_id from public.get_my_school_ids()) and (
        public.is_school_admin(school_id)
    )
);

create policy "Admissions public insert"
on public.admission_applications for insert
with check (true);

create policy "Admissions admin manage"
on public.admission_applications for update
using (public.is_school_admin(school_id));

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
    public.is_school_admin(school_id)
    or public.has_school_role(school_id, array['EXAM_OFFICER'])
);

-- 11. INVENTORY, TRANSPORT, HOSTELS & EXAMINATIONS POLICIES
create policy "Inventory assets view"
on public.inventory_assets for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Inventory assets manage"
on public.inventory_assets for all
using (public.is_school_admin(school_id) or public.has_school_role(school_id, array['STORE_OFFICER', 'ACCOUNTANT']));

create policy "Transport routes view"
on public.transport_routes for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Transport routes manage"
on public.transport_routes for all
using (public.is_school_admin(school_id) or public.has_school_role(school_id, array['TRANSPORT_OFFICER']));

create policy "Examinations view"
on public.examinations for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Examinations manage"
on public.examinations for all
using (public.is_school_admin(school_id) or public.has_school_role(school_id, array['EXAM_OFFICER']));

create policy "Hostels view"
on public.hostels for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Hostels manage"
on public.hostels for all
using (public.is_school_admin(school_id));
