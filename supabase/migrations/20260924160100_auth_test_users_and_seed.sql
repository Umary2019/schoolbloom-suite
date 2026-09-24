-- ==============================================================================
-- MIGRATION 8: REAL AUTH TEST USERS, SCHOOL B TENANT & DOMAIN LINKAGES
-- ==============================================================================

do $$
declare
    v_school_a uuid := '00000000-0000-0000-0000-000000000001';
    v_school_b uuid := '00000000-0000-0000-0000-000000000002';

    -- Users (Valid hex 0-9, a-f)
    v_u_admin uuid := '10000000-0000-0000-0000-000000000001';
    v_u_principal uuid := '10000000-0000-0000-0000-000000000002';
    v_u_exam uuid := '10000000-0000-0000-0000-000000000003';
    v_u_teacher_a uuid := '10000000-0000-0000-0000-000000000004';
    v_u_teacher_b uuid := '10000000-0000-0000-0000-000000000005';
    v_u_form_master uuid := '10000000-0000-0000-0000-000000000006';
    v_u_bursar uuid := '10000000-0000-0000-0000-000000000007';
    v_u_librarian uuid := '10000000-0000-0000-0000-000000000008';
    v_u_parent uuid := '10000000-0000-0000-0000-000000000009';
    v_u_student uuid := '10000000-0000-0000-0000-000000000010';
    v_u_school_b uuid := '10000000-0000-0000-0000-000000000099';

    v_password_hash text;

    -- School B entities
    v_b_session uuid := 'a2000000-0000-0000-0000-000000000001';
    v_b_term uuid := 'a3000000-0000-0000-0000-000000000001';
    v_b_class uuid := 'a4000000-0000-0000-0000-000000000001';
    v_b_section uuid := 'a5000000-0000-0000-0000-000000000001';
    v_b_student uuid := 'c0000000-0000-0000-0000-000000000099';
    v_b_enrollment uuid := 'c1000000-0000-0000-0000-000000000099';
    v_b_subject uuid := 'a6000000-0000-0000-0000-000000000001';
    v_b_class_sub uuid := 'a7000000-0000-0000-0000-000000000001';
    v_b_teacher uuid := 'e0000000-0000-0000-0000-000000000099';
    v_b_assign uuid := 'e2000000-0000-0000-0000-000000000099';
    v_b_scheme uuid := 'a8000000-0000-0000-0000-000000000001';
    v_b_comp uuid := 'a9000000-0000-0000-0000-000000000001';

    -- School A entities matching migration 6
    v_session_id uuid := '11111111-1111-1111-1111-111111111111';
    v_term_id uuid := '22222222-2222-2222-2222-222222222222';
    v_jss2_id uuid := 'c1111111-0000-0000-0000-000000000002';
    v_jss2a_id uuid := 'd1111111-0000-0000-0000-000000000003';
    v_jss2b_id uuid := 'd1111111-0000-0000-0000-000000000004';
    v_sub_mth uuid := 'b1111111-0000-0000-0000-000000000001';
    v_sub_eng uuid := 'b1111111-0000-0000-0000-000000000002';
    v_tch_1 uuid := 'f1111111-0000-0000-0000-000000000001';
    v_tch_2 uuid := 'f1111111-0000-0000-0000-000000000002';
    v_grd_1 uuid := 'e1111111-0000-0000-0000-000000000001';
    v_stu_1 uuid := '81111111-0000-0000-0000-000000000001';

    v_cs_jss2a_mth uuid := 'a1111111-0000-0000-0000-000000000003';
    v_cs_jss2b_eng uuid := 'a1111111-0000-0000-0000-000000000004';
    v_ta_teacher_a uuid := 'e1000000-0000-0000-0000-000000000001';
    v_ta_teacher_b uuid := 'e1000000-0000-0000-0000-000000000002';
begin
    -- Static bcrypt hash for "Password123!"
    v_password_hash := '$2a$06$.ceBkpf65ILL3oYvF/.gAu5onvX1Ls/OybpzRNPetGvjeqQKMa3Ny';

    -- 1. CREATE SCHOOL B: KADUNA ACADEMY FIRST
    insert into public.schools (id, name, code, address, phone, email, status)
    values (v_school_b, 'Kaduna Academy', 'KAD-ACADEMY', '10 Independence Way, Kaduna', '+234 802 000 0002', 'admin@kaduna.edu.ng', 'ACTIVE')
    on conflict (id) do nothing;

    insert into public.school_settings (school_id)
    values (v_school_b)
    on conflict (school_id) do nothing;

    insert into public.academic_sessions (id, school_id, name, start_date, end_date, is_current, status)
    values (v_b_session, v_school_b, '2026/2027 Academic Session', '2026-09-01', '2027-07-20', true, 'OPEN')
    on conflict (id) do nothing;

    insert into public.terms (id, school_id, academic_session_id, name, sequence_no, start_date, end_date, is_current, status)
    values (v_b_term, v_school_b, v_b_session, 'First Term', 1, '2026-09-08', '2026-12-15', true, 'OPEN')
    on conflict (id) do nothing;

    insert into public.classes (id, school_id, name, level_order)
    values (v_b_class, v_school_b, 'JSS 1', 1)
    on conflict (id) do nothing;

    insert into public.class_sections (id, school_id, class_id, name, arm, capacity)
    values (v_b_section, v_school_b, v_b_class, 'JSS 1A', 'A', 35)
    on conflict (id) do nothing;

    insert into public.students (id, school_id, admission_number, first_name, last_name, date_of_birth, gender, status)
    values (v_b_student, v_school_b, 'KAD/2026/001', 'Ibrahim', 'Sani', '2014-04-12', 'Male', 'ACTIVE')
    on conflict (id) do nothing;

    insert into public.student_enrollments (id, school_id, student_id, academic_session_id, class_section_id, status)
    values (v_b_enrollment, v_school_b, v_b_student, v_b_session, v_b_section, 'ACTIVE')
    on conflict (id) do nothing;

    insert into public.subjects (id, school_id, code, name)
    values (v_b_subject, v_school_b, 'MTH', 'Mathematics')
    on conflict (id) do nothing;

    insert into public.class_subjects (id, school_id, class_section_id, subject_id)
    values (v_b_class_sub, v_school_b, v_b_section, v_b_subject)
    on conflict (id) do nothing;

    insert into public.assessment_schemes (id, school_id, name, academic_session_id, term_id, total_marks, status)
    values (v_b_scheme, v_school_b, 'School B Standard Scheme', v_b_session, v_b_term, 100, 'ACTIVE')
    on conflict (id) do nothing;

    insert into public.assessment_components (id, assessment_scheme_id, name, max_score, weight, sequence_no)
    values (v_b_comp, v_b_scheme, 'CA 1', 20.00, 1.0, 1)
    on conflict (id) do nothing;

    insert into public.teachers (id, school_id, staff_number, qualification, phone, status)
    values (v_b_teacher, v_school_b, 'KAD/TCH/001', 'B.Sc Math', '+234 802 111 2233', 'ACTIVE')
    on conflict (id) do nothing;

    insert into public.teacher_assignments (id, school_id, teacher_id, class_subject_id, academic_session_id, term_id)
    values (v_b_assign, v_school_b, v_b_teacher, v_b_class_sub, v_b_session, v_b_term)
    on conflict (id) do nothing;

    insert into public.scores (school_id, student_enrollment_id, teacher_assignment_id, assessment_component_id, score, status)
    values (v_school_b, v_b_enrollment, v_b_assign, v_b_comp, 18.00, 'VERIFIED')
    on conflict (student_enrollment_id, assessment_component_id, teacher_assignment_id) do nothing;

    -- 2. PROVISION TEST USERS INTO auth.users
    insert into auth.users (
        id, instance_id, aud, role, email, encrypted_password,
        email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at
    )
    values
        (v_u_admin, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@school.demo', v_password_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"GISS Administrator","role":"SCHOOL_ADMIN","school_id":"00000000-0000-0000-0000-000000000001"}', now(), now()),
        (v_u_principal, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'principal@school.demo', v_password_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Dr. Aisha Garba","role":"PRINCIPAL","school_id":"00000000-0000-0000-0000-000000000001"}', now(), now()),
        (v_u_exam, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'exam@school.demo', v_password_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Malam Kabir Hassan","role":"EXAM_OFFICER","school_id":"00000000-0000-0000-0000-000000000001"}', now(), now()),
        (v_u_teacher_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'teacher@school.demo', v_password_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Mr. Samuel Okon (Teacher A)","role":"TEACHER","staff_number":"GISS/TCH/001","school_id":"00000000-0000-0000-0000-000000000001"}', now(), now()),
        (v_u_teacher_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'teacher.b@school.demo', v_password_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Mrs. Fatima Dahiru (Teacher B)","role":"TEACHER","staff_number":"GISS/TCH/002","school_id":"00000000-0000-0000-0000-000000000001"}', now(), now()),
        (v_u_form_master, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'formmaster@school.demo', v_password_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Mrs. Ngozi Eze (Form Master JSS 2A)","role":"FORM_MASTER","school_id":"00000000-0000-0000-0000-000000000001"}', now(), now()),
        (v_u_bursar, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bursar@school.demo', v_password_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Mr. Danladi Yakubu","role":"ACCOUNTANT","school_id":"00000000-0000-0000-0000-000000000001"}', now(), now()),
        (v_u_librarian, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'librarian@school.demo', v_password_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Hajiya Maryam Aliyu","role":"LIBRARIAN","school_id":"00000000-0000-0000-0000-000000000001"}', now(), now()),
        (v_u_parent, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'parent@school.demo', v_password_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Alhaji Bello Umar","role":"PARENT","phone":"+234 803 987 6543","school_id":"00000000-0000-0000-0000-000000000001"}', now(), now()),
        (v_u_student, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'student@school.demo', v_password_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Ahmad Bello","role":"STUDENT","admission_number":"GISS/2026/001","school_id":"00000000-0000-0000-0000-000000000001"}', now(), now()),
        (v_u_school_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'schoolb.user@school.demo', v_password_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Kaduna Admin","role":"SCHOOL_ADMIN","school_id":"00000000-0000-0000-0000-000000000002"}', now(), now())
    on conflict (id) do update set
        encrypted_password = excluded.encrypted_password,
        raw_user_meta_data = excluded.raw_user_meta_data;

    -- 3. SCHOOL A: JSS 2B SECTION & ASSIGNMENTS FOR TEACHER A & TEACHER B
    insert into public.class_sections (id, school_id, class_id, name, arm, capacity, form_master_id)
    values (v_jss2b_id, v_school_a, v_jss2_id, 'JSS 2B', 'B', 40, null)
    on conflict (id) do nothing;

    -- Update JSS 2A form master to v_u_form_master
    update public.class_sections
    set form_master_id = v_u_form_master
    where id = v_jss2a_id;

    -- Class subjects in JSS 2A & 2B
    insert into public.class_subjects (id, school_id, class_section_id, subject_id, is_compulsory)
    values
        (v_cs_jss2a_mth, v_school_a, v_jss2a_id, v_sub_mth, true),
        (v_cs_jss2b_eng, v_school_a, v_jss2b_id, v_sub_eng, true)
    on conflict (id) do nothing;

    -- Update Teacher 1 & Teacher 2 user_ids
    update public.teachers set user_id = v_u_teacher_a where id = v_tch_1;
    update public.teachers set user_id = v_u_teacher_b where id = v_tch_2;

    -- Teacher assignments:
    -- Teacher A -> JSS 2A Mathematics
    insert into public.teacher_assignments (id, school_id, teacher_id, class_subject_id, academic_session_id, term_id)
    values (v_ta_teacher_a, v_school_a, v_tch_1, v_cs_jss2a_mth, v_session_id, v_term_id)
    on conflict (id) do nothing;

    -- Teacher B -> JSS 2B English Language
    insert into public.teacher_assignments (id, school_id, teacher_id, class_subject_id, academic_session_id, term_id)
    values (v_ta_teacher_b, v_school_a, v_tch_2, v_cs_jss2b_eng, v_session_id, v_term_id)
    on conflict (id) do nothing;

    -- Link Ahmad Bello to v_u_student
    update public.students
    set user_id = v_u_student
    where admission_number = 'GISS/2026/001';

    -- Link Guardian to v_u_parent
    update public.guardians
    set user_id = v_u_parent
    where id = v_grd_1;

    -- Link School B user to School B
    insert into public.school_memberships (user_id, school_id, role, status)
    values (v_u_school_b, v_school_b, 'SCHOOL_ADMIN', 'ACTIVE')
    on conflict (school_id, user_id, role) do update set status = 'ACTIVE';

end;
$$;
