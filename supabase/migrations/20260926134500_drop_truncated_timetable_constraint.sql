-- ============================================================================
-- FORWARD-ONLY MIGRATION: Drop Truncated 63-Byte Timetable Unique Constraint
-- Migration: 20260926134500_drop_truncated_timetable_constraint.sql
-- ============================================================================

-- Drop the actual 63-character PostgreSQL truncated unique constraint
alter table public.timetable_entries
    drop constraint if exists timetable_entries_class_section_id_day_of_week_period_numbe_key;
