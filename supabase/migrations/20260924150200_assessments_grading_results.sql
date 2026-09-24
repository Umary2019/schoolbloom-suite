-- ==============================================================================
-- MIGRATION 3: ASSESSMENTS, GRADING SCALES, SCORES & RESULTS
-- ==============================================================================

-- 1. ASSESSMENT SCHEMES & COMPONENTS
create table if not exists public.assessment_schemes (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    name text not null, -- e.g. "Standard Continuous Assessment & Exam"
    academic_session_id uuid references public.academic_sessions(id) on delete set null,
    term_id uuid references public.terms(id) on delete set null,
    total_marks int not null default 100,
    status text not null default 'ACTIVE' check (status in ('ACTIVE', 'ARCHIVED')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists public.assessment_components (
    id uuid primary key default gen_random_uuid(),
    assessment_scheme_id uuid not null references public.assessment_schemes(id) on delete cascade,
    name text not null, -- "CA 1", "CA 2", "Assignment", "Examination"
    max_score numeric(5, 2) not null check (max_score > 0),
    weight numeric(5, 2) not null default 1.0 check (weight > 0),
    sequence_no int not null default 1,
    is_exam boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(assessment_scheme_id, name)
);

-- 2. GRADING SCALES
create table if not exists public.grading_scales (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    name text not null, -- e.g. "Standard Secondary Grading"
    is_default boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists public.grading_scale_items (
    id uuid primary key default gen_random_uuid(),
    grading_scale_id uuid not null references public.grading_scales(id) on delete cascade,
    grade text not null, -- 'A', 'B', 'C', 'D', 'E', 'F'
    min_score numeric(5, 2) not null check (min_score >= 0),
    max_score numeric(5, 2) not null check (max_score >= min_score and max_score <= 100),
    remark text not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(grading_scale_id, grade)
);

-- 3. SCORES
create table if not exists public.scores (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    student_enrollment_id uuid not null references public.student_enrollments(id) on delete cascade,
    teacher_assignment_id uuid not null references public.teacher_assignments(id) on delete cascade,
    assessment_component_id uuid not null references public.assessment_components(id) on delete cascade,
    score numeric(5, 2) check (score is null or score >= 0),
    comment text,
    status text not null default 'DRAFT' check (status in ('DRAFT', 'SUBMITTED', 'VERIFIED', 'REJECTED', 'LOCKED')),
    entered_by uuid references public.profiles(id),
    submitted_at timestamptz,
    verified_at timestamptz,
    locked_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(student_enrollment_id, teacher_assignment_id, assessment_component_id)
);

-- 4. RESULTS (Subject & Term Aggregations)
create table if not exists public.subject_results (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    student_enrollment_id uuid not null references public.student_enrollments(id) on delete cascade,
    term_id uuid not null references public.terms(id) on delete cascade,
    subject_id uuid not null references public.subjects(id) on delete cascade,
    total_score numeric(5, 2),
    grade text,
    remark text,
    subject_position int,
    status text not null default 'DRAFT' check (status in ('DRAFT', 'CALCULATED', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED', 'LOCKED', 'INCOMPLETE')),
    calculation_version int not null default 1,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(student_enrollment_id, term_id, subject_id)
);

create table if not exists public.term_results (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    student_enrollment_id uuid not null references public.student_enrollments(id) on delete cascade,
    term_id uuid not null references public.terms(id) on delete cascade,
    total_score numeric(7, 2),
    average_score numeric(5, 2),
    overall_position int,
    subjects_taken int not null default 0,
    subjects_passed int not null default 0,
    subjects_failed int not null default 0,
    attendance_percentage numeric(5, 2) not null default 0,
    status text not null default 'DRAFT' check (status in ('DRAFT', 'CALCULATED', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED', 'LOCKED', 'INCOMPLETE')),
    calculation_version int not null default 1,
    calculated_at timestamptz,
    approved_at timestamptz,
    published_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(student_enrollment_id, term_id)
);

create table if not exists public.result_comments (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    term_result_id uuid not null references public.term_results(id) on delete cascade,
    author_id uuid not null references public.profiles(id),
    author_role text not null check (author_role in ('TEACHER', 'FORM_MASTER', 'PRINCIPAL', 'EXAM_OFFICER')),
    comment text not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 5. REPORT CARDS
create table if not exists public.report_cards (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    student_enrollment_id uuid not null references public.student_enrollments(id) on delete cascade,
    term_id uuid not null references public.terms(id) on delete cascade,
    result_version int not null default 1,
    file_path text, -- Supabase Storage object reference
    status text not null default 'DRAFT' check (status in ('DRAFT', 'GENERATED', 'PUBLISHED', 'ARCHIVED')),
    generated_by uuid references public.profiles(id),
    generated_at timestamptz,
    published_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(student_enrollment_id, term_id)
);

-- Performance Indexes
create index if not exists idx_scores_enrollment on public.scores(student_enrollment_id);
create index if not exists idx_scores_assignment on public.scores(teacher_assignment_id);
create index if not exists idx_scores_component on public.scores(assessment_component_id);
create index if not exists idx_subject_results_lookup on public.subject_results(student_enrollment_id, term_id);
create index if not exists idx_term_results_lookup on public.term_results(student_enrollment_id, term_id);
create index if not exists idx_term_results_term on public.term_results(term_id, status);
