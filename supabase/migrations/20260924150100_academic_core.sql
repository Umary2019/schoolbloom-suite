-- ==============================================================================
-- MIGRATION 2: ACADEMIC SESSIONS, CLASSES, STUDENTS, STAFF, SUBJECTS & ROOMS
-- ==============================================================================

-- 1. ACADEMIC SESSIONS & TERMS
create table if not exists public.academic_sessions (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    name text not null, -- e.g. "2026/2027"
    start_date date not null,
    end_date date not null,
    is_current boolean not null default false,
    status text not null default 'OPEN' check (status in ('OPEN', 'CLOSED', 'ARCHIVED')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(school_id, name)
);

create table if not exists public.terms (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    academic_session_id uuid not null references public.academic_sessions(id) on delete cascade,
    name text not null check (name in ('First Term', 'Second Term', 'Third Term')),
    sequence_no int not null check (sequence_no between 1 and 3),
    start_date date not null,
    end_date date not null,
    status text not null default 'OPEN' check (status in ('OPEN', 'CLOSED', 'ARCHIVED')),
    is_current boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(academic_session_id, name)
);

-- Add foreign key constraint to school_settings
alter table public.school_settings
    add constraint fk_school_settings_session foreign key (current_session_id) references public.academic_sessions(id) on delete set null,
    add constraint fk_school_settings_term foreign key (current_term_id) references public.terms(id) on delete set null;

-- 2. CLASSES & SECTIONS
create table if not exists public.classes (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    name text not null, -- "JSS 1", "SSS 3"
    level_order int not null default 1,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(school_id, name)
);

create table if not exists public.class_sections (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    class_id uuid not null references public.classes(id) on delete cascade,
    name text not null, -- "JSS 1A"
    arm text not null default 'A',
    capacity int not null default 40 check (capacity > 0),
    form_master_id uuid references public.profiles(id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(class_id, name)
);

-- 3. ROOMS & FACILITIES
create table if not exists public.rooms (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    name text not null,
    capacity int not null default 40 check (capacity > 0),
    type text not null default 'CLASSROOM' check (type in ('CLASSROOM', 'LABORATORY', 'HALL', 'LIBRARY', 'STAFF_ROOM', 'CLINIC')),
    status text not null default 'AVAILABLE' check (status in ('AVAILABLE', 'MAINTENANCE', 'OCCUPIED')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(school_id, name)
);

-- 4. GUARDIANS
create table if not exists public.guardians (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    user_id uuid references public.profiles(id) on delete set null,
    full_name text not null,
    phone text not null,
    email text,
    address text,
    relationship text not null check (relationship in ('Father', 'Mother', 'Uncle', 'Aunt', 'Guardian')),
    occupation text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 5. STUDENTS & ENROLLMENTS
create table if not exists public.students (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    user_id uuid references public.profiles(id) on delete set null unique,
    admission_number text not null,
    first_name text not null,
    middle_name text,
    last_name text not null,
    gender text not null check (gender in ('Male', 'Female')),
    date_of_birth date not null,
    photo_url text,
    admission_date date not null default current_date,
    status text not null default 'ACTIVE' check (status in ('ACTIVE', 'WITHDRAWN', 'GRADUATED', 'SUSPENDED')),
    address text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(school_id, admission_number)
);

create table if not exists public.student_enrollments (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    student_id uuid not null references public.students(id) on delete cascade,
    academic_session_id uuid not null references public.academic_sessions(id) on delete cascade,
    class_section_id uuid not null references public.class_sections(id) on delete cascade,
    roll_number text,
    status text not null default 'ACTIVE' check (status in ('ACTIVE', 'PROMOTED', 'REPEATED', 'TRANSFERRED', 'WITHDRAWN')),
    start_date date not null default current_date,
    end_date date,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(student_id, academic_session_id, class_section_id)
);

create table if not exists public.student_guardians (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references public.students(id) on delete cascade,
    guardian_id uuid not null references public.guardians(id) on delete cascade,
    is_primary boolean not null default false,
    receives_notifications boolean not null default true,
    created_at timestamptz not null default now(),
    unique(student_id, guardian_id)
);

-- 6. STAFF & TEACHERS
create table if not exists public.staff_departments (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    name text not null,
    created_at timestamptz not null default now(),
    unique(school_id, name)
);

create table if not exists public.teachers (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    user_id uuid references public.profiles(id) on delete set null unique,
    department_id uuid references public.staff_departments(id) on delete set null,
    staff_number text not null,
    qualification text,
    phone text not null,
    employment_date date not null default current_date,
    status text not null default 'ACTIVE' check (status in ('ACTIVE', 'INACTIVE', 'ON_LEAVE')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(school_id, staff_number)
);

-- 7. SUBJECTS & ASSIGNMENTS
create table if not exists public.subjects (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    code text not null,
    name text not null,
    description text,
    status text not null default 'ACTIVE' check (status in ('ACTIVE', 'INACTIVE')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(school_id, code)
);

create table if not exists public.class_subjects (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    class_section_id uuid not null references public.class_sections(id) on delete cascade,
    subject_id uuid not null references public.subjects(id) on delete cascade,
    is_compulsory boolean not null default true,
    counts_for_overall boolean not null default true,
    counts_for_position boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(class_section_id, subject_id)
);

create table if not exists public.teacher_assignments (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    teacher_id uuid not null references public.teachers(id) on delete cascade,
    class_subject_id uuid not null references public.class_subjects(id) on delete cascade,
    academic_session_id uuid not null references public.academic_sessions(id) on delete cascade,
    term_id uuid not null references public.terms(id) on delete cascade,
    is_primary_teacher boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(teacher_id, class_subject_id, term_id)
);

-- Indexes for frequent queries
create index if not exists idx_students_school on public.students(school_id);
create index if not exists idx_students_admission on public.students(school_id, admission_number);
create index if not exists idx_enrollments_student on public.student_enrollments(student_id);
create index if not exists idx_enrollments_section on public.student_enrollments(class_section_id, academic_session_id);
create index if not exists idx_teacher_assignments_lookup on public.teacher_assignments(teacher_id, term_id);
create index if not exists idx_class_subjects_section on public.class_subjects(class_section_id);
