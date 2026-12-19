-- Remediation for migration 20260924160100_auth_test_users_and_seed.sql.
-- Bans only the exact emails and exact bcrypt hash used for the demo accounts.
-- It is safe to run on both fresh databases and databases that already applied the demo seed.

do $$
declare
  v_known_hash constant text := '$2a$06$.ceBkpf65ILL3oYvF/.gAu5onvX1Ls/OybpzRNPetGvjeqQKMa3Ny';
  v_demo_emails constant text[] := array[
    'admin@school.demo',
    'principal@school.demo',
    'exam@school.demo',
    'teacher@school.demo',
    'teacher.b@school.demo',
    'formmaster@school.demo',
    'bursar@school.demo',
    'librarian@school.demo',
    'parent@school.demo',
    'student@school.demo',
    'schoolb.user@school.demo'
  ];
begin
  update public.school_memberships sm
  set status = 'SUSPENDED',
      updated_at = now()
  from auth.users u
  where sm.user_id = u.id
    and u.encrypted_password = v_known_hash
    and u.email = any(v_demo_emails);

  update auth.users u
  set banned_until = 'infinity',
      updated_at = now()
  where u.encrypted_password = v_known_hash
    and u.email = any(v_demo_emails);
end;
$$;
