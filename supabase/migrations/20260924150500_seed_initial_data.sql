-- ==============================================================================
-- MIGRATION 6: SEED DATA (GOMBE INTERNATIONAL SECONDARY SCHOOL)
-- ==============================================================================

do $$
declare
    v_school_id uuid := '00000000-0000-0000-0000-000000000001';
    v_session_id uuid := '11111111-1111-1111-1111-111111111111';
    v_term_id uuid := '22222222-2222-2222-2222-222222222222';
    v_scheme_id uuid := '33333333-3333-3333-3333-333333333333';
    v_scale_id uuid := '44444444-4444-4444-4444-444444444444';

    -- Class IDs (Valid hex 0-9, a-f)
    v_jss1_id uuid := 'c1111111-0000-0000-0000-000000000001';
    v_jss2_id uuid := 'c1111111-0000-0000-0000-000000000002';
    v_jss3_id uuid := 'c1111111-0000-0000-0000-000000000003';
    v_ss1_id  uuid := 'c1111111-0000-0000-0000-000000000004';
    v_ss2_id  uuid := 'c1111111-0000-0000-0000-000000000005';
    v_ss3_id  uuid := 'c1111111-0000-0000-0000-000000000006';

    -- Section IDs (Valid hex 0-9, a-f)
    v_jss1a_id uuid := 'd1111111-0000-0000-0000-000000000001';
    v_jss1b_id uuid := 'd1111111-0000-0000-0000-000000000002';
    v_jss2a_id uuid := 'd1111111-0000-0000-0000-000000000003';

    -- Subject IDs (Valid hex 0-9, a-f)
    v_sub_mth uuid := 'b1111111-0000-0000-0000-000000000001';
    v_sub_eng uuid := 'b1111111-0000-0000-0000-000000000002';
    v_sub_bsc uuid := 'b1111111-0000-0000-0000-000000000003';
    v_sub_civ uuid := 'b1111111-0000-0000-0000-000000000004';

    -- Teacher IDs (Valid hex 0-9, a-f)
    v_tch_1 uuid := 'f1111111-0000-0000-0000-000000000001';
    v_tch_2 uuid := 'f1111111-0000-0000-0000-000000000002';

    -- Guardian & Student IDs (Valid hex 0-9, a-f)
    v_grd_1 uuid := 'e1111111-0000-0000-0000-000000000001';
    v_stu_1 uuid := '81111111-0000-0000-0000-000000000001';
    v_stu_2 uuid := '81111111-0000-0000-0000-000000000002';
    v_enr_1 uuid := '91111111-0000-0000-0000-000000000001';
    v_enr_2 uuid := '91111111-0000-0000-0000-000000000002';

    -- Class Subject & Assignment IDs (Valid hex 0-9, a-f)
    v_cs_mth uuid := 'a1111111-0000-0000-0000-000000000001';
    v_cs_eng uuid := 'a1111111-0000-0000-0000-000000000002';
begin
    -- 1. Insert School
    insert into public.schools (id, name, code, address, phone, email, website_url, timezone, status)
    values (
        v_school_id,
        'Gombe International Secondary School',
        'GISS',
        'Plot 14 Commercial Area, Gombe, Gombe State, Nigeria',
        '+234 803 123 4567',
        'info@giss.edu.ng',
        'https://giss.edu.ng',
        'Africa/Lagos',
        'ACTIVE'
    ) on conflict (id) do nothing;

    -- 2. Insert Academic Session
    insert into public.academic_sessions (id, school_id, name, start_date, end_date, is_current, status)
    values (
        v_session_id,
        v_school_id,
        '2026/2027',
        '2026-09-01',
        '2027-07-20',
        true,
        'OPEN'
    ) on conflict (id) do nothing;

    -- 3. Insert Term
    insert into public.terms (id, school_id, academic_session_id, name, sequence_no, start_date, end_date, is_current, status)
    values (
        v_term_id,
        v_school_id,
        v_session_id,
        'First Term',
        1,
        '2026-09-01',
        '2026-12-18',
        true,
        'OPEN'
    ) on conflict (id) do nothing;

    -- 4. Insert School Settings
    insert into public.school_settings (school_id, current_session_id, current_term_id)
    values (v_school_id, v_session_id, v_term_id)
    on conflict (school_id) do update set
        current_session_id = v_session_id,
        current_term_id = v_term_id;

    -- 5. Insert Grading Scale
    insert into public.grading_scales (id, school_id, name, is_default)
    values (v_scale_id, v_school_id, 'Standard Secondary Grading Scale', true)
    on conflict (id) do nothing;

    insert into public.grading_scale_items (grading_scale_id, grade, min_score, max_score, remark)
    values
        (v_scale_id, 'A', 70.00, 100.00, 'Excellent'),
        (v_scale_id, 'B', 60.00, 69.99, 'Very Good'),
        (v_scale_id, 'C', 50.00, 59.99, 'Good'),
        (v_scale_id, 'D', 45.00, 49.99, 'Fair'),
        (v_scale_id, 'E', 40.00, 44.99, 'Pass'),
        (v_scale_id, 'F', 0.00, 39.99, 'Fail')
    on conflict (grading_scale_id, grade) do nothing;

    -- 6. Insert Classes
    insert into public.classes (id, school_id, name, level_order)
    values
        (v_jss1_id, v_school_id, 'JSS 1', 1),
        (v_jss2_id, v_school_id, 'JSS 2', 2),
        (v_jss3_id, v_school_id, 'JSS 3', 3),
        (v_ss1_id,  v_school_id, 'SS 1',  4),
        (v_ss2_id,  v_school_id, 'SS 2',  5),
        (v_ss3_id,  v_school_id, 'SS 3',  6)
    on conflict (id) do nothing;

    -- 7. Insert Class Sections
    insert into public.class_sections (id, school_id, class_id, name, arm, capacity)
    values
        (v_jss1a_id, v_school_id, v_jss1_id, 'JSS 1A', 'A', 40),
        (v_jss1b_id, v_school_id, v_jss1_id, 'JSS 1B', 'B', 40),
        (v_jss2a_id, v_school_id, v_jss2_id, 'JSS 2A', 'A', 40)
    on conflict (id) do nothing;

    -- 8. Insert Subjects
    insert into public.subjects (id, school_id, code, name, description, status)
    values
        (v_sub_mth, v_school_id, 'MTH', 'Mathematics', 'General Core Mathematics', 'ACTIVE'),
        (v_sub_eng, v_school_id, 'ENG', 'English Language', 'Core Grammar, Lexis & Composition', 'ACTIVE'),
        (v_sub_bsc, v_school_id, 'BSC', 'Basic Science', 'Integrated Natural Science for Junior Secondary', 'ACTIVE'),
        (v_sub_civ, v_school_id, 'CIV', 'Civic Education', 'Citizenship and Social Values', 'ACTIVE')
    on conflict (id) do nothing;

    -- 9. Insert Class Subjects
    insert into public.class_subjects (id, school_id, class_section_id, subject_id, is_compulsory, counts_for_overall, counts_for_position)
    values
        (v_cs_mth, v_school_id, v_jss1a_id, v_sub_mth, true, true, true),
        (v_cs_eng, v_school_id, v_jss1a_id, v_sub_eng, true, true, true)
    on conflict (id) do nothing;

    -- 10. Insert Assessment Scheme & Components
    insert into public.assessment_schemes (id, school_id, name, academic_session_id, term_id, total_marks, status)
    values (v_scheme_id, v_school_id, 'Standard Secondary 100-Mark Scheme', v_session_id, v_term_id, 100, 'ACTIVE')
    on conflict (id) do nothing;

    insert into public.assessment_components (assessment_scheme_id, name, max_score, weight, sequence_no, is_exam)
    values
        (v_scheme_id, 'CA 1', 10.00, 1.0, 1, false),
        (v_scheme_id, 'CA 2', 10.00, 1.0, 2, false),
        (v_scheme_id, 'Assignment', 10.00, 1.0, 3, false),
        (v_scheme_id, 'Examination', 70.00, 1.0, 4, true)
    on conflict (assessment_scheme_id, name) do nothing;

    -- 11. Insert Teachers
    insert into public.teachers (id, school_id, staff_number, qualification, phone, employment_date, status)
    values
        (v_tch_1, v_school_id, 'GISS/TCH/001', 'B.Sc (Ed) Mathematics', '+234 803 234 5678', '2026-09-01', 'ACTIVE'),
        (v_tch_2, v_school_id, 'GISS/TCH/002', 'B.A (Ed) English', '+234 803 345 6789', '2026-09-01', 'ACTIVE')
    on conflict (id) do nothing;

    -- 12. Insert Teacher Assignments
    insert into public.teacher_assignments (school_id, teacher_id, class_subject_id, academic_session_id, term_id, is_primary_teacher)
    values
        (v_school_id, v_tch_1, v_cs_mth, v_session_id, v_term_id, true),
        (v_school_id, v_tch_2, v_cs_eng, v_session_id, v_term_id, true)
    on conflict (teacher_id, class_subject_id, term_id) do nothing;

    -- 13. Insert Guardian & Students
    insert into public.guardians (id, school_id, full_name, phone, email, address, relationship)
    values (v_grd_1, v_school_id, 'Alhaji Usman Garba', '+234 802 111 2233', 'usman.garba@mail.demo', 'Federal Low Cost, Gombe', 'Father')
    on conflict (id) do nothing;

    insert into public.students (id, school_id, admission_number, first_name, last_name, gender, date_of_birth, admission_date, status)
    values
        (v_stu_1, v_school_id, 'GISS/2026/1001', 'Fatima', 'Usman', 'Female', '2013-05-14', '2026-09-01', 'ACTIVE'),
        (v_stu_2, v_school_id, 'GISS/2026/1002', 'Abubakar', 'Usman', 'Male', '2014-08-22', '2026-09-01', 'ACTIVE')
    on conflict (id) do nothing;

    insert into public.student_guardians (student_id, guardian_id, is_primary, receives_notifications)
    values
        (v_stu_1, v_grd_1, true, true),
        (v_stu_2, v_grd_1, true, true)
    on conflict (student_id, guardian_id) do nothing;

    -- 14. Enroll Students into JSS 1A
    insert into public.student_enrollments (id, school_id, student_id, academic_session_id, class_section_id, roll_number, status)
    values
        (v_enr_1, v_school_id, v_stu_1, v_session_id, v_jss1a_id, '01', 'ACTIVE'),
        (v_enr_2, v_school_id, v_stu_2, v_session_id, v_jss1a_id, '02', 'ACTIVE')
    on conflict (id) do nothing;
end $$;
