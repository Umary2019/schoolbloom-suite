-- ==============================================================================
-- MIGRATION 1: CORE SCHOOL TENANCY, PROFILES & MEMBERSHIPS
-- ==============================================================================

create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- 1. SCHOOLS
create table if not exists public.schools (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    code text not null unique,
    address text,
    phone text,
    email text,
    logo_url text,
    website_url text,
    timezone text not null default 'Africa/Lagos',
    status text not null default 'ACTIVE' check (status in ('ACTIVE', 'SUSPENDED', 'ONBOARDING')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 2. SCHOOL SETTINGS
create table if not exists public.school_settings (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade unique,
    current_session_id uuid, -- will FK to academic_sessions after creation
    current_term_id uuid,    -- will FK to terms after creation
    grading_config jsonb not null default '{
        "bands": [
            {"grade": "A", "min": 70, "max": 100, "remark": "Excellent"},
            {"grade": "B", "min": 60, "max": 69, "remark": "Very Good"},
            {"grade": "C", "min": 50, "max": 59, "remark": "Good"},
            {"grade": "D", "min": 45, "max": 49, "remark": "Fair"},
            {"grade": "E", "min": 40, "max": 44, "remark": "Pass"},
            {"grade": "F", "min": 0, "max": 39, "remark": "Fail"}
        ]
    }'::jsonb,
    ranking_config jsonb not null default '{"method": "COMPETITION"}'::jsonb,
    attendance_config jsonb not null default '{"defaultMode": "daily", "lockPastDays": 7}'::jsonb,
    enabled_modules jsonb not null default '{
        "admissions": true,
        "finance": true,
        "library": true,
        "hostel": true,
        "transport": true,
        "health": true,
        "discipline": true,
        "inventory": true,
        "messages": true,
        "timetable": true,
        "exams": true
    }'::jsonb,
    branding_settings jsonb not null default '{
        "primaryColor": "emerald",
        "motto": "Knowledge, Discipline and Excellence"
    }'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 3. USER PROFILES (Linked directly to auth.users)
create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    full_name text not null,
    phone text,
    avatar_url text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 4. SCHOOL MEMBERSHIPS (Multi-tenant Roles)
create table if not exists public.school_memberships (
    id uuid primary key default gen_random_uuid(),
    school_id uuid not null references public.schools(id) on delete cascade,
    user_id uuid not null references public.profiles(id) on delete cascade,
    role text not null check (role in (
        'SUPER_ADMIN',
        'SCHOOL_ADMIN',
        'PRINCIPAL',
        'EXAM_OFFICER',
        'TEACHER',
        'FORM_MASTER',
        'ACCOUNTANT',
        'LIBRARIAN',
        'STORE_OFFICER',
        'TRANSPORT_OFFICER',
        'PARENT',
        'STUDENT'
    )),
    status text not null default 'ACTIVE' check (status in ('ACTIVE', 'SUSPENDED', 'INVITED')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(school_id, user_id, role)
);

-- 5. AUTHORIZATION HELPER FUNCTIONS (Avoid RLS Recursion)
create or replace function public.auth_uid()
returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

create or replace function public.get_my_school_ids()
returns table(school_id uuid) language sql stable security definer as $$
    select distinct sm.school_id
    from public.school_memberships sm
    where sm.user_id = auth.uid() and sm.status = 'ACTIVE';
$$;

create or replace function public.has_school_role(p_school_id uuid, p_roles text[])
returns boolean language sql stable security definer as $$
    select exists (
        select 1
        from public.school_memberships sm
        where sm.school_id = p_school_id
          and sm.user_id = auth.uid()
          and sm.status = 'ACTIVE'
          and sm.role = any(p_roles)
    );
$$;

create or replace function public.is_school_admin(p_school_id uuid)
returns boolean language sql stable security definer as $$
    select exists (
        select 1
        from public.school_memberships sm
        where sm.school_id = p_school_id
          and sm.user_id = auth.uid()
          and sm.status = 'ACTIVE'
          and sm.role in ('SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL')
    );
$$;

-- 6. AUTH PROFILE TRIGGER (Automatically create profile when a user signs up)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
    insert into public.profiles (id, full_name, phone, avatar_url)
    values (
        new.id,
        coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
        new.raw_user_meta_data->>'phone',
        new.raw_user_meta_data->>'avatar_url'
    )
    on conflict (id) do update set
        full_name = excluded.full_name,
        phone = coalesce(excluded.phone, profiles.phone),
        avatar_url = coalesce(excluded.avatar_url, profiles.avatar_url),
        updated_at = now();
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert or update of raw_user_meta_data on auth.users
    for each row execute function public.handle_new_user();

-- Index for tenancy lookups
create index if not exists idx_school_memberships_user on public.school_memberships(user_id);
create index if not exists idx_school_memberships_school on public.school_memberships(school_id);
create index if not exists idx_school_memberships_role on public.school_memberships(school_id, role);
