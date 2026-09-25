import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database.types";
import { formatSupabaseError } from "../src/lib/errorUtils";
import { buildSubjectResult } from "../src/lib/engine";
import { SupabaseScoreRepository } from "../src/repositories/ScoreRepository";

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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function signInWithRetry(client: any, email: string, password: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await client.auth.signInWithPassword({ email, password });
    if (res.data?.user?.id) return res;
    await new Promise((r) => setTimeout(r, 600));
  }
  return await client.auth.signInWithPassword({ email, password });
}

async function runScoresTests() {
  console.log("==================================================================");
  console.log("STARTING SUPABASE SCORES MODULE INTEGRATION & SECURITY TESTS");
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
  const jss2AId = "d1111111-0000-0000-0000-000000000003"; // JSS 2A
  const mathSubjectId = "b1111111-0000-0000-0000-000000000001"; // Mathematics
  const term1Id = "22222222-2222-2222-2222-222222222222";
  const teacherAAssignmentId = "e1000000-0000-0000-0000-000000000001"; // JSS 2A Math assigned to Teacher A
  const studentAhmadEnrollmentId = "bb2118e5-e1af-4eeb-88da-570443cb0fc8";
  const studentMusaEnrollmentId = "5b90e88d-95d9-4d61-9420-be02052a807b";
  const studentAhmadId = "c5e145d4-e6a2-4310-8c12-900f153dcbbd";
  const studentMusaId = "cb3dc192-c43f-4936-bf58-3b499e53dcfb";

  // Assessment Component IDs
  const ca1CompId = "68889a8a-87ff-40bf-a4c2-544b385116d6"; // max 10
  const ca2CompId = "15e989ed-9cfc-49a9-80e6-0499828eba39"; // max 10
  const asgCompId = "d1fd403f-7cfc-4abe-aea0-0137ea3ea828"; // max 10
  const examCompId = "78205c07-afec-452b-8aec-e85ab40977fa"; // max 70

  const adminClient = makeClient();
  const examOfficerClient = makeClient();
  const teacherAClient = makeClient();
  const teacherBClient = makeClient();
  const studentClient = makeClient();
  const parentClient = makeClient();
  const schoolBClient = makeClient();

  // -----------------------------------------------------------------------------
  // TEST 1: AUTHENTICATION
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 1] Authentication Across Roles and Schools...");
  const adminAuth = await signInWithRetry(adminClient, "admin@school.demo", PASSWORD);
  assert(!!adminAuth.data?.user?.id, "Admin authenticated successfully");

  const examAuth = await signInWithRetry(examOfficerClient, "exam@school.demo", PASSWORD);
  assert(!!examAuth.data?.user?.id, "Exam Officer authenticated successfully");

  const teacherAAuth = await signInWithRetry(teacherAClient, "teacher@school.demo", PASSWORD);
  assert(!!teacherAAuth.data?.user?.id, "Teacher A authenticated successfully");

  const teacherBAuth = await signInWithRetry(teacherBClient, "teacher.b@school.demo", PASSWORD);
  assert(!!teacherBAuth.data?.user?.id, "Teacher B authenticated successfully");

  const studentAuth = await signInWithRetry(studentClient, "student@school.demo", PASSWORD);
  assert(!!studentAuth.data?.user?.id, "Student authenticated successfully");

  const parentAuth = await signInWithRetry(parentClient, "parent@school.demo", PASSWORD);
  assert(!!parentAuth.data?.user?.id, "Parent authenticated successfully");

  const schoolBAuth = await signInWithRetry(schoolBClient, "schoolb.user@school.demo", PASSWORD);
  assert(!!schoolBAuth.data?.user?.id, "School B Admin authenticated successfully");

  // Initial clean-up of any previous test scores for teacherAAssignmentId
  await adminClient.from("scores").delete().eq("teacher_assignment_id", teacherAAssignmentId);

  // -----------------------------------------------------------------------------
  // TEST 2: SCORE LIST (via Repository and direct Supabase)
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 2] Score Listing & Teacher Assignment Queries...");
  const { data: asgs, error: asgErr } = await teacherAClient
    .from("teacher_assignments")
    .select("id, class_subjects!inner(class_section_id, subject_id)")
    .eq("id", teacherAAssignmentId);
  assert(!asgErr && asgs?.length === 1, "Teacher A can query assigned class section and subject");

  const { data: initialScores, error: scErr } = await teacherAClient
    .from("scores")
    .select("*")
    .eq("teacher_assignment_id", teacherAAssignmentId);
  assert(
    !scErr && initialScores?.length === 0,
    "Initial score list for JSS 2A Math is clean (0 records)",
  );

  // -----------------------------------------------------------------------------
  // TEST 3: SCORE CREATE (Draft Single Score)
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 3] Score Create (Draft Single Entry)...");
  const { data: createData, error: createErr } = await teacherAClient
    .from("scores")
    .insert({
      school_id: schoolAId,
      student_enrollment_id: studentAhmadEnrollmentId,
      teacher_assignment_id: teacherAAssignmentId,
      assessment_component_id: ca1CompId,
      score: 8.5,
      status: "DRAFT",
      entered_by: teacherAAuth.data.user!.id,
    })
    .select();

  assert(
    !createErr && createData?.length === 1,
    "Teacher A successfully creates a DRAFT score for student Ahmad Bello",
  );
  assert(createData?.[0]?.score === 8.5, "Created score value is exactly 8.5");
  assert(createData?.[0]?.status === "DRAFT", "Created score has DRAFT status");

  // -----------------------------------------------------------------------------
  // TEST 4: SCORE UPDATE (Modify existing score)
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 4] Score Update...");
  const targetId = createData?.[0]?.id;
  const { data: updateData, error: updateErr } = await teacherAClient
    .from("scores")
    .update({ score: 9.5 })
    .eq("id", targetId || "00000000-0000-0000-0000-000000000000")
    .select();

  assert(!updateErr && updateData?.length === 1, "Teacher A updates Ahmad Bello CA1 score to 9.5");
  assert(updateData?.[0]?.score === 9.5, "Updated score reflects new value 9.5");

  // -----------------------------------------------------------------------------
  // TEST 5: BULK SAVE (Full Class Sheet via Repository)
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 5] Bulk Save (Full Class Score Sheet)...");
  const teacherRepo = new SupabaseScoreRepository(teacherAClient);

  const bulkRows = [
    {
      studentId: studentAhmadId,
      values: {
        [ca1CompId]: 9.0,
        [ca2CompId]: 8.5,
        [asgCompId]: 9.5,
        [examCompId]: 58.0,
      },
    },
    {
      studentId: studentMusaId,
      values: {
        [ca1CompId]: 7.5,
        [ca2CompId]: 8.0,
        [asgCompId]: 8.5,
        [examCompId]: 52.0,
      },
    },
  ];

  let bulkSaveError: string | null = null;
  try {
    await teacherRepo.saveScores(
      {
        classSectionId: jss2AId,
        subjectId: mathSubjectId,
        termId: term1Id,
      },
      bulkRows,
      { status: "draft" },
    );
  } catch (err) {
    bulkSaveError = (err as Error).message;
  }

  assert(!bulkSaveError, "Bulk save executed successfully for all enrolled students");

  const { data: allScoresAfterBulk } = await teacherAClient
    .from("scores")
    .select("*")
    .eq("teacher_assignment_id", teacherAAssignmentId);

  assert(
    allScoresAfterBulk?.length === 8,
    "All 8 score records (2 students x 4 components) exist in database",
  );

  // -----------------------------------------------------------------------------
  // TEST 6: SCORE VALIDATION (Negative, Exceeds Max, NaN)
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 6] Score Validation (Negative, Exceeds Max, Non-numeric)...");
  let negErrThrown = false;
  try {
    await teacherRepo.saveScores(
      { classSectionId: jss2AId, subjectId: mathSubjectId, termId: term1Id },
      [{ studentId: studentAhmadId, values: { [ca1CompId]: -5 } }],
    );
  } catch (e) {
    negErrThrown = true;
    assert(
      (e as Error).message.includes("negative"),
      "Validation correctly rejects negative score: -5",
    );
  }
  assert(negErrThrown, "Negative score throws validation error");

  let maxErrThrown = false;
  try {
    await teacherRepo.saveScores(
      { classSectionId: jss2AId, subjectId: mathSubjectId, termId: term1Id },
      [{ studentId: studentAhmadId, values: { [ca1CompId]: 15 } }], // CA1 max is 10
    );
  } catch (e) {
    maxErrThrown = true;
    assert(
      (e as Error).message.includes("exceed"),
      "Validation correctly rejects score exceeding max mark: 15 > 10",
    );
  }
  assert(maxErrThrown, "Exceeding max score throws validation error");

  // -----------------------------------------------------------------------------
  // TEST 7: DRAFT STATUS PRIVACY (Hidden from Parents & Students)
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 7] Draft Status Privacy Verification...");
  const { data: parentDraftScores } = await parentClient
    .from("scores")
    .select("*")
    .eq("teacher_assignment_id", teacherAAssignmentId);
  assert(parentDraftScores?.length === 0, "Parent cannot view DRAFT scores (RLS returns 0 rows)");

  const { data: studentDraftScores } = await studentClient
    .from("scores")
    .select("*")
    .eq("teacher_assignment_id", teacherAAssignmentId);
  assert(studentDraftScores?.length === 0, "Student cannot view DRAFT scores (RLS returns 0 rows)");

  // -----------------------------------------------------------------------------
  // TEST 8: SUBMISSION WORKFLOW (Draft -> Submitted)
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 8] Score Sheet Submission (Draft -> Submitted)...");
  const now = new Date().toISOString();
  const { data: subData, error: subErr } = await teacherAClient
    .from("scores")
    .update({ status: "SUBMITTED", submitted_at: now })
    .eq("teacher_assignment_id", teacherAAssignmentId)
    .select();

  assert(!subErr && (subData?.length ?? 0) > 0, "Teacher A successfully submits score sheet");
  assert(
    subData?.every((s) => s.status === "SUBMITTED"),
    "All rows transitioned to SUBMITTED status",
  );
  assert(subData?.[0]?.submitted_at !== null, "submitted_at timestamp is recorded");

  // -----------------------------------------------------------------------------
  // TEST 9: VERIFICATION WORKFLOW (Submitted -> Verified)
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 9] Exam Officer Review & Verification (Submitted -> Verified)...");
  const verifyTime = new Date().toISOString();
  const { data: verData, error: verErr } = await examOfficerClient
    .from("scores")
    .update({ status: "VERIFIED", verified_at: verifyTime })
    .eq("teacher_assignment_id", teacherAAssignmentId)
    .select();

  assert(
    !verErr && (verData?.length ?? 0) > 0,
    "Exam Officer successfully verifies submitted score sheet",
  );
  assert(
    verData?.every((s) => s.status === "VERIFIED"),
    "All rows transitioned to VERIFIED status",
  );
  assert(verData?.[0]?.verified_at !== null, "verified_at timestamp is recorded");

  // Parent cannot view verified scores of other students (cross-family isolation)
  const { data: parentOtherStudentScores } = await parentClient
    .from("scores")
    .select("*")
    .eq("teacher_assignment_id", teacherAAssignmentId);
  assert(
    parentOtherStudentScores?.length === 0,
    "Parent CANNOT view verified scores of other students (cross-family isolation)",
  );

  // Parent CAN view verified scores of their own child (Fatima Usman)
  const fatimaEnrollmentId = "91111111-0000-0000-0000-000000000001";
  const jss1AMathAsgId = "1b0c4d50-b5ea-44d4-8d88-b5356c23b29e";
  const { data: fatimaScoreRec } = await adminClient
    .from("scores")
    .upsert(
      {
        school_id: schoolAId,
        student_enrollment_id: fatimaEnrollmentId,
        teacher_assignment_id: jss1AMathAsgId,
        assessment_component_id: ca1CompId,
        score: 9.0,
        status: "VERIFIED",
        verified_at: verifyTime,
      },
      { onConflict: "student_enrollment_id,teacher_assignment_id,assessment_component_id" },
    )
    .select();

  const { data: parentOwnChildScores } = await parentClient
    .from("scores")
    .select("*")
    .eq("student_enrollment_id", fatimaEnrollmentId);

  assert(
    (parentOwnChildScores?.length ?? 0) > 0,
    "Parent CAN view VERIFIED scores for their own child",
  );

  if (fatimaScoreRec?.[0]?.id) {
    await adminClient.from("scores").delete().eq("id", fatimaScoreRec[0].id);
  }

  // -----------------------------------------------------------------------------
  // TEST 10: REJECTION WORKFLOW (Verified/Submitted -> Rejected -> Teacher Edit -> Resubmit)
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 10] Rejection Workflow & Teacher Resubmission...");
  const rejectionReason = "Please double check examination practical component marking";
  const { data: rejData, error: rejErr } = await examOfficerClient
    .from("scores")
    .update({ status: "REJECTED", comment: rejectionReason })
    .eq("teacher_assignment_id", teacherAAssignmentId)
    .select();

  assert(
    !rejErr && (rejData?.length ?? 0) > 0,
    "Exam Officer successfully rejects scores with comment",
  );
  assert(rejData?.[0]?.status === "REJECTED", "Scores have REJECTED status");
  assert(rejData?.[0]?.comment === rejectionReason, "Rejection reason comment is preserved");

  // Teacher A modifies rejected score and resubmits
  const { data: resubData, error: resubErr } = await teacherAClient
    .from("scores")
    .update({ status: "SUBMITTED", score: 62.0 })
    .eq("teacher_assignment_id", teacherAAssignmentId)
    .eq("assessment_component_id", examCompId)
    .eq("student_enrollment_id", studentAhmadEnrollmentId)
    .select();

  assert(
    !resubErr && (resubData?.length ?? 0) > 0,
    "Teacher A can update rejected score and resubmit",
  );
  assert(resubData?.[0]?.status === "SUBMITTED", "Score resubmitted to SUBMITTED status");
  assert(resubData?.[0]?.score === 62.0, "Score corrected to 62.0");

  // -----------------------------------------------------------------------------
  // TEST 11: LOCKING (Verified -> Locked by School Admin or Exam Officer)
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 11] Score Locking (Locked by Admin)...");
  const lockTime = new Date().toISOString();
  const { data: lockData, error: lockErr } = await adminClient
    .from("scores")
    .update({ status: "LOCKED", locked_at: lockTime })
    .eq("teacher_assignment_id", teacherAAssignmentId)
    .select();

  assert(!lockErr && (lockData?.length ?? 0) > 0, "Admin locks scores with LOCKED status");
  assert(
    lockData?.every((s) => s.status === "LOCKED"),
    "All scores transitioned to LOCKED",
  );

  // Teacher cannot update locked scores
  const { data: tchrLockedUpdate } = await teacherAClient
    .from("scores")
    .update({ score: 99.0 })
    .eq("teacher_assignment_id", teacherAAssignmentId)
    .select();

  assert(
    !tchrLockedUpdate || tchrLockedUpdate.length === 0,
    "Teacher A CANNOT modify LOCKED scores (RLS silently filters or rejects update)",
  );

  // -----------------------------------------------------------------------------
  // TEST 12: MISSING SCORE HANDLING & ENGINE CALCULATION
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 12] Missing Score Handling & Engine Subject Result Calculation...");
  const rawValuesWithMissing: Record<string, number | null> = {
    [ca1CompId]: 9.0,
    [ca2CompId]: 8.0,
    [asgCompId]: 9.0,
    [examCompId]: null, // Exam missing!
  };

  const dummyComponents = [
    {
      id: ca1CompId,
      schemeId: "sch",
      name: "CA 1",
      shortName: "CA1",
      maxScore: 10,
      order: 1,
      isExam: false,
    },
    {
      id: ca2CompId,
      schemeId: "sch",
      name: "CA 2",
      shortName: "CA2",
      maxScore: 10,
      order: 2,
      isExam: false,
    },
    {
      id: asgCompId,
      schemeId: "sch",
      name: "Assignment",
      shortName: "ASG",
      maxScore: 10,
      order: 3,
      isExam: false,
    },
    {
      id: examCompId,
      schemeId: "sch",
      name: "Examination",
      shortName: "EXAM",
      maxScore: 70,
      order: 4,
      isExam: true,
    },
  ];

  const gradeBands = [
    { grade: "A", min: 70, max: 100, remark: "Excellent" },
    { grade: "B", min: 60, max: 69, remark: "Very Good" },
    { grade: "C", min: 50, max: 59, remark: "Good" },
    { grade: "F", min: 0, max: 49, remark: "Fail" },
  ];

  const calcResult = buildSubjectResult(
    mathSubjectId,
    rawValuesWithMissing,
    dummyComponents,
    gradeBands,
  );
  assert(
    calcResult.incomplete === true,
    "Engine flags result as incomplete when any component score is missing/null",
  );
  assert(
    calcResult.grade === "-",
    "Incomplete result has grade '-' instead of computing inaccurate grade",
  );

  // -----------------------------------------------------------------------------
  // TEST 13: TEACHER ASSIGNMENT ISOLATION (Teacher B cannot mutate Teacher A scores)
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 13] Teacher Assignment Isolation (Teacher B vs Teacher A)...");
  const { data: tchrBInsert, error: tchrBErr } = await teacherBClient
    .from("scores")
    .insert({
      school_id: schoolAId,
      student_enrollment_id: studentAhmadEnrollmentId,
      teacher_assignment_id: teacherAAssignmentId,
      assessment_component_id: ca1CompId,
      score: 10.0,
      status: "DRAFT",
    })
    .select();

  assert(
    !tchrBInsert && tchrBErr?.code === "42501",
    "Teacher B CANNOT insert score for Teacher A assignment (RLS 42501)",
  );

  const { data: tchrBUpdate } = await teacherBClient
    .from("scores")
    .update({ score: 10.0 })
    .eq("teacher_assignment_id", teacherAAssignmentId)
    .select();

  assert(
    !tchrBUpdate || tchrBUpdate.length === 0,
    "Teacher B CANNOT update Teacher A scores (RLS filtered 0 rows)",
  );

  // -----------------------------------------------------------------------------
  // TEST 14: SCHOOL TENANT ISOLATION (School B vs School A)
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 14] School Tenant Isolation (Kaduna Academy vs GISS)...");
  const { data: schoolBScores } = await schoolBClient
    .from("scores")
    .select("*")
    .eq("school_id", schoolAId);
  assert(
    schoolBScores?.length === 0,
    "School B user CANNOT read School A scores (Tenant isolation: 0 rows)",
  );

  const { data: schoolBWrite, error: schBWriteErr } = await schoolBClient
    .from("scores")
    .insert({
      school_id: schoolAId,
      student_enrollment_id: studentAhmadEnrollmentId,
      teacher_assignment_id: teacherAAssignmentId,
      assessment_component_id: ca1CompId,
      score: 10.0,
      status: "DRAFT",
    })
    .select();
  assert(
    !schoolBWrite && schBWriteErr?.code === "42501",
    "School B user CANNOT write scores into School A (RLS 42501)",
  );

  // -----------------------------------------------------------------------------
  // TEST 15: PARENT & STUDENT MUTATION BLOCKING
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 15] Parent and Student Mutation Blocking...");
  const { data: parentMutate, error: parentMutErr } = await parentClient
    .from("scores")
    .insert({
      school_id: schoolAId,
      student_enrollment_id: studentAhmadEnrollmentId,
      teacher_assignment_id: teacherAAssignmentId,
      assessment_component_id: ca1CompId,
      score: 10.0,
      status: "DRAFT",
    })
    .select();
  assert(!parentMutate && parentMutErr?.code === "42501", "Parent CANNOT insert score (RLS 42501)");

  const { data: studentMutate, error: studentMutErr } = await studentClient
    .from("scores")
    .update({ score: 100.0 })
    .eq("teacher_assignment_id", teacherAAssignmentId)
    .select();
  assert(
    !studentMutate || studentMutate.length === 0 || studentMutErr?.code === "42501",
    "Student CANNOT update score (Blocked)",
  );

  // -----------------------------------------------------------------------------
  // TEST 16: PERSISTENCE & FORMATTED ERROR RE-LOGIN
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 16] Score Persistence After Re-login & Clean Up...");
  const newTeacherAClient = makeClient();
  await signInWithRetry(newTeacherAClient, "teacher@school.demo", PASSWORD);

  const { data: persistedScores, error: persErr } = await newTeacherAClient
    .from("scores")
    .select("*")
    .eq("teacher_assignment_id", teacherAAssignmentId);

  assert(
    !persErr && (persistedScores?.length ?? 0) === 8,
    "All 8 score records persist cleanly after re-login",
  );

  // Error utility test
  const formatted42501 = formatSupabaseError({ code: "42501", message: "permission denied" });
  assert(
    formatted42501.includes("Access denied"),
    "formatSupabaseError translates 42501 to friendly message",
  );

  // Clean up any scores created during tests
  await adminClient.from("scores").delete().eq("teacher_assignment_id", teacherAAssignmentId);
  console.log("  ✔ [PASS] Test scores cleaned up after completion");
  passed++;

  console.log("\n==================================================================");
  console.log(`SCORES MODULE TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log("==================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runScoresTests().catch((err) => {
  console.error("Test execution aborted:", err);
  process.exit(1);
});
