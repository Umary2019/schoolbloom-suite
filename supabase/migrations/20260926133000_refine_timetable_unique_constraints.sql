-- ============================================================================
-- FORWARD-ONLY MIGRATION: Refine Timetable Unique Constraints For Multi-Term
-- Migration: 20260926133000_refine_timetable_unique_constraints.sql
-- ============================================================================

-- Drop the overly restrictive single-term unconditional unique constraint
alter table public.timetable_entries
    drop constraint if exists timetable_entries_class_section_id_day_of_week_period_number_key;

-- Create partial unique index per term for ACTIVE slots
create unique index if not exists uq_timetable_section_term_slot
    on public.timetable_entries(class_section_id, term_id, day_of_week, period_number)
    where status = 'ACTIVE';
