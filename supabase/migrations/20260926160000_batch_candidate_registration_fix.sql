-- ==============================================================================
-- MIGRATION: BATCH CANDIDATE REGISTRATION AND INTEGRITY TRIGGER ENHANCEMENT
-- Date: 2026-09-26 16:00:00
-- ==============================================================================

-- 1. Refined Candidate Integrity Trigger: Handles both student_enrollment_id and student_id
CREATE OR REPLACE FUNCTION public.check_exam_candidate_integrity()
RETURNS TRIGGER AS $$
DECLARE
    v_exam_school_id UUID;
    v_enr_school_id UUID;
    v_student_school_id UUID;
    v_resolved_student_id UUID;
BEGIN
    SELECT school_id INTO v_exam_school_id FROM public.examinations WHERE id = NEW.exam_id;
    IF v_exam_school_id IS NULL THEN
        RAISE EXCEPTION 'Examination % not found', NEW.exam_id;
    END IF;

    IF NEW.student_enrollment_id IS NOT NULL THEN
        SELECT school_id, student_id INTO v_enr_school_id, v_resolved_student_id
        FROM public.student_enrollments
        WHERE id = NEW.student_enrollment_id;

        IF v_enr_school_id IS NULL OR v_enr_school_id <> v_exam_school_id THEN
            RAISE EXCEPTION 'Cross-tenant violation: Student enrollment does not belong to examination school %', v_exam_school_id;
        END IF;

        IF NEW.student_id IS NULL THEN
            NEW.student_id := v_resolved_student_id;
        END IF;
    ELSIF NEW.student_id IS NOT NULL THEN
        SELECT school_id INTO v_student_school_id
        FROM public.students
        WHERE id = NEW.student_id;

        IF v_student_school_id IS NULL OR v_student_school_id <> v_exam_school_id THEN
            RAISE EXCEPTION 'Cross-tenant violation: Student does not belong to examination school %', v_exam_school_id;
        END IF;
    ELSE
        RAISE EXCEPTION 'Candidate must have either student_enrollment_id or student_id';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Enhanced Atomic batch_register_exam_candidates RPC
CREATE OR REPLACE FUNCTION public.batch_register_exam_candidates(
    p_exam_id UUID,
    p_desk_prefix TEXT DEFAULT 'DESK'
)
RETURNS INT AS $$
DECLARE
    v_exam RECORD;
    v_count INT := 0;
    v_next_desk INT := 1;
BEGIN
    SELECT * INTO v_exam FROM public.examinations WHERE id = p_exam_id;
    IF v_exam.id IS NULL THEN
        RAISE EXCEPTION 'Examination % not found', p_exam_id;
    END IF;

    -- Find current max desk number index for prefix
    SELECT COALESCE(MAX(NULLIF(regexp_replace(desk_number, '^.*-', ''), '')::INT), 0) + 1
    INTO v_next_desk
    FROM public.exam_candidates
    WHERE exam_id = p_exam_id;

    IF v_next_desk IS NULL THEN
        v_next_desk := 1;
    END IF;

    WITH inserted AS (
        INSERT INTO public.exam_candidates (
            exam_id,
            student_enrollment_id,
            student_id,
            desk_number,
            eligibility_status,
            attendance_status
        )
        SELECT
            p_exam_id,
            se.id,
            se.student_id,
            p_desk_prefix || '-' || LPAD((v_next_desk + row_number() over (ORDER BY se.student_id) - 1)::TEXT, 2, '0'),
            'ELIGIBLE',
            'PENDING'
        FROM public.student_enrollments se
        WHERE se.class_section_id = v_exam.class_section_id
          AND se.status = 'ACTIVE'
          AND se.school_id = v_exam.school_id
          AND NOT EXISTS (
              SELECT 1 FROM public.exam_candidates ec
              WHERE ec.exam_id = p_exam_id AND (ec.student_enrollment_id = se.id OR ec.student_id = se.student_id)
          )
        RETURNING id
    )
    SELECT COUNT(*) INTO v_count FROM inserted;

    RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
