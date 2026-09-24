-- ==============================================================================
-- GISS SCHOOL MANAGEMENT SYSTEM: CORE DATABASE SCHEMA
-- Target Database: PostgreSQL 15+ (Supabase)
-- ==============================================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. SCHOOLS & TENANTS
create table if not exists public.schools (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    code text not null unique,
    address text,
    phone text,
    email text,
    motto text,
    logo_text text,
    created_at timestamptz default now()
);

-- 2. USER PROFILES (Linked directly to Supabase auth.users)
create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    school_id uuid references public.schools(id) on delete set null,
    name text not null,
    email text not null unique,
    role text not null check (role in (
        'administrator', 'principal', 'exam_officer', 'teacher',
        'form_master', 'parent', 'student', 'accountant', 'librarian'
    )),
    phone text,
    status text not null default 'active' check (status in ('active', 'suspended')),
    linked_id text,
    last_login timestamptz,
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

-- 3. ACADEMIC SESSIONS & TERMS
create table if not exists public.academic_sessions (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    name text not null,
    start_date date not null,
    end_date date not null,
    status text not null default 'open' check (status in ('open', 'closed', 'archived')),
    is_current boolean default false,
    created_at timestamptz default now()
);

create table if not exists public.terms (
    id uuid primary key default gen_random_uuid(),
    session_id uuid not null references public.academic_sessions(id) on delete cascade,
    name text not null check (name in ('First Term', 'Second Term', 'Third Term')),
    start_date date not null,
    end_date date not null,
    status text not null default 'open' check (status in ('open', 'closed', 'archived')),
    is_current boolean default false,
    created_at timestamptz default now()
);

-- 4. CLASSES & SECTIONS
create table if not exists public.classes (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    name text not null,
    level text not null check (level in ('JSS', 'SSS')),
    ordering int not null default 1,
    created_at timestamptz default now()
);

create table if not exists public.class_sections (
    id uuid primary key default gen_random_uuid(),
    class_id uuid not null references public.classes(id) on delete cascade,
    name text not null,
    arm text not null,
    form_master_id uuid references public.profiles(id) on delete set null,
    capacity int not null default 40,
    created_at timestamptz default now()
);

-- 5. GUARDIANS & STUDENTS
create table if not exists public.guardians (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    user_id uuid references public.profiles(id) on delete set null,
    name text not null,
    phone text not null,
    email text,
    relationship text not null check (relationship in ('Father', 'Mother', 'Uncle', 'Aunt', 'Guardian')),
    occupation text,
    notification_preference text default 'Both' check (notification_preference in ('SMS', 'Email', 'Both')),
    address text,
    created_at timestamptz default now()
);

create table if not exists public.students (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    user_id uuid references public.profiles(id) on delete set null,
    guardian_id uuid references public.guardians(id) on delete set null,
    class_section_id uuid references public.class_sections(id) on delete set null,
    admission_no text not null unique,
    first_name text not null,
    last_name text not null,
    other_name text,
    gender text not null check (gender in ('Male', 'Female')),
    date_of_birth date not null,
    admission_date date not null default current_date,
    status text not null default 'active' check (status in ('active', 'withdrawn', 'graduated')),
    photo_url text,
    address text,
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

-- 6. TEACHERS & ASSIGNMENTS
create table if not exists public.teachers (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    user_id uuid references public.profiles(id) on delete set null,
    staff_no text not null unique,
    name text not null,
    gender text not null check (gender in ('Male', 'Female')),
    qualification text,
    phone text not null,
    email text not null,
    status text not null default 'active' check (status in ('active', 'inactive')),
    employed_on date not null default current_date,
    created_at timestamptz default now()
);

create table if not exists public.subjects (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    code text not null,
    name text not null,
    compulsory boolean default true,
    counts_to_overall boolean default true,
    counts_to_position boolean default true,
    created_at timestamptz default now()
);

create table if not exists public.teacher_assignments (
    id uuid primary key default gen_random_uuid(),
    teacher_id uuid not null references public.teachers(id) on delete cascade,
    subject_id uuid not null references public.subjects(id) on delete cascade,
    class_section_id uuid not null references public.class_sections(id) on delete cascade,
    term_id uuid not null references public.terms(id) on delete cascade,
    created_at timestamptz default now()
);

-- 7. ASSESSMENTS, SCORES & RESULTS
create table if not exists public.assessment_schemes (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    name text not null,
    total_ca int not null default 30,
    total_exam int not null default 70,
    created_at timestamptz default now()
);

create table if not exists public.assessment_components (
    id uuid primary key default gen_random_uuid(),
    scheme_id uuid not null references public.assessment_schemes(id) on delete cascade,
    name text not null,
    short_name text not null,
    max_score int not null,
    ordering int not null default 1,
    is_exam boolean default false,
    created_at timestamptz default now()
);

create table if not exists public.score_submissions (
    id uuid primary key default gen_random_uuid(),
    term_id uuid not null references public.terms(id) on delete cascade,
    class_section_id uuid not null references public.class_sections(id) on delete cascade,
    subject_id uuid not null references public.subjects(id) on delete cascade,
    submitted_by uuid not null references public.profiles(id),
    status text not null default 'draft' check (status in ('draft', 'submitted', 'approved', 'rejected')),
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

create table if not exists public.scores (
    id uuid primary key default gen_random_uuid(),
    submission_id uuid not null references public.score_submissions(id) on delete cascade,
    student_id uuid not null references public.students(id) on delete cascade,
    component_id uuid not null references public.assessment_components(id) on delete cascade,
    score numeric(5, 2),
    created_at timestamptz default now(),
    unique(submission_id, student_id, component_id)
);

create table if not exists public.term_results (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references public.students(id) on delete cascade,
    term_id uuid not null references public.terms(id) on delete cascade,
    class_section_id uuid not null references public.class_sections(id) on delete cascade,
    total_score numeric(7, 2),
    average_score numeric(5, 2),
    position int,
    status text not null default 'draft' check (status in ('draft', 'calculated', 'under_review', 'approved', 'published', 'locked')),
    created_at timestamptz default now(),
    updated_at timestamptz default now(),
    unique(student_id, term_id)
);

create table if not exists public.report_cards (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references public.students(id) on delete cascade,
    term_id uuid not null references public.terms(id) on delete cascade,
    form_master_remark text,
    principal_remark text,
    next_term_begins date,
    generated_at timestamptz default now(),
    unique(student_id, term_id)
);

-- 8. ATTENDANCE
create table if not exists public.attendance_sessions (
    id uuid primary key default gen_random_uuid(),
    class_section_id uuid not null references public.class_sections(id) on delete cascade,
    term_id uuid not null references public.terms(id) on delete cascade,
    session_date date not null default current_date,
    recorded_by uuid not null references public.profiles(id),
    created_at timestamptz default now()
);

create table if not exists public.attendance_records (
    id uuid primary key default gen_random_uuid(),
    session_id uuid not null references public.attendance_sessions(id) on delete cascade,
    student_id uuid not null references public.students(id) on delete cascade,
    status text not null check (status in ('present', 'absent', 'late', 'excused')),
    remarks text,
    unique(session_id, student_id)
);

-- 9. AUDIT LOGS & NOTIFICATIONS
create table if not exists public.audit_logs (
    id uuid primary key default gen_random_uuid(),
    school_id uuid references public.schools(id) on delete cascade,
    user_id uuid references public.profiles(id) on delete set null,
    user_name text not null,
    action text not null,
    entity text not null,
    description text not null,
    reason text,
    created_at timestamptz default now()
);

create table if not exists public.notifications (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    title text not null,
    message text not null,
    type text not null default 'info' check (type in ('info', 'success', 'warning', 'error')),
    read boolean not null default false,
    link text,
    created_at timestamptz default now()
);
