-- ==============================================================================
-- MIGRATION: EXAMINATION MODULE ENHANCEMENTS & MULTI-TENANT CONSTRAINTS
-- Date: 2026-09-26 15:00:00
-- Description:
-- 1. Create examination_sessions table for lifecycle management
-- 2. Enhance examinations (papers) with paper_code, max_marks, duration, venue_name, notes, created_by
-- 3. Enhance exam_invigilators with assigned_time and status
-- 4. Enhance exam_candidates with student_id, eligibility_status, attendance_status, notes, assessment_component_id
-- 5. Add conflict prevention database triggers (venue collisions, invigilator double-booking, class section overlap, invalid times, cross-tenant isolation)
-- 6. Add stored procedures: validate_exam_conflicts, batch_register_exam_candidates, record_exam_candidate_attendance, transition_exam_session_status
-- 7. Add comprehensive multi-tenant RLS policies for examination_sessions, examinations, exam_invigilators, exam_candidates, exam_attendance, exam_venues
-- ==============================================================================

-- 1. EXAMINATION SESSIONS TABLE
CREATE TABLE IF NOT EXISTS public.examination_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    academic_session_id UUID NOT NULL REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
    academic_term_id UUID REFERENCES public.terms(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    examination_type TEXT NOT NULL DEFAULT 'FINAL' CHECK (examination_type IN ('MID_TERM', 'FINAL', 'MOCK', 'ENTRANCE', 'NATIONAL', 'SPECIAL')),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'PUBLISHED', 'LOCKED')),
    description TEXT,
    created_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_exam_session_dates CHECK (end_date >= start_date)
);

-- 2. ENHANCE EXAMINATIONS (PAPERS) TABLE
ALTER TABLE public.examinations ADD COLUMN IF NOT EXISTS examination_session_id UUID REFERENCES public.examination_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.examinations ADD COLUMN IF NOT EXISTS paper_code TEXT;
ALTER TABLE public.examinations ADD COLUMN IF NOT EXISTS max_marks NUMERIC(5, 2) NOT NULL DEFAULT 60.0 CHECK (max_marks > 0);
ALTER TABLE public.examinations ADD COLUMN IF NOT EXISTS duration_minutes INT NOT NULL DEFAULT 120 CHECK (duration_minutes > 0);
ALTER TABLE public.examinations ADD COLUMN IF NOT EXISTS venue_name TEXT;
ALTER TABLE public.examinations ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.examinations ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.profiles(id);

ALTER TABLE public.examinations DROP CONSTRAINT IF EXISTS examinations_status_check;
ALTER TABLE public.examinations ADD CONSTRAINT examinations_status_check CHECK (status IN ('DRAFT', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'PUBLISHED', 'LOCKED', 'CANCELLED'));

-- 3. ENHANCE EXAM INVIGILATORS TABLE
ALTER TABLE public.exam_invigilators ADD COLUMN IF NOT EXISTS assigned_time TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE public.exam_invigilators ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ASSIGNED' CHECK (status IN ('ASSIGNED', 'CONFIRMED', 'REPLACED', 'CANCELLED'));

-- 4. ENHANCE EXAM CANDIDATES TABLE
ALTER TABLE public.exam_candidates ADD COLUMN IF NOT EXISTS student_id UUID REFERENCES public.students(id) ON DELETE CASCADE;
ALTER TABLE public.exam_candidates ADD COLUMN IF NOT EXISTS eligibility_status TEXT NOT NULL DEFAULT 'ELIGIBLE' CHECK (eligibility_status IN ('ELIGIBLE', 'INELIGIBLE', 'EXEMPT'));
ALTER TABLE public.exam_candidates ADD COLUMN IF NOT EXISTS attendance_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (attendance_status IN ('PENDING', 'PRESENT', 'ABSENT', 'EXEMPT', 'MALPRACTICE'));
ALTER TABLE public.exam_candidates ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.exam_candidates ADD COLUMN IF NOT EXISTS assessment_component_id UUID REFERENCES public.assessment_components(id) ON DELETE SET NULL;

-- Backfill student_id on exam_candidates from student_enrollments if missing
UPDATE public.exam_candidates ec
SET student_id = se.student_id
FROM public.student_enrollments se
WHERE ec.student_enrollment_id = se.id AND ec.student_id IS NULL;

-- 5. PERFORMANCE INDEXES
CREATE INDEX IF NOT EXISTS idx_exam_sessions_school ON public.examination_sessions(school_id, academic_session_id, academic_term_id);
CREATE INDEX IF NOT EXISTS idx_examinations_session ON public.examinations(examination_session_id);
CREATE INDEX IF NOT EXISTS idx_examinations_school_date ON public.examinations(school_id, exam_date, start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_examinations_section_date ON public.examinations(class_section_id, exam_date);
CREATE INDEX IF NOT EXISTS idx_exam_invigilators_teacher ON public.exam_invigilators(teacher_id, status);
CREATE INDEX IF NOT EXISTS idx_exam_candidates_exam ON public.exam_candidates(exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_candidates_student ON public.exam_candidates(student_id);

-- 6. DATABASE CONFLICT TRIGGER: EXAMINATIONS (PAPERS)
CREATE OR REPLACE FUNCTION public.check_exam_paper_conflicts()
RETURNS TRIGGER AS $$
DECLARE
    v_conflicting_id UUID;
    v_venue_label TEXT;
    v_sec_school_id UUID;
    v_sub_school_id UUID;
    v_sess_school_id UUID;
    v_room_school_id UUID;
BEGIN
    -- 1. Check time ordering
    IF NEW.end_time <= NEW.start_time THEN
        RAISE EXCEPTION 'Invalid examination time: end_time (%) must be after start_time (%)', NEW.end_time, NEW.start_time;
    END IF;

    -- 2. Tenant verification for foreign keys
    SELECT school_id INTO v_sec_school_id FROM public.class_sections WHERE id = NEW.class_section_id;
    IF v_sec_school_id IS NULL OR v_sec_school_id <> NEW.school_id THEN
        RAISE EXCEPTION 'Cross-tenant violation: Class section does not belong to school %', NEW.school_id;
    END IF;

    SELECT school_id INTO v_sub_school_id FROM public.subjects WHERE id = NEW.subject_id;
    IF v_sub_school_id IS NULL OR v_sub_school_id <> NEW.school_id THEN
        RAISE EXCEPTION 'Cross-tenant violation: Subject does not belong to school %', NEW.school_id;
    END IF;

    SELECT school_id INTO v_sess_school_id FROM public.academic_sessions WHERE id = NEW.academic_session_id;
    IF v_sess_school_id IS NULL OR v_sess_school_id <> NEW.school_id THEN
        RAISE EXCEPTION 'Cross-tenant violation: Academic session does not belong to school %', NEW.school_id;
    END IF;

    IF NEW.room_id IS NOT NULL THEN
        SELECT school_id INTO v_room_school_id FROM public.rooms WHERE id = NEW.room_id;
        IF v_room_school_id IS NULL OR v_room_school_id <> NEW.school_id THEN
            RAISE EXCEPTION 'Cross-tenant violation: Room does not belong to school %', NEW.school_id;
        END IF;
    END IF;

    -- 3. Collision checks only apply to non-CANCELLED exams
    IF NEW.status <> 'CANCELLED' THEN
        -- Check class section collision: class section cannot have two exams at overlapping times on same date
        SELECT id INTO v_conflicting_id
        FROM public.examinations
        WHERE school_id = NEW.school_id
          AND class_section_id = NEW.class_section_id
          AND exam_date = NEW.exam_date
          AND status <> 'CANCELLED'
          AND (NEW.id IS NULL OR id <> NEW.id)
          AND (NEW.start_time < end_time AND NEW.end_time > start_time)
        LIMIT 1;

        IF v_conflicting_id IS NOT NULL THEN
            RAISE EXCEPTION 'Class section conflict: Class section already has an examination scheduled during this time window.';
        END IF;

        -- Check structured room conflict
        IF NEW.room_id IS NOT NULL THEN
            SELECT id INTO v_conflicting_id
            FROM public.examinations
            WHERE school_id = NEW.school_id
              AND room_id = NEW.room_id
              AND exam_date = NEW.exam_date
              AND status <> 'CANCELLED'
              AND (NEW.id IS NULL OR id <> NEW.id)
              AND (NEW.start_time < end_time AND NEW.end_time > start_time)
            LIMIT 1;

            IF v_conflicting_id IS NOT NULL THEN
                RAISE EXCEPTION 'Venue conflict: Room is already booked for another examination during this time window.';
            END IF;
        END IF;

        -- Check custom venue_name conflict (case-insensitive)
        IF NEW.venue_name IS NOT NULL AND TRIM(NEW.venue_name) <> '' THEN
            v_venue_label := LOWER(TRIM(NEW.venue_name));
            SELECT id INTO v_conflicting_id
            FROM public.examinations
            WHERE school_id = NEW.school_id
              AND venue_name IS NOT NULL
              AND LOWER(TRIM(venue_name)) = v_venue_label
              AND exam_date = NEW.exam_date
              AND status <> 'CANCELLED'
              AND (NEW.id IS NULL OR id <> NEW.id)
              AND (NEW.start_time < end_time AND NEW.end_time > start_time)
            LIMIT 1;

            IF v_conflicting_id IS NOT NULL THEN
                RAISE EXCEPTION 'Venue conflict: Venue "%" is already occupied during this time window.', NEW.venue_name;
            END IF;
        END IF;
    END IF;

    NEW.updated_at := now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_check_exam_paper_conflicts ON public.examinations;
CREATE TRIGGER trg_check_exam_paper_conflicts
    BEFORE INSERT OR UPDATE ON public.examinations
    FOR EACH ROW
    EXECUTE FUNCTION public.check_exam_paper_conflicts();

-- 7. DATABASE CONFLICT TRIGGER: INVIGILATORS
CREATE OR REPLACE FUNCTION public.check_exam_invigilator_conflicts()
RETURNS TRIGGER AS $$
DECLARE
    v_exam_school_id UUID;
    v_exam_date DATE;
    v_start_time TIME;
    v_end_time TIME;
    v_exam_status TEXT;
    v_teacher_school_id UUID;
    v_conflicting_id UUID;
BEGIN
    -- Fetch exam details
    SELECT school_id, exam_date, start_time, end_time, status
    INTO v_exam_school_id, v_exam_date, v_start_time, v_end_time, v_exam_status
    FROM public.examinations
    WHERE id = NEW.exam_id;

    IF v_exam_school_id IS NULL THEN
        RAISE EXCEPTION 'Examination % not found', NEW.exam_id;
    END IF;

    -- Verify teacher tenant
    SELECT school_id INTO v_teacher_school_id FROM public.teachers WHERE id = NEW.teacher_id;
    IF v_teacher_school_id IS NULL OR v_teacher_school_id <> v_exam_school_id THEN
        RAISE EXCEPTION 'Cross-tenant violation: Teacher does not belong to examination school %', v_exam_school_id;
    END IF;

    -- Check overlap if active
    IF NEW.status <> 'CANCELLED' AND v_exam_status <> 'CANCELLED' THEN
        SELECT ei.id INTO v_conflicting_id
        FROM public.exam_invigilators ei
        JOIN public.examinations e ON e.id = ei.exam_id
        WHERE ei.teacher_id = NEW.teacher_id
          AND ei.status <> 'CANCELLED'
          AND e.status <> 'CANCELLED'
          AND e.exam_date = v_exam_date
          AND (NEW.id IS NULL OR ei.id <> NEW.id)
          AND (v_start_time < e.end_time AND v_end_time > e.start_time)
        LIMIT 1;

        IF v_conflicting_id IS NOT NULL THEN
            RAISE EXCEPTION 'Invigilator conflict: Teacher is already assigned to another examination during this time window.';
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_check_exam_invigilator_conflicts ON public.exam_invigilators;
CREATE TRIGGER trg_check_exam_invigilator_conflicts
    BEFORE INSERT OR UPDATE ON public.exam_invigilators
    FOR EACH ROW
    EXECUTE FUNCTION public.check_exam_invigilator_conflicts();

-- 8. DATABASE INTEGRITY TRIGGER: CANDIDATES
CREATE OR REPLACE FUNCTION public.check_exam_candidate_integrity()
RETURNS TRIGGER AS $$
DECLARE
    v_exam_school_id UUID;
    v_enr_school_id UUID;
    v_student_id UUID;
BEGIN
    SELECT school_id INTO v_exam_school_id FROM public.examinations WHERE id = NEW.exam_id;
    SELECT school_id, student_id INTO v_enr_school_id, v_student_id FROM public.student_enrollments WHERE id = NEW.student_enrollment_id;

    IF v_exam_school_id IS NULL THEN
        RAISE EXCEPTION 'Examination % not found', NEW.exam_id;
    END IF;

    IF v_enr_school_id IS NULL OR v_enr_school_id <> v_exam_school_id THEN
        RAISE EXCEPTION 'Cross-tenant violation: Student enrollment does not belong to examination school %', v_exam_school_id;
    END IF;

    IF NEW.student_id IS NULL THEN
        NEW.student_id := v_student_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_check_exam_candidate_integrity ON public.exam_candidates;
CREATE TRIGGER trg_check_exam_candidate_integrity
    BEFORE INSERT OR UPDATE ON public.exam_candidates
    FOR EACH ROW
    EXECUTE FUNCTION public.check_exam_candidate_integrity();

-- 9. PRE-VALIDATION RPC (NON-THROWING)
CREATE OR REPLACE FUNCTION public.validate_exam_conflicts(
    p_school_id UUID,
    p_exam_date DATE,
    p_start_time TIME,
    p_end_time TIME,
    p_class_section_id UUID,
    p_room_id UUID DEFAULT NULL,
    p_venue_name TEXT DEFAULT NULL,
    p_teacher_ids UUID[] DEFAULT NULL,
    p_exclude_exam_id UUID DEFAULT NULL
)
RETURNS TABLE (
    conflict_type TEXT,
    message TEXT,
    conflicting_id UUID
) AS $$
DECLARE
    v_tid UUID;
BEGIN
    -- Check time window
    IF p_end_time <= p_start_time THEN
        RETURN QUERY SELECT
            'time_inversion'::TEXT,
            'End time must be after start time'::TEXT,
            NULL::UUID;
    END IF;

    -- Check class section conflict
    RETURN QUERY
    SELECT
        'class_section'::TEXT,
        'Class section already has an examination scheduled during this time window.'::TEXT,
        e.id
    FROM public.examinations e
    WHERE e.school_id = p_school_id
      AND e.class_section_id = p_class_section_id
      AND e.exam_date = p_exam_date
      AND e.status <> 'CANCELLED'
      AND (p_exclude_exam_id IS NULL OR e.id <> p_exclude_exam_id)
      AND (p_start_time < e.end_time AND p_end_time > e.start_time)
    LIMIT 1;

    -- Check structured room conflict
    IF p_room_id IS NOT NULL THEN
        RETURN QUERY
        SELECT
            'room'::TEXT,
            'Room is already booked for another examination during this time window.'::TEXT,
            e.id
        FROM public.examinations e
        WHERE e.school_id = p_school_id
          AND e.room_id = p_room_id
          AND e.exam_date = p_exam_date
          AND e.status <> 'CANCELLED'
          AND (p_exclude_exam_id IS NULL OR e.id <> p_exclude_exam_id)
          AND (p_start_time < e.end_time AND p_end_time > e.start_time)
        LIMIT 1;
    END IF;

    -- Check venue_name conflict
    IF p_venue_name IS NOT NULL AND TRIM(p_venue_name) <> '' THEN
        RETURN QUERY
        SELECT
            'venue'::TEXT,
            ('Venue "' || p_venue_name || '" is already occupied during this time window.')::TEXT,
            e.id
        FROM public.examinations e
        WHERE e.school_id = p_school_id
          AND e.venue_name IS NOT NULL
          AND LOWER(TRIM(e.venue_name)) = LOWER(TRIM(p_venue_name))
          AND e.exam_date = p_exam_date
          AND e.status <> 'CANCELLED'
          AND (p_exclude_exam_id IS NULL OR e.id <> p_exclude_exam_id)
          AND (p_start_time < e.end_time AND p_end_time > e.start_time)
        LIMIT 1;
    END IF;

    -- Check teacher invigilator conflicts
    IF p_teacher_ids IS NOT NULL AND array_length(p_teacher_ids, 1) > 0 THEN
        FOREACH v_tid IN ARRAY p_teacher_ids LOOP
            RETURN QUERY
            SELECT
                'invigilator'::TEXT,
                ('Teacher is already assigned to another examination during this time window.')::TEXT,
                e.id
            FROM public.exam_invigilators ei
            JOIN public.examinations e ON e.id = ei.exam_id
            WHERE ei.teacher_id = v_tid
              AND ei.status <> 'CANCELLED'
              AND e.status <> 'CANCELLED'
              AND e.exam_date = p_exam_date
              AND (p_exclude_exam_id IS NULL OR e.id <> p_exclude_exam_id)
              AND (p_start_time < e.end_time AND p_end_time > e.start_time)
            LIMIT 1;
        END LOOP;
    END IF;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- 10. BATCH REGISTER EXAM CANDIDATES RPC
CREATE OR REPLACE FUNCTION public.batch_register_exam_candidates(
    p_exam_id UUID,
    p_desk_prefix TEXT DEFAULT 'DESK'
)
RETURNS INT AS $$
DECLARE
    v_exam RECORD;
    v_enr RECORD;
    v_count INT := 0;
    v_next_desk INT := 1;
    v_desk_label TEXT;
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

    FOR v_enr IN (
        SELECT se.id AS enrollment_id, se.student_id
        FROM public.student_enrollments se
        WHERE se.class_section_id = v_exam.class_section_id
          AND se.status = 'ACTIVE'
          AND NOT EXISTS (
              SELECT 1 FROM public.exam_candidates ec
              WHERE ec.exam_id = p_exam_id AND ec.student_enrollment_id = se.id
          )
        ORDER BY se.student_id
    ) LOOP
        v_desk_label := p_desk_prefix || '-' || LPAD(v_next_desk::TEXT, 2, '0');
        INSERT INTO public.exam_candidates (
            exam_id,
            student_enrollment_id,
            student_id,
            desk_number,
            eligibility_status,
            attendance_status
        ) VALUES (
            p_exam_id,
            v_enr.enrollment_id,
            v_enr.student_id,
            v_desk_label,
            'ELIGIBLE',
            'PENDING'
        );
        v_next_desk := v_next_desk + 1;
        v_count := v_count + 1;
    END LOOP;

    RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 11. RECORD CANDIDATE ATTENDANCE RPC
CREATE OR REPLACE FUNCTION public.record_exam_candidate_attendance(
    p_candidate_id UUID,
    p_status TEXT,
    p_notes TEXT DEFAULT NULL
)
RETURNS VOID AS $$
DECLARE
    v_cand RECORD;
    v_exam RECORD;
    v_is_invigilator BOOLEAN := false;
BEGIN
    SELECT * INTO v_cand FROM public.exam_candidates WHERE id = p_candidate_id;
    IF v_cand.id IS NULL THEN
        RAISE EXCEPTION 'Candidate % not found', p_candidate_id;
    END IF;

    SELECT * INTO v_exam FROM public.examinations WHERE id = v_cand.exam_id;

    -- Verify caller is admin/principal/exam_officer OR assigned invigilator
    IF NOT (public.is_school_admin(v_exam.school_id) OR public.has_school_role(v_exam.school_id, array['PRINCIPAL', 'EXAM_OFFICER'])) THEN
        SELECT EXISTS (
            SELECT 1 FROM public.exam_invigilators ei
            JOIN public.teachers t ON t.id = ei.teacher_id
            WHERE ei.exam_id = v_exam.id
              AND t.user_id = auth.uid()
              AND ei.status <> 'CANCELLED'
        ) INTO v_is_invigilator;

        IF NOT v_is_invigilator THEN
            RAISE EXCEPTION 'Unauthorized: Only administrators, exam officers, or assigned invigilators can record attendance.';
        END IF;
    END IF;

    -- Update exam_candidates attendance_status and notes
    UPDATE public.exam_candidates
    SET attendance_status = p_status,
        notes = COALESCE(p_notes, notes)
    WHERE id = p_candidate_id;

    -- Upsert into exam_attendance
    INSERT INTO public.exam_attendance (
        candidate_id,
        status,
        notes,
        recorded_by,
        recorded_at
    ) VALUES (
        p_candidate_id,
        p_status,
        p_notes,
        auth.uid(),
        now()
    )
    ON CONFLICT (candidate_id) DO UPDATE SET
        status = EXCLUDED.status,
        notes = EXCLUDED.notes,
        recorded_by = EXCLUDED.recorded_by,
        recorded_at = now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 12. STATUS TRANSITION RPC
CREATE OR REPLACE FUNCTION public.transition_exam_session_status(
    p_session_id UUID,
    p_new_status TEXT
)
RETURNS VOID AS $$
DECLARE
    v_sess RECORD;
BEGIN
    SELECT * INTO v_sess FROM public.examination_sessions WHERE id = p_session_id;
    IF v_sess.id IS NULL THEN
        RAISE EXCEPTION 'Examination session % not found', p_session_id;
    END IF;

    IF NOT (public.is_school_admin(v_sess.school_id) OR public.has_school_role(v_sess.school_id, array['PRINCIPAL', 'EXAM_OFFICER'])) THEN
        RAISE EXCEPTION 'Unauthorized: Only administrators, principals, or exam officers can change examination session status.';
    END IF;

    -- Update session status
    UPDATE public.examination_sessions
    SET status = p_new_status,
        updated_at = now()
    WHERE id = p_session_id;

    -- Propagate status to non-cancelled child papers
    UPDATE public.examinations
    SET status = p_new_status,
        updated_at = now()
    WHERE examination_session_id = p_session_id
      AND status <> 'CANCELLED';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 13. ROW LEVEL SECURITY POLICIES
ALTER TABLE public.examination_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.examinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_invigilators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_attendance ENABLE ROW LEVEL SECURITY;

-- Policy 1: examination_sessions read
DROP POLICY IF EXISTS "exam_sessions_read" ON public.examination_sessions;
CREATE POLICY "exam_sessions_read" ON public.examination_sessions
FOR SELECT USING (
    school_id IN (SELECT school_id FROM public.get_my_school_ids())
    AND (
        public.is_school_admin(school_id)
        OR public.has_school_role(school_id, array['PRINCIPAL', 'EXAM_OFFICER', 'TEACHER', 'FORM_MASTER'])
        OR status <> 'DRAFT'
    )
);

-- Policy 2: examination_sessions manage
DROP POLICY IF EXISTS "exam_sessions_manage" ON public.examination_sessions;
CREATE POLICY "exam_sessions_manage" ON public.examination_sessions
FOR ALL USING (
    public.is_school_admin(school_id)
    OR public.has_school_role(school_id, array['PRINCIPAL', 'EXAM_OFFICER'])
);

-- Policy 3: examinations (papers) read
DROP POLICY IF EXISTS "examinations_read" ON public.examinations;
CREATE POLICY "examinations_read" ON public.examinations
FOR SELECT USING (
    school_id IN (SELECT school_id FROM public.get_my_school_ids())
    AND (
        public.is_school_admin(school_id)
        OR public.has_school_role(school_id, array['PRINCIPAL', 'EXAM_OFFICER', 'TEACHER', 'FORM_MASTER'])
        OR (
            status <> 'DRAFT' AND EXISTS (
                SELECT 1 FROM public.student_enrollments se
                WHERE se.class_section_id = examinations.class_section_id
                  AND (public.is_student_user(se.student_id) OR public.is_parent_of_student(se.student_id))
            )
        )
    )
);

-- Policy 4: examinations (papers) manage
DROP POLICY IF EXISTS "examinations_manage" ON public.examinations;
CREATE POLICY "examinations_manage" ON public.examinations
FOR ALL USING (
    public.is_school_admin(school_id)
    OR public.has_school_role(school_id, array['PRINCIPAL', 'EXAM_OFFICER'])
);

-- Policy 5: exam_invigilators read
DROP POLICY IF EXISTS "exam_invigilators_read" ON public.exam_invigilators;
CREATE POLICY "exam_invigilators_read" ON public.exam_invigilators
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.examinations e
        WHERE e.id = exam_invigilators.exam_id
          AND e.school_id IN (SELECT school_id FROM public.get_my_school_ids())
    )
);

-- Policy 6: exam_invigilators manage
DROP POLICY IF EXISTS "exam_invigilators_manage" ON public.exam_invigilators;
CREATE POLICY "exam_invigilators_manage" ON public.exam_invigilators
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.examinations e
        WHERE e.id = exam_invigilators.exam_id
          AND (public.is_school_admin(e.school_id) OR public.has_school_role(e.school_id, array['PRINCIPAL', 'EXAM_OFFICER']))
    )
);

-- Policy 7: exam_candidates read
DROP POLICY IF EXISTS "exam_candidates_read" ON public.exam_candidates;
CREATE POLICY "exam_candidates_read" ON public.exam_candidates
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.examinations e
        WHERE e.id = exam_candidates.exam_id
          AND e.school_id IN (SELECT school_id FROM public.get_my_school_ids())
    )
    AND (
        EXISTS (
            SELECT 1 FROM public.examinations e
            WHERE e.id = exam_candidates.exam_id
              AND (public.is_school_admin(e.school_id) OR public.has_school_role(e.school_id, array['PRINCIPAL', 'EXAM_OFFICER', 'TEACHER', 'FORM_MASTER']))
        )
        OR public.is_student_user(exam_candidates.student_id)
        OR public.is_parent_of_student(exam_candidates.student_id)
    )
);

-- Policy 8: exam_candidates manage
DROP POLICY IF EXISTS "exam_candidates_manage" ON public.exam_candidates;
CREATE POLICY "exam_candidates_manage" ON public.exam_candidates
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.examinations e
        WHERE e.id = exam_candidates.exam_id
          AND (public.is_school_admin(e.school_id) OR public.has_school_role(e.school_id, array['PRINCIPAL', 'EXAM_OFFICER']))
    )
);

-- Policy 9: exam_attendance read
DROP POLICY IF EXISTS "exam_attendance_read" ON public.exam_attendance;
CREATE POLICY "exam_attendance_read" ON public.exam_attendance
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.exam_candidates ec
        JOIN public.examinations e ON e.id = ec.exam_id
        WHERE ec.id = exam_attendance.candidate_id
          AND e.school_id IN (SELECT school_id FROM public.get_my_school_ids())
          AND (
              public.is_school_admin(e.school_id)
              OR public.has_school_role(e.school_id, array['PRINCIPAL', 'EXAM_OFFICER', 'TEACHER', 'FORM_MASTER'])
              OR public.is_student_user(ec.student_id)
              OR public.is_parent_of_student(ec.student_id)
          )
    )
);

-- Policy 10: exam_attendance manage
DROP POLICY IF EXISTS "exam_attendance_manage" ON public.exam_attendance;
CREATE POLICY "exam_attendance_manage" ON public.exam_attendance
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.exam_candidates ec
        JOIN public.examinations e ON e.id = ec.exam_id
        WHERE ec.id = exam_attendance.candidate_id
          AND (
              public.is_school_admin(e.school_id)
              OR public.has_school_role(e.school_id, array['PRINCIPAL', 'EXAM_OFFICER'])
              OR EXISTS (
                  SELECT 1 FROM public.exam_invigilators ei
                  JOIN public.teachers t ON t.id = ei.teacher_id
                  WHERE ei.exam_id = e.id AND t.user_id = auth.uid() AND ei.status <> 'CANCELLED'
              )
          )
    )
);

-- Policy 11: exam_venues read
DROP POLICY IF EXISTS "exam_venues_read" ON public.exam_venues;
CREATE POLICY "exam_venues_read" ON public.exam_venues
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.examinations e
        WHERE e.id = exam_venues.exam_id
          AND e.school_id IN (SELECT school_id FROM public.get_my_school_ids())
    )
);

-- Policy 12: exam_venues manage
DROP POLICY IF EXISTS "exam_venues_manage" ON public.exam_venues;
CREATE POLICY "exam_venues_manage" ON public.exam_venues
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.examinations e
        WHERE e.id = exam_venues.exam_id
          AND (public.is_school_admin(e.school_id) OR public.has_school_role(e.school_id, array['PRINCIPAL', 'EXAM_OFFICER']))
    )
);

-- Permissions grants
GRANT EXECUTE ON FUNCTION public.validate_exam_conflicts TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.batch_register_exam_candidates TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_exam_candidate_attendance TO authenticated;
GRANT EXECUTE ON FUNCTION public.transition_exam_session_status TO authenticated;
