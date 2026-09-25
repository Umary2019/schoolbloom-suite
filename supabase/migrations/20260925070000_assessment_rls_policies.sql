-- ==============================================================================
-- MIGRATION: ASSESSMENT SCHEMES & COMPONENTS RLS POLICIES
-- ==============================================================================

-- 1. Assessment Schemes Policies
create policy "Assessment schemes viewable by school members"
on public.assessment_schemes for select
using (school_id in (select school_id from public.get_my_school_ids()));

create policy "Assessment schemes staff manage"
on public.assessment_schemes for all
using (
    public.is_school_admin(school_id)
    or public.has_school_role(school_id, array['EXAM_OFFICER'])
)
with check (
    public.is_school_admin(school_id)
    or public.has_school_role(school_id, array['EXAM_OFFICER'])
);

-- 2. Assessment Components Policies
create policy "Assessment components viewable by school members"
on public.assessment_components for select
using (
    exists (
        select 1 from public.assessment_schemes s
        where s.id = assessment_components.assessment_scheme_id
          and s.school_id in (select school_id from public.get_my_school_ids())
    )
);

create policy "Assessment components staff manage"
on public.assessment_components for all
using (
    exists (
        select 1 from public.assessment_schemes s
        where s.id = assessment_components.assessment_scheme_id
          and (
              public.is_school_admin(s.school_id)
              or public.has_school_role(s.school_id, array['EXAM_OFFICER'])
          )
    )
)
with check (
    exists (
        select 1 from public.assessment_schemes s
        where s.id = assessment_components.assessment_scheme_id
          and (
              public.is_school_admin(s.school_id)
              or public.has_school_role(s.school_id, array['EXAM_OFFICER'])
          )
    )
);
