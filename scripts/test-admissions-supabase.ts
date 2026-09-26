import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database.types";
import { SupabaseAdmissionRepository } from "../src/repositories/AdmissionRepository";
import { admissionsService } from "../src/services/admissionsService";
import { authService } from "../src/services/authService";
import { getDb } from "../src/lib/db";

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

async function runAdmissionsTests() {
  console.log("==================================================================");
  console.log("STARTING SUPABASE ADMISSIONS MODULE END-TO-END INTEGRATION TESTS");
  console.log("Target Instance:", SUPABASE_URL);
  console.log("==================================================================");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, desc: string, detail?: unknown) {
    if (condition) {
      console.log(`  ✔ [PASS] ${desc}`);
      passed++;
    } else {
      console.error(`  ✖ [FAIL] ${desc}`, detail ? detail : "");
      failed++;
    }
  }

  const schoolAId = "00000000-0000-0000-0000-000000000001";
  const schoolBId = "00000000-0000-0000-0000-000000000002";
  const jss1ClassId = "c1111111-0000-0000-0000-000000000001"; // JSS 1
  const jss1ASectionId = "d1111111-0000-0000-0000-000000000001"; // JSS 1A
  const session2026Id = "11111111-1111-1111-1111-111111111111"; // 2026/2027 Session
  const term1Id = "22222222-2222-2222-2222-222222222222"; // 1st Term

  // Authenticate School A Admin
  const schoolAAdminClient = makeClient();
  const authARes = await signInWithRetry(schoolAAdminClient, "admin@school.demo", PASSWORD);
  if (!authARes.data?.user?.id) {
    throw new Error("Failed to authenticate School A admin");
  }

  // Authenticate School B Admin
  const schoolBAdminClient = makeClient();
  const authBRes = await signInWithRetry(schoolBAdminClient, "schoolb.user@school.demo", PASSWORD);
  if (!authBRes.data?.user?.id) {
    throw new Error("Failed to authenticate School B admin");
  }

  // Authenticate Teacher
  const teacherClient = makeClient();
  const authTeacherRes = await signInWithRetry(teacherClient, "teacher@school.demo", PASSWORD);
  if (!authTeacherRes.data?.user?.id) {
    throw new Error("Failed to authenticate Teacher");
  }

  // Authenticate Student
  const studentClient = makeClient();
  const authStudentRes = await signInWithRetry(studentClient, "student@school.demo", PASSWORD);
  if (!authStudentRes.data?.user?.id) {
    throw new Error("Failed to authenticate Student");
  }

  console.log("\n--- [GROUP 1: DIRECT SUPABASE CRUD & WORKFLOW TESTS] ---");

  const testAppNo = `APP-TEST-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  let testAppId: string = "";
  const createdApplicationIds: string[] = [];
  const createdStudentIds: string[] = [];

  // 1. CREATE APPLICATION
  const { data: createdApp, error: createError } = await schoolAAdminClient
    .from("admission_applications")
    .insert({
      school_id: schoolAId,
      application_number: testAppNo,
      applicant_name: "Fatima Aliyu",
      first_name: "Fatima",
      last_name: "Aliyu",
      date_of_birth: "2013-05-15",
      gender: "Female",
      desired_class_id: jss1ClassId,
      desired_class_section_id: jss1ASectionId,
      academic_session_id: session2026Id,
      academic_term_id: term1Id,
      guardian_name: "Aliyu Mohammed",
      guardian_phone: "+2348039991122",
      guardian_email: "aliyu.m@example.com",
      guardian_relationship: "Father",
      address: "12 Emir Palace Road, Gombe",
      previous_school: "Central Primary School",
      entrance_score: 85,
      status: "SUBMITTED",
      application_date: "2026-09-20",
    })
    .select()
    .single();

  assert(!createError && !!createdApp?.id, "1. create application in Supabase", createError);
  testAppId = createdApp?.id || "";
  if (testAppId) createdApplicationIds.push(testAppId);

  // 2. READ APPLICATION
  const { data: readApp, error: readError } = await schoolAAdminClient
    .from("admission_applications")
    .select("*, classes(name), class_sections(name), academic_sessions(name)")
    .eq("id", testAppId)
    .single();

  assert(
    !readError &&
      readApp?.applicant_name === "Fatima Aliyu" &&
      readApp?.application_number === testAppNo,
    "2. read application and relations",
    readError,
  );

  // 3. UPDATE APPLICATION
  const { error: updateError } = await schoolAAdminClient
    .from("admission_applications")
    .update({
      entrance_score: 92,
      review_note: "Candidate performed excellently in oral interview",
    })
    .eq("id", testAppId);

  const { data: updatedApp } = await schoolAAdminClient
    .from("admission_applications")
    .select("entrance_score, review_note")
    .eq("id", testAppId)
    .single();

  assert(
    !updateError && updatedApp?.entrance_score === 92,
    "3. update application data",
    updateError,
  );

  // 4. SUBMIT APPLICATION (from DRAFT)
  const draftAppNo = `APP-DRAFT-${Date.now()}`;
  const { data: draftApp, error: draftCreateErr } = await schoolAAdminClient
    .from("admission_applications")
    .insert({
      school_id: schoolAId,
      application_number: draftAppNo,
      applicant_name: "Zainab Sani",
      first_name: "Zainab",
      last_name: "Sani",
      date_of_birth: "2014-02-10",
      gender: "Female",
      guardian_name: "Sani Bello",
      guardian_phone: "+2348021112233",
      status: "DRAFT",
    })
    .select()
    .single();

  assert(!draftCreateErr && draftApp?.status === "DRAFT", "Draft application created");
  if (draftApp?.id) createdApplicationIds.push(draftApp.id);

  const { error: submitDraftErr } = await schoolAAdminClient
    .from("admission_applications")
    .update({ status: "SUBMITTED" })
    .eq("id", draftApp?.id || "");

  const { data: submittedDraftApp } = await schoolAAdminClient
    .from("admission_applications")
    .select("status")
    .eq("id", draftApp?.id || "")
    .single();

  assert(
    !submitDraftErr && submittedDraftApp?.status === "SUBMITTED",
    "4. submit application (DRAFT -> SUBMITTED)",
    submitDraftErr,
  );

  // 5. APPROVE APPLICATION
  const { error: approveError } = await schoolAAdminClient
    .from("admission_applications")
    .update({
      status: "APPROVED",
      review_note: "Approved for admission into JSS 1",
    })
    .eq("id", testAppId);

  const { data: approvedApp } = await schoolAAdminClient
    .from("admission_applications")
    .select("status")
    .eq("id", testAppId)
    .single();

  assert(
    !approveError && approvedApp?.status === "APPROVED",
    "5. approve application",
    approveError,
  );

  // 6. REJECT APPLICATION
  const rejectAppNo = `APP-REJ-${Date.now()}`;
  const { data: rejCandidate } = await schoolAAdminClient
    .from("admission_applications")
    .insert({
      school_id: schoolAId,
      application_number: rejectAppNo,
      applicant_name: "Umar Musa",
      date_of_birth: "2013-11-12",
      gender: "Male",
      guardian_name: "Musa Danladi",
      guardian_phone: "+2348055554433",
      status: "UNDER_REVIEW",
    })
    .select()
    .single();

  if (rejCandidate?.id) createdApplicationIds.push(rejCandidate.id);

  const { error: rejectError } = await schoolAAdminClient
    .from("admission_applications")
    .update({
      status: "REJECTED",
      rejection_reason: "Cutoff entrance score not attained",
    })
    .eq("id", rejCandidate?.id || "");

  const { data: rejectedApp } = await schoolAAdminClient
    .from("admission_applications")
    .select("status, rejection_reason")
    .eq("id", rejCandidate?.id || "")
    .single();

  assert(
    !rejectError &&
      rejectedApp?.status === "REJECTED" &&
      rejectedApp?.rejection_reason === "Cutoff entrance score not attained",
    "6. reject application with reason",
    rejectError,
  );

  // 7. INVALID STATUS TRANSITION
  // A REJECTED application cannot transition directly to ENROLLED
  const { error: invalidTransErr } = await schoolAAdminClient
    .from("admission_applications")
    .update({ status: "ENROLLED" })
    .eq("id", rejCandidate?.id || "");

  assert(
    !!invalidTransErr,
    "7. invalid status transition rejected by database trigger (REJECTED -> ENROLLED blocked)",
  );

  // 8. DUPLICATE APPLICATION NUMBER PREVENTION
  const { error: dupAppNoErr } = await schoolAAdminClient.from("admission_applications").insert({
    school_id: schoolAId,
    application_number: testAppNo, // duplicate
    applicant_name: "Duplicate Candidate",
    date_of_birth: "2014-01-01",
    gender: "Male",
    guardian_name: "Guardian",
    guardian_phone: "+2348011111111",
  });

  assert(
    !!dupAppNoErr && (dupAppNoErr.code === "23505" || dupAppNoErr.message.includes("unique")),
    "8. duplicate application number prevention enforced by database",
  );

  console.log("\n--- [GROUP 2: ATOMIC ENROLLMENT & RELATIONSHIP PRESERVATION] ---");

  // 9, 10, 11, 12, 13, 14, 15: ATOMIC ENROLLMENT via RPC
  const targetCustomAdmNo = `GISS/TEST/${Date.now().toString().slice(-5)}`;
  const { data: enrollRpcData, error: enrollRpcError } = await schoolAAdminClient.rpc(
    "enroll_admission_application",
    {
      p_application_id: testAppId,
      p_class_section_id: jss1ASectionId,
      p_academic_session_id: session2026Id,
      p_academic_term_id: term1Id,
      p_admission_number: targetCustomAdmNo,
    },
  );

  const enrollResult = enrollRpcData as {
    student_id?: string;
    enrollment_id?: string;
    guardian_id?: string;
    admission_number?: string;
  };

  assert(
    !enrollRpcError && !!enrollResult?.student_id,
    "Atomic enrollment RPC executed",
    enrollRpcError,
  );

  const enrolledStudentId = enrollResult?.student_id;
  const enrolledEnrollmentId = enrollResult?.enrollment_id;

  // 9. DUPLICATE ENROLLMENT PREVENTION
  const { error: secondEnrollErr } = await schoolAAdminClient.rpc("enroll_admission_application", {
    p_application_id: testAppId,
    p_class_section_id: jss1ASectionId,
  });
  assert(
    !!secondEnrollErr,
    "9. duplicate enrollment prevention (cannot re-enroll already enrolled application)",
  );

  // 10. APPROVED APPLICATION -> STUDENT CREATION
  const { data: createdStudent } = await schoolAAdminClient
    .from("students")
    .select("*")
    .eq("id", enrolledStudentId || "")
    .single();

  assert(
    createdStudent?.first_name === "Fatima" &&
      createdStudent?.last_name === "Aliyu" &&
      createdStudent?.admission_number === targetCustomAdmNo &&
      createdStudent?.status === "ACTIVE",
    "10. approved application → real student creation in students table",
  );

  // 11. APPROVED APPLICATION -> ENROLLMENT CREATION
  const { data: createdEnrollment } = await schoolAAdminClient
    .from("student_enrollments")
    .select("*")
    .eq("id", enrolledEnrollmentId || "")
    .single();

  assert(
    createdEnrollment?.student_id === enrolledStudentId && createdEnrollment?.status === "ACTIVE",
    "11. approved application → active enrollment creation in student_enrollments",
  );

  // 12. GUARDIAN RELATIONSHIP PRESERVATION
  const { data: studentGuardianLink } = await schoolAAdminClient
    .from("student_guardians")
    .select("*, guardians(*)")
    .eq("student_id", enrolledStudentId || "")
    .single();

  assert(
    studentGuardianLink?.is_primary === true &&
      studentGuardianLink?.guardians?.phone === "+2348039991122",
    "12. guardian relationship preservation in student_guardians",
  );

  // 13. CLASS/SECTION ASSIGNMENT
  assert(
    createdEnrollment?.class_section_id === jss1ASectionId,
    "13. class/section assignment matches desired section",
  );

  // 14. SESSION ASSIGNMENT
  assert(
    createdEnrollment?.academic_session_id === session2026Id,
    "14. academic session assignment preserved on enrollment",
  );

  // 15. TERM ASSIGNMENT
  const { data: postEnrollApp } = await schoolAAdminClient
    .from("admission_applications")
    .select("status, academic_term_id, enrolled_student_id, enrolled_enrollment_id")
    .eq("id", testAppId)
    .single();

  assert(
    postEnrollApp?.status === "ENROLLED" &&
      postEnrollApp?.academic_term_id === term1Id &&
      postEnrollApp?.enrolled_student_id === enrolledStudentId,
    "15. term assignment and enrolled links stored on admission_applications",
  );

  console.log("\n--- [GROUP 3: TENANT ISOLATION & RLS SECURITY] ---");

  // Create an application in School B
  const schoolBAppNo = `APP-SCHB-${Date.now()}`;
  const { data: schoolBApp } = await schoolBAdminClient
    .from("admission_applications")
    .insert({
      school_id: schoolBId,
      application_number: schoolBAppNo,
      applicant_name: "School B Candidate",
      date_of_birth: "2014-06-01",
      gender: "Male",
      guardian_name: "School B Guardian",
      guardian_phone: "+2348077778899",
      status: "SUBMITTED",
    })
    .select()
    .single();

  // 16. TENANT ISOLATION
  const { data: schoolAApps } = await schoolAAdminClient
    .from("admission_applications")
    .select("id, school_id, application_number");

  const hasSchoolBAppInA = schoolAApps?.some((a) => a.school_id === schoolBId);
  assert(
    !hasSchoolBAppInA,
    "16. tenant isolation (School A queries only return School A admissions)",
  );

  // 17. SCHOOL A CANNOT READ SCHOOL B
  const { data: readBFromA } = await schoolAAdminClient
    .from("admission_applications")
    .select("id")
    .eq("id", schoolBApp?.id || "");

  assert(
    !readBFromA || readBFromA.length === 0,
    "17. School A admin cannot read School B admission applications",
  );

  // 18. SCHOOL A CANNOT MODIFY SCHOOL B
  const { data: modBFromA, error: modBError } = await schoolAAdminClient
    .from("admission_applications")
    .update({ review_note: "Hacked by School A" })
    .eq("id", schoolBApp?.id || "")
    .select();

  assert(
    !modBError && (!modBFromA || modBFromA.length === 0),
    "18. School A admin cannot modify School B admission applications (0 rows updated)",
  );

  // 19. UNAUTHORIZED ROLE CANNOT APPROVE (Teacher / Student)
  const { data: teacherApproveData, error: teacherApproveErr } = await teacherClient
    .from("admission_applications")
    .update({ status: "APPROVED" })
    .eq("id", draftApp?.id || "")
    .select();

  assert(
    !teacherApproveErr && (!teacherApproveData || teacherApproveData.length === 0),
    "19. unauthorized teacher role cannot approve admission applications (RLS blocked)",
  );

  // 20. UNAUTHORIZED ROLE CANNOT REJECT (Student)
  const { data: studentRejectData, error: studentRejectErr } = await studentClient
    .from("admission_applications")
    .update({ status: "REJECTED" })
    .eq("id", draftApp?.id || "")
    .select();

  assert(
    !studentRejectErr && (!studentRejectData || studentRejectData.length === 0),
    "20. unauthorized student role cannot reject admission applications (RLS blocked)",
  );

  // 21. INVALID FOREIGN KEY HANDLING
  const { error: invalidFkErr } = await schoolAAdminClient.from("admission_applications").insert({
    school_id: "00000000-0000-0000-0000-999999999999", // Non-existent school
    application_number: `APP-INVALID-${Date.now()}`,
    applicant_name: "Invalid Candidate",
    date_of_birth: "2013-01-01",
    gender: "Male",
    guardian_name: "Guardian",
    guardian_phone: "+2348000000000",
  });

  assert(
    !!invalidFkErr && (invalidFkErr.code === "23503" || invalidFkErr.message.includes("violates")),
    "21. invalid foreign key handling enforced by database constraints",
  );

  // 22. MISSING REQUIRED DATA VALIDATION
  const { error: missingDataErr } = await schoolAAdminClient.from("admission_applications").insert({
    school_id: schoolAId,
    application_number: `APP-MISSING-${Date.now()}`,
    // applicant_name is missing (NOT NULL)
    date_of_birth: "2014-01-01",
    gender: "Male",
    guardian_name: "Guardian",
    guardian_phone: "+2348000000000",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);

  assert(
    !!missingDataErr &&
      (missingDataErr.code === "23502" || missingDataErr.message.includes("null")),
    "22. missing required data validation enforced by NOT NULL constraints",
  );

  // 23. ROLLBACK / ATOMICITY ON CONVERSION FAILURE
  // Create an approved application and attempt enrollment with a non-existent class section
  const rollbackAppNo = `APP-ROLLBACK-${Date.now()}`;
  const { data: rbApp } = await schoolAAdminClient
    .from("admission_applications")
    .insert({
      school_id: schoolAId,
      application_number: rollbackAppNo,
      applicant_name: "Rollback Candidate",
      date_of_birth: "2014-04-04",
      gender: "Male",
      guardian_name: "Rollback Guardian",
      guardian_phone: "+2348099887766",
      status: "APPROVED",
    })
    .select()
    .single();

  const fakeSectionId = "00000000-0000-0000-0000-000000009999";
  const { error: rbEnrollErr } = await schoolAAdminClient.rpc("enroll_admission_application", {
    p_application_id: rbApp?.id || "",
    p_class_section_id: fakeSectionId,
  });

  const { data: rbAppPost } = await schoolAAdminClient
    .from("admission_applications")
    .select("status, enrolled_student_id")
    .eq("id", rbApp?.id || "")
    .single();

  const { data: rbStudentPost } = await schoolAAdminClient
    .from("students")
    .select("id")
    .eq("first_name", "Rollback")
    .eq("last_name", "Candidate");

  assert(
    !!rbEnrollErr &&
      rbAppPost?.status === "APPROVED" &&
      rbAppPost?.enrolled_student_id === null &&
      (!rbStudentPost || rbStudentPost.length === 0),
    "23. rollback/atomicity on conversion failure (no orphan students or enrollments created)",
  );

  console.log("\n--- [GROUP 4: REPOSITORY & SERVICE SYNCHRONIZATION TESTS] ---");

  // 24. REAL REPOSITORY CRUD
  const repo = new SupabaseAdmissionRepository(schoolAAdminClient, schoolAId);
  const repoNewApp = await repo.createApplication({
    applicantFirstName: "Ibrahim",
    applicantLastName: "Gombe",
    gender: "Male",
    dateOfBirth: "2013-09-09",
    targetClassId: jss1ClassId,
    guardianName: "Alhaji Gombe",
    guardianPhone: "+2348011223344",
    guardianEmail: "alhaji@example.com",
    guardianRelationship: "Father",
    status: "draft",
  });

  assert(
    !!repoNewApp.id && repoNewApp.status === "draft",
    "24a. SupabaseAdmissionRepository.createApplication() creates draft",
  );

  await repo.submitApplication(repoNewApp.id);
  const repoSubmitted = await repo.getApplication(repoNewApp.id);
  assert(
    repoSubmitted?.status === "pending",
    "24b. SupabaseAdmissionRepository.submitApplication() transitions to pending",
  );

  await repo.decideApplication(repoNewApp.id, "approved", "Approved by Principal");
  const repoApproved = await repo.getApplication(repoNewApp.id);
  assert(
    repoApproved?.status === "approved" && repoApproved?.reviewNotes === "Approved by Principal",
    "24c. SupabaseAdmissionRepository.decideApplication() approves with review note",
  );

  const repoStats = await repo.getStats();
  assert(
    repoStats.total > 0 && repoStats.approved > 0,
    `24d. SupabaseAdmissionRepository.getStats() calculates real counts (total=${repoStats.total}, approved=${repoStats.approved})`,
  );

  const enrolledId = await repo.enrollApplicant(repoNewApp.id, jss1ASectionId);
  assert(!!enrolledId, "24e. SupabaseAdmissionRepository.enrollApplicant() via RPC", enrolledId);

  // 25. SERVICE SYNCHRONIZATION WITH SUPABASE
  await authService.login("admin@school.demo", PASSWORD);
  const syncedApps = await admissionsService.syncFromSupabase();
  const memoryApps = admissionsService.getApplications();

  assert(
    syncedApps.length > 0 &&
      memoryApps.length === syncedApps.length &&
      getDb().applications.length === syncedApps.length,
    `25. service synchronization with Supabase (synced ${syncedApps.length} applications to reactive store)`,
  );

  console.log("\n==================================================================");
  console.log(`ADMISSIONS TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("==================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runAdmissionsTests().catch((err) => {
  console.error("Admissions test suite crashed:", err);
  process.exit(1);
});
