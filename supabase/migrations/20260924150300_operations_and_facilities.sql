-- ==============================================================================
-- MIGRATION 4: OPERATIONS, FACILITIES, FINANCE, EXAMS & COMMUNICATIONS
-- ==============================================================================

-- 1. ATTENDANCE
create table if not exists public.attendance_sessions (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    term_id uuid not null references public.terms(id) on delete cascade,
    class_section_id uuid not null references public.class_sections(id) on delete cascade,
    attendance_date date not null default current_date,
    session_type text not null default 'DAILY' check (session_type in ('DAILY', 'PERIOD')),
    subject_id uuid references public.subjects(id) on delete set null,
    period_number int,
    teacher_id uuid not null references public.teachers(id) on delete cascade,
    status text not null default 'SUBMITTED' check (status in ('DRAFT', 'SUBMITTED', 'LOCKED')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(class_section_id, attendance_date, session_type, period_number)
);

create table if not exists public.attendance_records (
    id uuid primary key default gen_random_uuid(),
    attendance_session_id uuid not null references public.attendance_sessions(id) on delete cascade,
    student_enrollment_id uuid not null references public.student_enrollments(id) on delete cascade,
    status text not null default 'PRESENT' check (status in ('PRESENT', 'ABSENT', 'LATE', 'EXCUSED', 'MEDICAL', 'AUTHORIZED')),
    note text,
    marked_by uuid references public.profiles(id),
    marked_at timestamptz default now(),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(attendance_session_id, student_enrollment_id)
);

-- 2. ADMISSIONS & APPLICATIONS
create table if not exists public.admission_applications (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    application_number text not null,
    applicant_name text not null,
    date_of_birth date not null,
    gender text not null check (gender in ('Male', 'Female')),
    previous_school text,
    guardian_name text not null,
    guardian_phone text not null,
    guardian_email text,
    address text,
    desired_class_section_id uuid references public.class_sections(id) on delete set null,
    application_date date not null default current_date,
    status text not null default 'SUBMITTED' check (status in ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'WAITLISTED', 'ENROLLED')),
    review_note text,
    reviewed_by uuid references public.profiles(id),
    reviewed_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(school_id, application_number)
);

-- 3. PROMOTIONS
create table if not exists public.promotions (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    student_id uuid not null references public.students(id) on delete cascade,
    from_enrollment_id uuid not null references public.student_enrollments(id) on delete cascade,
    to_enrollment_id uuid references public.student_enrollments(id) on delete set null,
    from_session_id uuid not null references public.academic_sessions(id) on delete cascade,
    to_session_id uuid not null references public.academic_sessions(id) on delete cascade,
    action text not null check (action in ('PROMOTED', 'REPEATED', 'GRADUATED', 'TRANSFERRED', 'HELD')),
    reason text,
    approved_by uuid not null references public.profiles(id),
    created_at timestamptz not null default now()
);

-- 4. TIMETABLE
create table if not exists public.timetable_entries (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    academic_session_id uuid not null references public.academic_sessions(id) on delete cascade,
    term_id uuid not null references public.terms(id) on delete cascade,
    class_section_id uuid not null references public.class_sections(id) on delete cascade,
    subject_id uuid not null references public.subjects(id) on delete cascade,
    teacher_id uuid not null references public.teachers(id) on delete cascade,
    room_id uuid references public.rooms(id) on delete set null,
    day_of_week text not null check (day_of_week in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')),
    period_number int not null check (period_number between 1 and 10),
    start_time time not null,
    end_time time not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(class_section_id, day_of_week, period_number)
);

-- 5. EXAMINATIONS
create table if not exists public.examinations (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    academic_session_id uuid not null references public.academic_sessions(id) on delete cascade,
    term_id uuid not null references public.terms(id) on delete cascade,
    class_section_id uuid not null references public.class_sections(id) on delete cascade,
    subject_id uuid not null references public.subjects(id) on delete cascade,
    name text not null,
    exam_date date not null,
    start_time time not null,
    end_time time not null,
    room_id uuid references public.rooms(id) on delete set null,
    status text not null default 'SCHEDULED' check (status in ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists public.exam_venues (
    id uuid primary key default gen_random_uuid(),
    exam_id uuid not null references public.examinations(id) on delete cascade,
    room_id uuid not null references public.rooms(id) on delete cascade,
    capacity int not null check (capacity > 0),
    created_at timestamptz not null default now(),
    unique(exam_id, room_id)
);

create table if not exists public.exam_candidates (
    id uuid primary key default gen_random_uuid(),
    exam_id uuid not null references public.examinations(id) on delete cascade,
    student_enrollment_id uuid not null references public.student_enrollments(id) on delete cascade,
    desk_number text,
    created_at timestamptz not null default now(),
    unique(exam_id, student_enrollment_id)
);

create table if not exists public.exam_invigilators (
    id uuid primary key default gen_random_uuid(),
    exam_id uuid not null references public.examinations(id) on delete cascade,
    teacher_id uuid not null references public.teachers(id) on delete cascade,
    role text not null default 'INVIGILATOR' check (role in ('CHIEF_INVIGILATOR', 'INVIGILATOR', 'ASSISTANT')),
    created_at timestamptz not null default now(),
    unique(exam_id, teacher_id)
);

create table if not exists public.exam_attendance (
    id uuid primary key default gen_random_uuid(),
    candidate_id uuid not null references public.exam_candidates(id) on delete cascade unique,
    status text not null default 'PRESENT' check (status in ('PRESENT', 'ABSENT', 'MALPRACTICE', 'EXCUSED')),
    notes text,
    recorded_by uuid references public.profiles(id),
    recorded_at timestamptz default now()
);

-- 6. FINANCE
create table if not exists public.fee_structures (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    academic_session_id uuid not null references public.academic_sessions(id) on delete cascade,
    term_id uuid not null references public.terms(id) on delete cascade,
    class_section_id uuid references public.class_sections(id) on delete set null,
    fee_type text not null, -- Tuition, Boarding, Transport, Development
    amount numeric(12, 2) not null check (amount >= 0),
    is_mandatory boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists public.student_invoices (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    student_id uuid not null references public.students(id) on delete cascade,
    term_id uuid not null references public.terms(id) on delete cascade,
    invoice_number text not null,
    due_date date not null,
    total_amount numeric(12, 2) not null check (total_amount >= 0),
    paid_amount numeric(12, 2) not null default 0 check (paid_amount >= 0),
    balance numeric(12, 2) not null default 0 check (balance >= 0),
    status text not null default 'UNPAID' check (status in ('UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(school_id, invoice_number)
);

create table if not exists public.invoice_items (
    id uuid primary key default gen_random_uuid(),
    invoice_id uuid not null references public.student_invoices(id) on delete cascade,
    fee_structure_id uuid references public.fee_structures(id) on delete set null,
    name text not null,
    amount numeric(12, 2) not null check (amount >= 0),
    created_at timestamptz not null default now()
);

create table if not exists public.payments (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    invoice_id uuid not null references public.student_invoices(id) on delete cascade,
    student_id uuid not null references public.students(id) on delete cascade,
    amount numeric(12, 2) not null check (amount > 0),
    payment_date date not null default current_date,
    payment_method text not null check (payment_method in ('CASH', 'BANK_TRANSFER', 'POS', 'ONLINE')),
    reference text,
    status text not null default 'SUCCESS' check (status in ('SUCCESS', 'PENDING', 'FAILED', 'REVERSED')),
    recorded_by uuid not null references public.profiles(id),
    created_at timestamptz not null default now()
);

create table if not exists public.receipts (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    payment_id uuid not null references public.payments(id) on delete cascade unique,
    receipt_number text not null,
    issued_at timestamptz not null default now(),
    created_at timestamptz not null default now(),
    unique(school_id, receipt_number)
);

-- 7. LIBRARY
create table if not exists public.library_categories (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    name text not null,
    created_at timestamptz not null default now(),
    unique(school_id, name)
);

create table if not exists public.library_books (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    category_id uuid references public.library_categories(id) on delete set null,
    title text not null,
    author text not null,
    isbn text,
    publisher text,
    shelf_location text,
    total_copies int not null default 1 check (total_copies >= 0),
    available_copies int not null default 1 check (available_copies >= 0 and available_copies <= total_copies),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists public.library_members (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    user_id uuid not null references public.profiles(id) on delete cascade,
    member_type text not null check (member_type in ('STUDENT', 'STAFF')),
    card_number text not null,
    status text not null default 'ACTIVE' check (status in ('ACTIVE', 'SUSPENDED')),
    created_at timestamptz not null default now(),
    unique(school_id, card_number)
);

create table if not exists public.library_loans (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    book_id uuid not null references public.library_books(id) on delete cascade,
    member_id uuid not null references public.library_members(id) on delete cascade,
    loan_date date not null default current_date,
    due_date date not null,
    return_date date,
    status text not null default 'BORROWED' check (status in ('BORROWED', 'RETURNED', 'OVERDUE', 'LOST')),
    issued_by uuid references public.profiles(id),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 8. INVENTORY
create table if not exists public.inventory_categories (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    name text not null,
    created_at timestamptz not null default now(),
    unique(school_id, name)
);

create table if not exists public.inventory_assets (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    category_id uuid references public.inventory_categories(id) on delete set null,
    asset_code text not null,
    name text not null,
    quantity int not null default 1 check (quantity >= 0),
    location text,
    condition text not null default 'GOOD' check (condition in ('EXCELLENT', 'GOOD', 'FAIR', 'NEEDS_REPAIR', 'DAMAGED', 'DISPOSED')),
    assigned_to uuid references public.profiles(id) on delete set null,
    purchase_date date,
    status text not null default 'ACTIVE' check (status in ('ACTIVE', 'MAINTENANCE', 'DISPOSED')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(school_id, asset_code)
);

create table if not exists public.inventory_assignments (
    id uuid primary key default gen_random_uuid(),
    asset_id uuid not null references public.inventory_assets(id) on delete cascade,
    assigned_to uuid not null references public.profiles(id) on delete cascade,
    assigned_date date not null default current_date,
    return_date date,
    notes text,
    created_at timestamptz not null default now()
);

create table if not exists public.inventory_maintenance (
    id uuid primary key default gen_random_uuid(),
    asset_id uuid not null references public.inventory_assets(id) on delete cascade,
    maintenance_date date not null default current_date,
    cost numeric(10, 2) check (cost >= 0),
    description text not null,
    performed_by text,
    created_at timestamptz not null default now()
);

-- 9. TRANSPORT
create table if not exists public.transport_vehicles (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    plate_number text not null,
    model text not null,
    capacity int not null check (capacity > 0),
    status text not null default 'ACTIVE' check (status in ('ACTIVE', 'MAINTENANCE', 'INACTIVE')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(school_id, plate_number)
);

create table if not exists public.transport_drivers (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    user_id uuid references public.profiles(id) on delete set null,
    name text not null,
    phone text not null,
    license_number text not null,
    status text not null default 'ACTIVE' check (status in ('ACTIVE', 'INACTIVE')),
    created_at timestamptz not null default now(),
    unique(school_id, license_number)
);

create table if not exists public.transport_routes (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    name text not null,
    vehicle_id uuid references public.transport_vehicles(id) on delete set null,
    driver_id uuid references public.transport_drivers(id) on delete set null,
    fee numeric(10, 2) not null default 0 check (fee >= 0),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(school_id, name)
);

create table if not exists public.transport_stops (
    id uuid primary key default gen_random_uuid(),
    route_id uuid not null references public.transport_routes(id) on delete cascade,
    name text not null,
    sequence_no int not null default 1,
    pickup_time time,
    dropoff_time time,
    created_at timestamptz not null default now()
);

create table if not exists public.transport_assignments (
    id uuid primary key default gen_random_uuid(),
    route_id uuid not null references public.transport_routes(id) on delete cascade,
    stop_id uuid references public.transport_stops(id) on delete set null,
    student_enrollment_id uuid not null references public.student_enrollments(id) on delete cascade,
    created_at timestamptz not null default now(),
    unique(route_id, student_enrollment_id)
);

-- 10. HOSTELS & BOARDING
create table if not exists public.hostels (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    name text not null,
    gender text not null check (gender in ('Male', 'Female', 'Mixed')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(school_id, name)
);

create table if not exists public.hostel_blocks (
    id uuid primary key default gen_random_uuid(),
    hostel_id uuid not null references public.hostels(id) on delete cascade,
    name text not null,
    created_at timestamptz not null default now(),
    unique(hostel_id, name)
);

create table if not exists public.hostel_rooms (
    id uuid primary key default gen_random_uuid(),
    block_id uuid not null references public.hostel_blocks(id) on delete cascade,
    room_number text not null,
    capacity int not null default 4 check (capacity > 0),
    created_at timestamptz not null default now(),
    unique(block_id, room_number)
);

create table if not exists public.hostel_beds (
    id uuid primary key default gen_random_uuid(),
    room_id uuid not null references public.hostel_rooms(id) on delete cascade,
    bed_number text not null,
    is_available boolean not null default true,
    created_at timestamptz not null default now(),
    unique(room_id, bed_number)
);

create table if not exists public.hostel_assignments (
    id uuid primary key default gen_random_uuid(),
    bed_id uuid not null references public.hostel_beds(id) on delete cascade,
    student_enrollment_id uuid not null references public.student_enrollments(id) on delete cascade,
    academic_session_id uuid not null references public.academic_sessions(id) on delete cascade,
    is_active boolean not null default true,
    assigned_at timestamptz not null default now(),
    vacated_at timestamptz,
    created_at timestamptz not null default now()
);

-- Enforce: only one active assignment per bed
create unique index if not exists idx_unique_active_bed_assignment
    on public.hostel_assignments(bed_id)
    where is_active = true;

-- 11. DISCIPLINE
create table if not exists public.discipline_records (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    student_id uuid not null references public.students(id) on delete cascade,
    incident_date date not null default current_date,
    incident_type text not null,
    description text not null,
    severity text not null check (severity in ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    reported_by uuid not null references public.profiles(id),
    action_taken text,
    status text not null default 'OPEN' check (status in ('OPEN', 'INVESTIGATING', 'RESOLVED', 'APPEALED')),
    parent_contacted boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 12. NOTIFICATIONS
create table if not exists public.notifications (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    recipient_user_id uuid not null references public.profiles(id) on delete cascade,
    type text not null default 'INFO' check (type in ('INFO', 'WARNING', 'SUCCESS', 'ALERT')),
    title text not null,
    message text not null,
    channel text not null default 'IN_APP' check (channel in ('IN_APP', 'EMAIL', 'SMS', 'WHATSAPP')),
    status text not null default 'PENDING' check (status in ('PENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED')),
    sent_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 13. AUDIT LOGS
create table if not exists public.audit_logs (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    user_id uuid references public.profiles(id) on delete set null,
    action text not null,
    entity_type text not null,
    entity_id text,
    old_data jsonb,
    new_data jsonb,
    reason text,
    ip_address text,
    user_agent text,
    created_at timestamptz not null default now()
);

-- Indexes for performance
create index if not exists idx_attendance_records_session on public.attendance_records(attendance_session_id);
create index if not exists idx_invoices_student on public.student_invoices(student_id);
create index if not exists idx_payments_invoice on public.payments(invoice_id);
create index if not exists idx_notifications_recipient on public.notifications(recipient_user_id, status);
create index if not exists idx_audit_logs_school on public.audit_logs(school_id, created_at desc);
create index if not exists idx_timetable_section on public.timetable_entries(class_section_id, day_of_week);
