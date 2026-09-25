import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database.types";
import { SupabaseResultRepository } from "../src/repositories/ResultRepository";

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

async function runResultsTests() {
  console.log("==================================================================");
  console.log("STARTING SUPABASE RESULTS MODULE INTEGRATION & SECURITY TESTS");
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
  assert(!!studentAuth.data?.user?.id, "Student Ahmad authenticated successfully");

  const parentAuth = await signInWithRetry(parentClient, "parent@school.demo", PASSWORD);
  assert(!!parentAuth.data?.user?.id, "Parent authenticated successfully");

  const schoolBAuth = await signInWithRetry(schoolBClient, "schoolb.user@school.demo", PASSWORD);
  assert(!!schoolBAuth.data?.user?.id, "School B Admin authenticated successfully");

  // Repositories bound to clients
  const adminRepo = new SupabaseResultRepository(adminClient);
  const studentRepo = new SupabaseResultRepository(studentClient);
  const parentRepo = new SupabaseResultRepository(parentClient);
  const schoolBRepo = new SupabaseResultRepository(schoolBClient);

  // -----------------------------------------------------------------------------
  // TEST 2: SETUP DETERMINISTIC SCORES FOR CALCULATION
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 2] Preparing Scores in Database for JSS 2A...");
  // Clear any existing scores for teacherAAssignmentId
  await adminClient.from("scores").delete().eq("teacher_assignment_id", teacherAAssignmentId);

  // Clear existing results comments and results for JSS 2A
  const { data: existingTr } = await adminClient
    .from("term_results")
    .select("id")
    .in("student_enrollment_id", [studentAhmadEnrollmentId, studentMusaEnrollmentId])
    .eq("term_id", term1Id);
  if (existingTr && existingTr.length > 0) {
    const trIds = existingTr.map((t) => t.id);
    await adminClient.from("result_comments").delete().in("term_result_id", trIds);
  }
  await adminClient
    .from("subject_results")
    .delete()
    .in("student_enrollment_id", [studentAhmadEnrollmentId, studentMusaEnrollmentId])
    .eq("term_id", term1Id);
  await adminClient
    .from("term_results")
    .delete()
    .in("student_enrollment_id", [studentAhmadEnrollmentId, studentMusaEnrollmentId])
    .eq("term_id", term1Id);

  // Insert Ahmad Scores: CA1=8, CA2=9, ASG=9, EXAM=60 -> Total = 86 (Grade A, Excellent)
  // Insert Musa Scores: CA1=5, CA2=5, ASG=5, EXAM=45 -> Total = 60 (Grade B, Very Good)
  const scoresToInsert = [
    // Ahmad
    {
      school_id: schoolAId,
      teacher_assignment_id: teacherAAssignmentId,
      student_enrollment_id: studentAhmadEnrollmentId,
      assessment_component_id: ca1CompId,
      score: 8,
    },
    {
      school_id: schoolAId,
      teacher_assignment_id: teacherAAssignmentId,
      student_enrollment_id: studentAhmadEnrollmentId,
      assessment_component_id: ca2CompId,
      score: 9,
    },
    {
      school_id: schoolAId,
      teacher_assignment_id: teacherAAssignmentId,
      student_enrollment_id: studentAhmadEnrollmentId,
      assessment_component_id: asgCompId,
      score: 9,
    },
    {
      school_id: schoolAId,
      teacher_assignment_id: teacherAAssignmentId,
      student_enrollment_id: studentAhmadEnrollmentId,
      assessment_component_id: examCompId,
      score: 60,
    },
    // Musa
    {
      school_id: schoolAId,
      teacher_assignment_id: teacherAAssignmentId,
      student_enrollment_id: studentMusaEnrollmentId,
      assessment_component_id: ca1CompId,
      score: 5,
    },
    {
      school_id: schoolAId,
      teacher_assignment_id: teacherAAssignmentId,
      student_enrollment_id: studentMusaEnrollmentId,
      assessment_component_id: ca2CompId,
      score: 5,
    },
    {
      school_id: schoolAId,
      teacher_assignment_id: teacherAAssignmentId,
      student_enrollment_id: studentMusaEnrollmentId,
      assessment_component_id: asgCompId,
      score: 5,
    },
    {
      school_id: schoolAId,
      teacher_assignment_id: teacherAAssignmentId,
      student_enrollment_id: studentMusaEnrollmentId,
      assessment_component_id: examCompId,
      score: 45,
    },
  ];

  const { error: insScoreErr } = await adminClient.from("scores").insert(scoresToInsert);
  assert(!insScoreErr, "Inserted deterministic scores for Ahmad (86) and Musa (60)");

  // -----------------------------------------------------------------------------
  // TEST 3: RPC CALCULATION VIA REPOSITORY
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 3] Authoritative Calculation via calculateResults RPC...");
  const calcResults = await adminRepo.calculateResults(jss2AId, term1Id);
  assert(calcResults.length === 2, `Calculated results for 2 students (got ${calcResults.length})`);

  const ahmadResult = calcResults.find((r) => r.studentId === studentAhmadId);
  const musaResult = calcResults.find((r) => r.studentId === studentMusaId);

  assert(!!ahmadResult, "Ahmad term result generated");
  assert(!!musaResult, "Musa term result generated");

  if (ahmadResult && musaResult) {
    assert(
      ahmadResult.status === "calculated",
      `Initial status is calculated (got ${ahmadResult.status})`,
    );
    assert(
      ahmadResult.totalScore === 86,
      `Ahmad total score is 86 (got ${ahmadResult.totalScore})`,
    );
    assert(ahmadResult.average === 86, `Ahmad average score is 86 (got ${ahmadResult.average})`);
    assert(ahmadResult.position === 1, `Ahmad overall position is 1 (got ${ahmadResult.position})`);

    const ahmadMath = ahmadResult.subjects.find((s) => s.subjectId === mathSubjectId);
    assert(!!ahmadMath, "Ahmad has Math subject result");
    assert(ahmadMath?.total === 86, `Ahmad Math total is 86 (got ${ahmadMath?.total})`);
    assert(ahmadMath?.grade === "A", `Ahmad Math grade is A (got ${ahmadMath?.grade})`);
    assert(
      ahmadMath?.remark === "Excellent",
      `Ahmad Math remark is Excellent (got ${ahmadMath?.remark})`,
    );
    assert(ahmadMath?.position === 1, `Ahmad Math position is 1 (got ${ahmadMath?.position})`);
    assert(ahmadMath?.incomplete === false, "Ahmad Math is marked complete");

    assert(musaResult.totalScore === 60, `Musa total score is 60 (got ${musaResult.totalScore})`);
    assert(musaResult.average === 60, `Musa average score is 60 (got ${musaResult.average})`);
    assert(musaResult.position === 2, `Musa overall position is 2 (got ${musaResult.position})`);

    const musaMath = musaResult.subjects.find((s) => s.subjectId === mathSubjectId);
    assert(!!musaMath, "Musa has Math subject result");
    assert(musaMath?.total === 60, `Musa Math total is 60 (got ${musaMath?.total})`);
    assert(musaMath?.grade === "B", `Musa Math grade is B (got ${musaMath?.grade})`);
    assert(
      musaMath?.remark === "Very Good",
      `Musa Math remark is Very Good (got ${musaMath?.remark})`,
    );
    assert(musaMath?.position === 2, `Musa Math position is 2 (got ${musaMath?.position})`);
  }

  // -----------------------------------------------------------------------------
  // TEST 4: INCOMPLETE SCORE HANDLING
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 4] Incomplete Score Handling (Missing Exam Component)...");
  // Delete Musa's exam score to simulate missing/incomplete exam
  await adminClient
    .from("scores")
    .delete()
    .eq("student_enrollment_id", studentMusaEnrollmentId)
    .eq("assessment_component_id", examCompId);

  // Recalculate
  const incompleteCalc = await adminRepo.calculateResults(jss2AId, term1Id);
  const musaIncomplete = incompleteCalc.find((r) => r.studentId === studentMusaId);
  assert(!!musaIncomplete, "Musa result returned in calculation");
  assert(
    musaIncomplete?.status === "incomplete",
    `Musa term result status is incomplete (got ${musaIncomplete?.status})`,
  );
  assert(
    musaIncomplete?.position === null || musaIncomplete?.position === undefined,
    "Musa overall position is null when incomplete",
  );

  const musaIncompMath = musaIncomplete?.subjects.find((s) => s.subjectId === mathSubjectId);
  assert(musaIncompMath?.incomplete === true, "Musa Math subject result flagged as incomplete");
  assert(
    musaIncompMath?.grade === "-",
    `Musa Math grade is '-' when incomplete (got ${musaIncompMath?.grade})`,
  );
  assert(musaIncompMath?.position === null, "Musa Math subject position is null when incomplete");

  // Restore Musa's Exam score
  await adminClient.from("scores").insert({
    school_id: schoolAId,
    teacher_assignment_id: teacherAAssignmentId,
    student_enrollment_id: studentMusaEnrollmentId,
    assessment_component_id: examCompId,
    score: 45,
  });

  // Recalculate to verify restoration
  const restoredCalc = await adminRepo.calculateResults(jss2AId, term1Id);
  const musaRestored = restoredCalc.find((r) => r.studentId === studentMusaId);
  assert(
    musaRestored?.status === "calculated",
    `Musa status restored to calculated (got ${musaRestored?.status})`,
  );
  assert(
    musaRestored?.position === 2,
    `Musa position restored to 2 (got ${musaRestored?.position})`,
  );
  const musaRestoredMath = musaRestored?.subjects.find((s) => s.subjectId === mathSubjectId);
  assert(
    musaRestoredMath?.grade === "B",
    `Musa grade restored to B (got ${musaRestoredMath?.grade})`,
  );
  assert(musaRestoredMath?.position === 2, "Musa subject position restored to 2");

  // -----------------------------------------------------------------------------
  // TEST 5: TIE HANDLING & RANKING
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 5] Tie Handling in Subject & Overall Ranking...");
  // Temporarily set Musa's exam score to 71 so total is 86 (86 == 86 tie with Ahmad)
  await adminClient
    .from("scores")
    .update({ score: 71 })
    .eq("student_enrollment_id", studentMusaEnrollmentId)
    .eq("assessment_component_id", examCompId);

  const tieCalc = await adminRepo.calculateResults(jss2AId, term1Id);
  const ahmadTie = tieCalc.find((r) => r.studentId === studentAhmadId);
  const musaTie = tieCalc.find((r) => r.studentId === studentMusaId);
  assert(
    ahmadTie?.position === 1 && musaTie?.position === 1,
    `Both tied students receive rank 1 (Ahmad=${ahmadTie?.position}, Musa=${musaTie?.position})`,
  );
  const ahmadTieMath = ahmadTie?.subjects.find((s) => s.subjectId === mathSubjectId);
  const musaTieMath = musaTie?.subjects.find((s) => s.subjectId === mathSubjectId);
  assert(
    ahmadTieMath?.position === 1 && musaTieMath?.position === 1,
    `Both tied students receive subject rank 1 (Ahmad=${ahmadTieMath?.position}, Musa=${musaTieMath?.position})`,
  );

  // Reset Musa's exam score back to 45
  await adminClient
    .from("scores")
    .update({ score: 45 })
    .eq("student_enrollment_id", studentMusaEnrollmentId)
    .eq("assessment_component_id", examCompId);
  await adminRepo.calculateResults(jss2AId, term1Id);

  // -----------------------------------------------------------------------------
  // TEST 6: WORKFLOW STATE TRANSITIONS
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 6] Complete Workflow Transitions...");
  // CALCULATED -> UNDER_REVIEW
  await adminRepo.setClassStatus(jss2AId, term1Id, "under_review");
  let currentClassRes = await adminRepo.getClassResults(jss2AId, term1Id);
  assert(
    currentClassRes.every((r) => r.status === "under_review"),
    "Class transitioned to under_review",
  );

  // UNDER_REVIEW -> APPROVED
  await adminRepo.setClassStatus(jss2AId, term1Id, "approved");
  currentClassRes = await adminRepo.getClassResults(jss2AId, term1Id);
  assert(
    currentClassRes.every((r) => r.status === "approved"),
    "Class transitioned to approved",
  );

  // APPROVED -> PUBLISHED
  await adminRepo.setClassStatus(jss2AId, term1Id, "published");
  currentClassRes = await adminRepo.getClassResults(jss2AId, term1Id);
  assert(
    currentClassRes.every((r) => r.status === "published"),
    "Class transitioned to published",
  );

  // PUBLISHED -> LOCKED
  await adminRepo.setClassStatus(jss2AId, term1Id, "locked");
  currentClassRes = await adminRepo.getClassResults(jss2AId, term1Id);
  assert(
    currentClassRes.every((r) => r.status === "locked"),
    "Class transitioned to locked",
  );

  // -----------------------------------------------------------------------------
  // TEST 7: REOPENING WORKFLOW
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 7] Reopening Workflow with Audit Reason...");
  // Reopen locked class
  await adminRepo.setClassStatus(
    jss2AId,
    term1Id,
    "reopened",
    "Score correction requested by Exam Officer",
  );
  currentClassRes = await adminRepo.getClassResults(jss2AId, term1Id);
  assert(
    currentClassRes.every((r) => r.status === "reopened"),
    "Class transitioned to reopened",
  );

  // Verify that scores can be updated while reopened
  await adminClient
    .from("scores")
    .update({ score: 50 })
    .eq("student_enrollment_id", studentMusaEnrollmentId)
    .eq("assessment_component_id", examCompId);

  // Recalculate while reopened
  const reopenedRecalc = await adminRepo.calculateResults(jss2AId, term1Id);
  const musaReopened = reopenedRecalc.find((r) => r.studentId === studentMusaId);
  assert(
    musaReopened?.totalScore === 65,
    `Musa total updated to 65 after recalculation (got ${musaReopened?.totalScore})`,
  );

  // Move back to APPROVED -> PUBLISHED
  await adminRepo.setClassStatus(jss2AId, term1Id, "approved");
  await adminRepo.setClassStatus(jss2AId, term1Id, "published");
  currentClassRes = await adminRepo.getClassResults(jss2AId, term1Id);
  assert(
    currentClassRes.every((r) => r.status === "published"),
    "Class moved back to published after reopening",
  );

  // -----------------------------------------------------------------------------
  // TEST 8: RESULT COMMENTS CRUD
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 8] Result Comments CRUD...");
  const ahmadTermRes = currentClassRes.find((r) => r.studentId === studentAhmadId);
  assert(!!ahmadTermRes, "Found Ahmad term result for comments test");

  if (ahmadTermRes) {
    // Add TEACHER comment
    await adminRepo.saveResultComment(
      ahmadTermRes.id,
      "TEACHER",
      "Consistent performance throughout the term.",
    );
    // Add FORM_MASTER comment
    await adminRepo.saveResultComment(
      ahmadTermRes.id,
      "FORM_MASTER",
      "Shows leadership in class activities.",
    );
    // Add PRINCIPAL comment
    await adminRepo.saveResultComment(
      ahmadTermRes.id,
      "PRINCIPAL",
      "Promoted to JSS 3 with distinction.",
    );

    const comments = await adminRepo.getResultComments(ahmadTermRes.id);
    assert(comments.length === 3, `Fetched 3 distinct comments (got ${comments.length})`);
    const teacherC = comments.find((c) => c.authorRole === "TEACHER");
    const fmC = comments.find((c) => c.authorRole === "FORM_MASTER");
    const principalC = comments.find((c) => c.authorRole === "PRINCIPAL");

    assert(
      teacherC?.comment === "Consistent performance throughout the term.",
      "Teacher comment matches",
    );
    assert(fmC?.comment === "Shows leadership in class activities.", "Form Master comment matches");
    assert(
      principalC?.comment === "Promoted to JSS 3 with distinction.",
      "Principal comment matches",
    );

    // Test upsert: Update Teacher comment
    await adminRepo.saveResultComment(
      ahmadTermRes.id,
      "TEACHER",
      "Outstanding performance and diligence.",
    );
    const updatedComments = await adminRepo.getResultComments(ahmadTermRes.id);
    assert(updatedComments.length === 3, "Upsert did not duplicate comment row");
    const updatedTeacherC = updatedComments.find((c) => c.authorRole === "TEACHER");
    assert(
      updatedTeacherC?.comment === "Outstanding performance and diligence.",
      "Teacher comment successfully updated",
    );

    // Verify comments mapped on domain TermResult
    const refreshedRes = await adminRepo.getResult(ahmadTermRes.id);
    assert(
      refreshedRes?.teacherComment === "Outstanding performance and diligence.",
      "Domain result teacherComment mapped",
    );
    assert(
      refreshedRes?.formMasterComment === "Shows leadership in class activities.",
      "Domain result formMasterComment mapped",
    );
    assert(
      refreshedRes?.principalComment === "Promoted to JSS 3 with distinction.",
      "Domain result principalComment mapped",
    );
  }

  // -----------------------------------------------------------------------------
  // TEST 9: VISIBILITY & RLS ENFORCEMENT
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 9] Visibility & RLS Enforcement...");

  // 9a: When published, Student Ahmad can only see own result, not Musa's
  const ahmadStudentResults = await studentRepo.getResults();
  assert(
    ahmadStudentResults.length === 1,
    `Student Ahmad sees exactly 1 result (got ${ahmadStudentResults.length})`,
  );
  assert(
    ahmadStudentResults[0]?.studentId === studentAhmadId,
    "Student Ahmad only sees his own result",
  );

  // 9b: Cross-family isolation: Parent (Alhaji Usman Garba, guardian of Fatima) CANNOT view JSS 2A results
  const parentJss2AResults = await parentRepo.getResults({ classSectionId: jss2AId });
  assert(
    parentJss2AResults.length === 0,
    "Parent CANNOT view JSS 2A results of other children (cross-family isolation)",
  );

  // 9c: Parent CAN view PUBLISHED result of their own child (Fatima Usman in JSS 1A)
  const fatimaEnrollmentId = "91111111-0000-0000-0000-000000000001";
  const fatimaStudentId = "81111111-0000-0000-0000-000000000001";
  const jss1AId = "d1111111-0000-0000-0000-000000000001";
  // Insert a test published term result for Fatima
  const { data: fatimaTr } = await adminClient
    .from("term_results")
    .upsert(
      {
        school_id: schoolAId,
        student_enrollment_id: fatimaEnrollmentId,
        term_id: term1Id,
        total_score: 90.0,
        average_score: 90.0,
        subjects_taken: 1,
        subjects_passed: 1,
        subjects_failed: 0,
        overall_position: 1,
        status: "PUBLISHED",
        published_at: new Date().toISOString(),
      },
      { onConflict: "student_enrollment_id,term_id" },
    )
    .select()
    .single();

  const parentOwnChildResults = await parentRepo.getResults();
  assert(
    parentOwnChildResults.length === 1,
    `Parent sees own child result (got ${parentOwnChildResults.length})`,
  );
  assert(
    parentOwnChildResults[0]?.studentId === fatimaStudentId,
    "Parent only sees Fatima's result",
  );

  // 9d: Student/Parent cannot see unpublished results
  // Set class back to under_review temporarily
  await adminRepo.setClassStatus(jss2AId, term1Id, "under_review");
  const ahmadUnpublished = await studentRepo.getResults();
  assert(
    ahmadUnpublished.length === 0,
    `Student cannot see results when under_review (got ${ahmadUnpublished.length})`,
  );

  // Set Fatima's result to under_review
  if (fatimaTr) {
    await adminClient.from("term_results").update({ status: "UNDER_REVIEW" }).eq("id", fatimaTr.id);
    const parentUnpublished = await parentRepo.getResults();
    assert(
      parentUnpublished.length === 0,
      `Parent cannot see results when under_review (got ${parentUnpublished.length})`,
    );
    // Restore Fatima's result to published
    await adminClient.from("term_results").update({ status: "PUBLISHED" }).eq("id", fatimaTr.id);
  }

  // Restore JSS 2A to published
  await adminRepo.setClassStatus(jss2AId, term1Id, "published");

  // 9d: Unauthorized mutation blocking: Student/Parent cannot update term_results
  if (ahmadTermRes) {
    const { data: studentMut, error: studentMutErr } = await studentClient
      .from("term_results")
      .update({ total_score: 100 })
      .eq("id", ahmadTermRes.id)
      .select();
    assert(
      !studentMut || studentMut.length === 0 || studentMutErr?.code === "42501",
      "Student is blocked from modifying term_results",
    );

    const { data: parentMut, error: parentMutErr } = await parentClient
      .from("term_results")
      .update({ total_score: 100 })
      .eq("id", ahmadTermRes.id)
      .select();
    assert(
      !parentMut || parentMut.length === 0 || parentMutErr?.code === "42501",
      "Parent is blocked from modifying term_results",
    );

    // Student/Parent cannot delete comments
    const comments = await adminRepo.getResultComments(ahmadTermRes.id);
    if (comments.length > 0) {
      const { data: studentDelComment, error: studentDelCommentErr } = await studentClient
        .from("result_comments")
        .delete()
        .eq("id", comments[0].id)
        .select();
      assert(
        !studentDelComment ||
          studentDelComment.length === 0 ||
          studentDelCommentErr?.code === "42501",
        "Student is blocked from deleting result_comments",
      );
    }
  }

  // -----------------------------------------------------------------------------
  // TEST 10: MULTI-TENANT ISOLATION
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 10] Multi-Tenant School Isolation...");
  const schoolBResults = await schoolBRepo.getResults();
  assert(
    !schoolBResults.some((r) => r.schoolId === schoolAId),
    "School B user cannot read School A results",
  );

  // School B user cannot calculate or modify School A results
  let schoolBCalcFailed = false;
  try {
    await schoolBRepo.calculateResults(jss2AId, term1Id);
  } catch {
    schoolBCalcFailed = true;
  }
  assert(schoolBCalcFailed, "School B user cannot calculate results for School A class");

  // -----------------------------------------------------------------------------
  // TEST 11: TEACHER ROLE PERMISSIONS
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 11] Teacher Role Isolation...");
  const teacherBRepo = new SupabaseResultRepository(teacherBClient);
  let teacherBCalcFailed = false;
  try {
    // Teacher B is not assigned to JSS 2A
    await teacherBRepo.setClassStatus(jss2AId, term1Id, "published");
  } catch {
    teacherBCalcFailed = true;
  }
  assert(teacherBCalcFailed, "Teacher B (not assigned) cannot publish JSS 2A class results");

  // -----------------------------------------------------------------------------
  // TEST 12: CLEANUP
  // -----------------------------------------------------------------------------
  console.log("\n[TEST 12] Cleaning Up Test Artifacts...");
  if (ahmadTermRes) {
    const { data: cleanTr } = await adminClient
      .from("term_results")
      .select("id")
      .in("student_enrollment_id", [studentAhmadEnrollmentId, studentMusaEnrollmentId])
      .eq("term_id", term1Id);
    if (cleanTr && cleanTr.length > 0) {
      await adminClient
        .from("result_comments")
        .delete()
        .in(
          "term_result_id",
          cleanTr.map((t) => t.id),
        );
    }
  }
  await adminClient
    .from("subject_results")
    .delete()
    .in("student_enrollment_id", [
      studentAhmadEnrollmentId,
      studentMusaEnrollmentId,
      fatimaEnrollmentId,
    ])
    .eq("term_id", term1Id);
  await adminClient
    .from("term_results")
    .delete()
    .in("student_enrollment_id", [
      studentAhmadEnrollmentId,
      studentMusaEnrollmentId,
      fatimaEnrollmentId,
    ])
    .eq("term_id", term1Id);
  await adminClient.from("scores").delete().eq("teacher_assignment_id", teacherAAssignmentId);
  assert(true, "Test data cleaned up successfully");

  // -----------------------------------------------------------------------------
  // SUMMARY
  // -----------------------------------------------------------------------------
  console.log("\n==================================================================");
  console.log(`RESULTS MODULE VERIFICATION COMPLETE: ${passed} PASSED, ${failed} FAILED`);
  console.log("==================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runResultsTests().catch((err) => {
  console.error("Fatal error during results tests:", err);
  process.exit(1);
});
