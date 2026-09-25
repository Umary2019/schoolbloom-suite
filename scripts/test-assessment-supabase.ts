import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database.types";
import { formatSupabaseError } from "../src/lib/errorUtils";
import { deriveShortName } from "../src/repositories/AssessmentRepository";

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

async function runAssessmentTests() {
  console.log("==================================================================");
  console.log("STARTING SUPABASE ASSESSMENT MODULE INTEGRATION & SECURITY TESTS");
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

  const schoolAId = "00000000-0000-0000-0000-000000000001";
  const schoolBId = "00000000-0000-0000-0000-000000000002";
  const sessionId = "11111111-1111-1111-1111-111111111111";
  const termId = "22222222-2222-2222-2222-222222222222";
  const seededSchemeId = "33333333-3333-3333-3333-333333333333";

  const adminClient = makeClient();
  const examOfficerClient = makeClient();
  const teacherClient = makeClient();
  const studentClient = makeClient();
  const parentClient = makeClient();
  const schoolBClient = makeClient();

  // -----------------------------------------------------------------------------
  // SECTION 1: AUTHENTICATION
  // -----------------------------------------------------------------------------
  console.log("\n[SECTION 1] Authenticating Test Users Across Roles & Schools...");
  const { data: adminAuth } = await adminClient.auth.signInWithPassword({
    email: "admin@school.demo",
    password: PASSWORD,
  });
  assert(!!adminAuth.user?.id, "School A Admin authenticated");

  const { data: examAuth } = await examOfficerClient.auth.signInWithPassword({
    email: "exam@school.demo",
    password: PASSWORD,
  });
  assert(!!examAuth.user?.id, "School A Exam Officer authenticated");

  const { data: teacherAuth } = await teacherClient.auth.signInWithPassword({
    email: "teacher@school.demo",
    password: PASSWORD,
  });
  assert(!!teacherAuth.user?.id, "School A Teacher authenticated");

  const { data: studentAuth } = await studentClient.auth.signInWithPassword({
    email: "student@school.demo",
    password: PASSWORD,
  });
  assert(!!studentAuth.user?.id, "School A Student authenticated");

  const { data: parentAuth } = await parentClient.auth.signInWithPassword({
    email: "parent@school.demo",
    password: PASSWORD,
  });
  assert(!!parentAuth.user?.id, "School A Parent authenticated");

  const { data: schoolBAuth } = await schoolBClient.auth.signInWithPassword({
    email: "schoolb.user@school.demo",
    password: PASSWORD,
  });
  assert(!!schoolBAuth.user?.id, "School B Admin authenticated");

  // -----------------------------------------------------------------------------
  // SECTION 2: SEEDED ASSESSMENT SCHEMES & COMPONENTS VISIBILITY
  // -----------------------------------------------------------------------------
  console.log("\n[SECTION 2] Verifying Seeded Assessment Schemes and Components...");

  const { data: adminSchemes, error: adminSchErr } = await adminClient
    .from("assessment_schemes")
    .select("*")
    .eq("id", seededSchemeId);
  assert(!adminSchErr && adminSchemes?.length === 1, "Admin can read seeded assessment scheme");
  assert(adminSchemes?.[0].total_marks === 100, "Seeded assessment scheme total marks is 100");

  const { data: seededComps, error: seededCompsErr } = await adminClient
    .from("assessment_components")
    .select("*")
    .eq("assessment_scheme_id", seededSchemeId)
    .order("sequence_no", { ascending: true });
  assert(
    !seededCompsErr && seededComps?.length === 4,
    "Admin can read 4 seeded assessment components",
  );

  // Verify short name helper
  assert(deriveShortName("CA 1") === "CA1", "deriveShortName resolves CA 1 to CA1");
  assert(deriveShortName("Examination") === "EXAM", "deriveShortName resolves Examination to EXAM");
  assert(deriveShortName("Assignment") === "ASG", "deriveShortName resolves Assignment to ASG");

  // -----------------------------------------------------------------------------
  // SECTION 3: READ PERMISSIONS FOR ALL SCHOOL A MEMBERS
  // -----------------------------------------------------------------------------
  console.log("\n[SECTION 3] Verifying Read Access Across School A Roles...");

  const { data: examSchemes } = await examOfficerClient
    .from("assessment_schemes")
    .select("*")
    .eq("school_id", schoolAId);
  assert((examSchemes?.length ?? 0) >= 1, "Exam Officer can read School A schemes");

  const { data: teacherSchemes } = await teacherClient
    .from("assessment_schemes")
    .select("*")
    .eq("school_id", schoolAId);
  assert((teacherSchemes?.length ?? 0) >= 1, "Teacher can read School A schemes");

  const { data: studentSchemes } = await studentClient
    .from("assessment_schemes")
    .select("*")
    .eq("school_id", schoolAId);
  assert((studentSchemes?.length ?? 0) >= 1, "Student can read School A schemes");

  const { data: parentSchemes } = await parentClient
    .from("assessment_schemes")
    .select("*")
    .eq("school_id", schoolAId);
  assert((parentSchemes?.length ?? 0) >= 1, "Parent can read School A schemes");

  const { data: teacherComps } = await teacherClient
    .from("assessment_components")
    .select("*")
    .eq("assessment_scheme_id", seededSchemeId);
  assert((teacherComps?.length ?? 0) === 4, "Teacher can read School A assessment components");

  // -----------------------------------------------------------------------------
  // SECTION 4: TENANT ISOLATION (SCHOOL A VS SCHOOL B)
  // -----------------------------------------------------------------------------
  console.log("\n[SECTION 4] Verifying Multi-School Tenant Isolation...");

  const { data: schoolBSchemes } = await schoolBClient
    .from("assessment_schemes")
    .select("*")
    .eq("id", seededSchemeId);
  assert(schoolBSchemes?.length === 0, "School B cannot view School A seeded assessment scheme");

  const { data: schoolBComps } = await schoolBClient
    .from("assessment_components")
    .select("*")
    .eq("assessment_scheme_id", seededSchemeId);
  assert(schoolBComps?.length === 0, "School B cannot view School A assessment components");

  // Attempt cross-tenant insert: School B attempts to insert a scheme targeting School A
  const { error: crossTenantInsertErr } = await schoolBClient.from("assessment_schemes").insert({
    school_id: schoolAId,
    name: "Illicit Cross Tenant Scheme",
    total_marks: 100,
    status: "ACTIVE",
  });
  assert(!!crossTenantInsertErr, "RLS blocks School B from inserting a scheme into School A");

  // -----------------------------------------------------------------------------
  // SECTION 5: ROLE-BASED MUTATION RESTRICTIONS (STAFF MANAGE)
  // -----------------------------------------------------------------------------
  console.log("\n[SECTION 5] Verifying Role-Based Mutation Restrictions...");

  // Teacher cannot create scheme
  const { error: teacherSchemeCreateErr } = await teacherClient.from("assessment_schemes").insert({
    school_id: schoolAId,
    name: "Teacher Unauthorized Scheme",
    total_marks: 100,
    status: "ACTIVE",
  });
  assert(!!teacherSchemeCreateErr, "Teacher is blocked by RLS from creating assessment schemes");

  // Student cannot create scheme
  const { error: studentSchemeCreateErr } = await studentClient.from("assessment_schemes").insert({
    school_id: schoolAId,
    name: "Student Unauthorized Scheme",
    total_marks: 100,
    status: "ACTIVE",
  });
  assert(!!studentSchemeCreateErr, "Student is blocked by RLS from creating assessment schemes");

  // Parent cannot create component
  const { error: parentCompCreateErr } = await parentClient.from("assessment_components").insert({
    assessment_scheme_id: seededSchemeId,
    name: "Parent Unauthorized Comp",
    max_score: 10,
    sequence_no: 99,
    is_exam: false,
  });
  assert(!!parentCompCreateErr, "Parent is blocked by RLS from adding assessment components");

  // Teacher cannot delete component
  if (seededComps && seededComps.length > 0) {
    const targetCompId = seededComps[0].id;
    const { count } = await teacherClient
      .from("assessment_components")
      .delete({ count: "exact" })
      .eq("id", targetCompId);
    assert(count === 0, "Teacher delete operation affects 0 rows due to RLS staff manage policy");

    const { data: stillExists } = await adminClient
      .from("assessment_components")
      .select("id")
      .eq("id", targetCompId);
    assert(
      stillExists?.length === 1,
      "Target component was NOT deleted and remains protected by RLS",
    );
  }

  // -----------------------------------------------------------------------------
  // SECTION 6: EXAM OFFICER & ADMIN SCHEME LIFECYCLE (CRUD & REORDER)
  // -----------------------------------------------------------------------------
  console.log(
    "\n[SECTION 6] Testing Complete Scheme & Component Lifecycle (Exam Officer & Admin)...",
  );

  // Exam Officer creates a new assessment scheme
  const testSchemeName = `Junior Assessment Scheme ${Date.now()}`;
  const { data: newScheme, error: createSchErr } = await examOfficerClient
    .from("assessment_schemes")
    .insert({
      school_id: schoolAId,
      name: testSchemeName,
      academic_session_id: sessionId,
      term_id: termId,
      total_marks: 100,
      status: "ACTIVE",
    })
    .select("id")
    .single();

  assert(
    !createSchErr && !!newScheme?.id,
    "Exam Officer can successfully create assessment scheme",
  );
  const testSchemeId = newScheme?.id;

  if (testSchemeId) {
    // Add components
    const { data: comp1, error: comp1Err } = await examOfficerClient
      .from("assessment_components")
      .insert({
        assessment_scheme_id: testSchemeId,
        name: "Test CA 1",
        max_score: 20,
        sequence_no: 1,
        is_exam: false,
        weight: 1.0,
      })
      .select("id")
      .single();
    assert(!comp1Err && !!comp1?.id, "Exam Officer can add Component 1 (Test CA 1, 20 marks)");

    const { data: comp2, error: comp2Err } = await examOfficerClient
      .from("assessment_components")
      .insert({
        assessment_scheme_id: testSchemeId,
        name: "Test CA 2",
        max_score: 20,
        sequence_no: 2,
        is_exam: false,
        weight: 1.0,
      })
      .select("id")
      .single();
    assert(!comp2Err && !!comp2?.id, "Exam Officer can add Component 2 (Test CA 2, 20 marks)");

    const { data: compExam, error: examCompErr } = await examOfficerClient
      .from("assessment_components")
      .insert({
        assessment_scheme_id: testSchemeId,
        name: "Test Terminal Exam",
        max_score: 60,
        sequence_no: 3,
        is_exam: true,
        weight: 1.0,
      })
      .select("id")
      .single();
    assert(
      !examCompErr && !!compExam?.id,
      "Exam Officer can add Terminal Exam Component (60 marks)",
    );

    // Validation: Max score must be > 0
    const { error: invalidScoreErr } = await examOfficerClient
      .from("assessment_components")
      .insert({
        assessment_scheme_id: testSchemeId,
        name: "Invalid Zero Score Comp",
        max_score: 0,
        sequence_no: 4,
        is_exam: false,
      });
    assert(!!invalidScoreErr, "Validation rejects component with max_score <= 0");
    const formattedScoreErr = formatSupabaseError(invalidScoreErr);
    assert(
      formattedScoreErr.includes("greater than zero") ||
        formattedScoreErr.includes("violates a validation rule"),
      "Error formatting produces clean user-friendly validation error message",
    );

    // Validation: Duplicate component name in same scheme rejected
    const { error: duplicateNameErr } = await examOfficerClient
      .from("assessment_components")
      .insert({
        assessment_scheme_id: testSchemeId,
        name: "Test CA 1",
        max_score: 15,
        sequence_no: 4,
        is_exam: false,
      });
    assert(!!duplicateNameErr, "Validation rejects duplicate component name in the same scheme");
    const formattedDupErr = formatSupabaseError(duplicateNameErr);
    assert(
      formattedDupErr.includes("already exists in this scheme") ||
        formattedDupErr.includes("unique details"),
      "Error formatting produces clean message for duplicate component name",
    );

    // Update component
    const { error: updateCompErr } = await adminClient
      .from("assessment_components")
      .update({
        max_score: 25,
        name: "Test CA 1 (Updated)",
      })
      .eq("id", comp1!.id);
    assert(!updateCompErr, "Admin can update component details");

    // Component Reordering
    const { error: reorder1Err } = await adminClient
      .from("assessment_components")
      .update({ sequence_no: 2 })
      .eq("id", comp1!.id);
    const { error: reorder2Err } = await adminClient
      .from("assessment_components")
      .update({ sequence_no: 1 })
      .eq("id", comp2!.id);
    assert(!reorder1Err && !reorder2Err, "Component sequence ordering updated successfully");

    // Verify ordering query
    const { data: reordered } = await adminClient
      .from("assessment_components")
      .select("id, sequence_no")
      .eq("assessment_scheme_id", testSchemeId)
      .order("sequence_no", { ascending: true });
    assert(reordered?.[0].id === comp2!.id, "Reordered list reflects new sequence order");

    // Delete component
    const { error: deleteCompErr } = await examOfficerClient
      .from("assessment_components")
      .delete()
      .eq("id", comp1!.id);
    assert(!deleteCompErr, "Exam Officer can delete an assessment component");

    // Clean up test scheme (cascade deletes remaining test components)
    const { error: cleanSchemeErr } = await adminClient
      .from("assessment_schemes")
      .delete()
      .eq("id", testSchemeId);
    assert(!cleanSchemeErr, "Cleaned up test assessment scheme");

    const { data: remainingComps } = await adminClient
      .from("assessment_components")
      .select("id")
      .eq("assessment_scheme_id", testSchemeId);
    assert(remainingComps?.length === 0, "Cascade delete cleaned up child components");
  }

  // -----------------------------------------------------------------------------
  // SECTION 7: SCHOOL B INDEPENDENT SCHEME CREATION & ISOLATION
  // -----------------------------------------------------------------------------
  console.log("\n[SECTION 7] Verifying School B Independent Scheme Operations...");

  const { data: bScheme, error: bSchemeErr } = await schoolBClient
    .from("assessment_schemes")
    .insert({
      school_id: schoolBId,
      name: "Kaduna Academy Term Scheme",
      total_marks: 100,
      status: "ACTIVE",
    })
    .select("id")
    .single();

  assert(!bSchemeErr && !!bScheme?.id, "School B Admin can create their own assessment scheme");

  if (bScheme?.id) {
    const { data: bComp, error: bCompErr } = await schoolBClient
      .from("assessment_components")
      .insert({
        assessment_scheme_id: bScheme.id,
        name: "Mid-Term Test",
        max_score: 30,
        sequence_no: 1,
        is_exam: false,
      })
      .select("id")
      .single();
    assert(!bCompErr && !!bComp?.id, "School B Admin can add component to their scheme");

    // Verify School A cannot see School B's newly created scheme
    const { data: aViewBScheme } = await adminClient
      .from("assessment_schemes")
      .select("id")
      .eq("id", bScheme.id);
    assert(aViewBScheme?.length === 0, "School A cannot view School B newly created scheme");

    // Clean up School B scheme
    await schoolBClient.from("assessment_schemes").delete().eq("id", bScheme.id);
  }

  // -----------------------------------------------------------------------------
  // SUMMARY
  // -----------------------------------------------------------------------------
  console.log("\n==================================================================");
  console.log(`ASSESSMENT INTEGRATION TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("==================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runAssessmentTests().catch((err) => {
  console.error("Fatal test execution error:", err);
  process.exit(1);
});
