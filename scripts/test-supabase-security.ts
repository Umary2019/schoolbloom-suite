import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database.types";

const SUPABASE_URL = "https://smxyprskasfyhrceenhh.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_odgXaRw7UcaNI0LqpYRosg_eHbBtjai";
const PASSWORD = "Password123!";

function makeClient() {
  return createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function runSecurityTests() {
  console.log("==================================================================");
  console.log("STARTING DIRECT SUPABASE AUTHENTICATION & RLS SECURITY TESTS");
  console.log("Target Instance:", SUPABASE_URL);
  console.log("==================================================================");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, desc: string) {
    if (condition) {
      console.log(`  ✔ [PASS] ${desc}`);
      passed++;
    } else {
      console.error(`  ✖ [FAIL] ${desc}`);
      failed++;
    }
  }

  // -----------------------------------------------------------------------------
  // TEST 1: AUTHENTICATION LOGIN TEST ACROSS ROLES
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 1] Testing Real Supabase Authentication Across Roles...");
  const rolesToTest = [
    { email: "admin@school.demo", role: "SCHOOL_ADMIN" },
    { email: "principal@school.demo", role: "PRINCIPAL" },
    { email: "exam@school.demo", role: "EXAM_OFFICER" },
    { email: "teacher@school.demo", role: "TEACHER" },
    { email: "teacher.b@school.demo", role: "TEACHER" },
    { email: "formmaster@school.demo", role: "FORM_MASTER" },
    { email: "bursar@school.demo", role: "ACCOUNTANT" },
    { email: "librarian@school.demo", role: "LIBRARIAN" },
    { email: "parent@school.demo", role: "PARENT" },
    { email: "student@school.demo", role: "STUDENT" },
    { email: "schoolb.user@school.demo", role: "SCHOOL_ADMIN" },
  ];

  for (const { email, role } of rolesToTest) {
    const client = makeClient();
    const { data, error } = await client.auth.signInWithPassword({
      email,
      password: PASSWORD,
    });
    assert(!error && !!data.session?.access_token, `Sign-in as ${role} (${email})`);
  }

  // -----------------------------------------------------------------------------
  // TEST 2: SECTION 18 — TENANT / SCHOOL ISOLATION TEST
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 2] Section 18: Tenant / Multi-School Isolation Test...");
  const schoolAClient = makeClient();
  await schoolAClient.auth.signInWithPassword({
    email: "admin@school.demo",
    password: PASSWORD,
  });

  const schoolBClient = makeClient();
  await schoolBClient.auth.signInWithPassword({
    email: "schoolb.user@school.demo",
    password: PASSWORD,
  });

  // School A reads students:
  const { data: studentsA } = await schoolAClient
    .from("students")
    .select("id, first_name, last_name, school_id");
  const hasSchoolBStudentInA =
    studentsA?.some((s) => s.first_name === "Ibrahim" && s.last_name === "Sani") ?? false;
  assert(!hasSchoolBStudentInA, "School A admin cannot see School B student (Ibrahim Sani)");

  // School B reads students:
  const { data: studentsB } = await schoolBClient
    .from("students")
    .select("id, first_name, last_name, school_id");
  const hasSchoolAStudentInB = studentsB?.some((s) => s.first_name === "Ahmad") ?? false;
  assert(!hasSchoolAStudentInB, "School B admin cannot see School A student (Ahmad Bello)");
  assert(
    studentsB &&
      studentsB.length > 0 &&
      studentsB.every((s) => s.school_id === "00000000-0000-0000-0000-000000000002"),
    "School B admin sees only their own school students",
  );

  // School B reads schools table:
  const { data: schoolsForB } = await schoolBClient.from("schools").select("id, name");
  assert(
    schoolsForB?.length === 1 && schoolsForB[0]?.name === "Kaduna Academy",
    "School B user sees only Kaduna Academy",
  );

  // -----------------------------------------------------------------------------
  // TEST 3: SECTION 14 — TEACHER ASSIGNMENT & SCORE ACCESS TEST
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 3] Section 14: Teacher Assignment Isolation Test...");
  const teacherAClient = makeClient();
  await teacherAClient.auth.signInWithPassword({
    email: "teacher@school.demo", // Teacher A (Math)
    password: PASSWORD,
  });

  const teacherBClient = makeClient();
  await teacherBClient.auth.signInWithPassword({
    email: "teacher.b@school.demo", // Teacher B (English)
    password: PASSWORD,
  });

  // Teacher A gets assignments:
  const { data: assignmentsA } = await teacherAClient
    .from("teacher_assignments")
    .select("id, class_subject_id");
  const taA = assignmentsA?.[0]?.id;

  // Teacher B gets assignments:
  const { data: assignmentsB } = await teacherBClient
    .from("teacher_assignments")
    .select("id, class_subject_id");
  const taB = assignmentsB?.[0]?.id;

  // Teacher A attempts to insert score for Teacher B assignment (unauthorized write):
  if (taB) {
    const { error: insertScoreErr } = await teacherAClient.from("scores").insert({
      school_id: "00000000-0000-0000-0000-000000000001",
      student_enrollment_id: "91111111-0000-0000-0000-000000000001",
      teacher_assignment_id: taB,
      assessment_component_id: "33333333-3333-3333-3333-333333333333", // dummy / any
      score: 95,
      status: "DRAFT",
    });
    assert(
      !!insertScoreErr,
      "Database blocks Teacher A from inserting scores for Teacher B assignment (RLS violation)",
    );
  }

  // -----------------------------------------------------------------------------
  // TEST 4: SECTION 16 & 17 — PARENT & STUDENT ACCESS CONTROL
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 4] Section 16 & 17: Parent & Student Access Control...");
  const studentClient = makeClient();
  await studentClient.auth.signInWithPassword({
    email: "student@school.demo",
    password: PASSWORD,
  });

  // Student attempts to insert or update scores (unauthorized write):
  const { error: studentScoreWriteErr } = await studentClient.from("scores").insert({
    school_id: "00000000-0000-0000-0000-000000000001",
    student_enrollment_id: "91111111-0000-0000-0000-000000000001",
    teacher_assignment_id: "e1000000-0000-0000-0000-000000000001",
    assessment_component_id: "33333333-3333-3333-3333-333333333333",
    score: 100,
    status: "DRAFT",
  });
  assert(!!studentScoreWriteErr, "Database blocks Student from inserting/manipulating scores");

  // Student attempts to delete student records:
  const { data: deletedStudent } = await studentClient
    .from("students")
    .delete()
    .eq("id", "81111111-0000-0000-0000-000000000001")
    .select();
  const { data: studentStillExists } = await schoolAClient
    .from("students")
    .select("id")
    .eq("id", "81111111-0000-0000-0000-000000000001")
    .single();
  assert(
    !deletedStudent || deletedStudent.length === 0,
    "Database blocks Student from deleting student records (0 rows deleted)",
  );
  assert(
    !!studentStillExists,
    "Student record remains intact in database after unauthorized delete attempt",
  );

  // Parent attempts to delete school records:
  const parentClient = makeClient();
  await parentClient.auth.signInWithPassword({
    email: "parent@school.demo",
    password: PASSWORD,
  });
  const { data: deletedClasses } = await parentClient
    .from("classes")
    .delete()
    .neq("id", "00000000-0000-0000-0000-000000000000")
    .select();
  const { data: classesStillExist } = await schoolAClient.from("classes").select("id");
  assert(
    !deletedClasses || deletedClasses.length === 0,
    "Database blocks Parent from deleting classes/school records (0 rows deleted)",
  );
  assert(
    (classesStillExist?.length ?? 0) > 0,
    "Classes remain intact in database after unauthorized Parent delete attempt",
  );

  // -----------------------------------------------------------------------------
  // TEST 5: CURRENT USER PROFILE RPC TEST
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 5] Testing get_current_user_profile() RPC...");
  const { data: userProfileRpc, error: rpcErr } = await schoolAClient.rpc(
    "get_current_user_profile",
  );
  assert(!rpcErr && !!userProfileRpc, "Admin calls get_current_user_profile() RPC");
  const rpcData = userProfileRpc as {
    profile?: { full_name?: string };
    membership?: { role?: string; school_name?: string };
  };
  assert(
    rpcData?.profile?.full_name === "GISS Administrator",
    `RPC returns correct profile name (${rpcData?.profile?.full_name})`,
  );
  assert(
    rpcData?.membership?.role === "SCHOOL_ADMIN",
    `RPC returns correct role (${rpcData?.membership?.role})`,
  );
  assert(
    rpcData?.membership?.school_name === "Gombe International Secondary School",
    `RPC returns correct school (${rpcData?.membership?.school_name})`,
  );

  console.log("\n==================================================================");
  console.log(`SECURITY TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("==================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runSecurityTests().catch((err) => {
  console.error("Fatal test error:", err);
  process.exit(1);
});
