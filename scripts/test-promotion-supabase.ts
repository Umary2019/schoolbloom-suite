import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database.types";
import { SupabasePromotionRepository } from "../src/repositories/PromotionRepository";
import { promotionService } from "../src/services/promotionService";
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

async function runPromotionTests() {
  console.log("==================================================================");
  console.log("STARTING SUPABASE STUDENT PROMOTION MODULE END-TO-END TESTS");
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
  const jss1ASectionId = "d1111111-0000-0000-0000-000000000001"; // JSS 1A
  const jss2ASectionId = "d1111111-0000-0000-0000-000000000003"; // JSS 2A
  const session2026Id = "11111111-1111-1111-1111-111111111111"; // 2026/2027 Session
  const session2027Id = "33333333-3333-3333-3333-333333333333"; // 2027/2028 Session (Destination)

  // 1. Authenticate School A Admin
  const schoolAAdminClient = makeClient();
  const authARes = await signInWithRetry(schoolAAdminClient, "admin@school.demo", PASSWORD);
  if (!authARes.data?.user?.id) {
    throw new Error("Failed to authenticate School A admin");
  }

  // 2. Authenticate School B Admin
  const schoolBAdminClient = makeClient();
  const authBRes = await signInWithRetry(schoolBAdminClient, "schoolb.user@school.demo", PASSWORD);
  if (!authBRes.data?.user?.id) {
    throw new Error("Failed to authenticate School B admin");
  }

  // 3. Authenticate Teacher
  const teacherClient = makeClient();
  const authTeacherRes = await signInWithRetry(teacherClient, "teacher@school.demo", PASSWORD);
  if (!authTeacherRes.data?.user?.id) {
    throw new Error("Failed to authenticate Teacher");
  }

  // 4. Authenticate Student
  const studentClient = makeClient();
  const authStudentRes = await signInWithRetry(studentClient, "student@school.demo", PASSWORD);
  if (!authStudentRes.data?.user?.id) {
    throw new Error("Failed to authenticate Student");
  }

  // Ensure destination session exists in School A
  const { data: destSession } = await schoolAAdminClient
    .from("academic_sessions")
    .select("id")
    .eq("id", session2027Id)
    .maybeSingle();

  if (!destSession) {
    await schoolAAdminClient.from("academic_sessions").insert({
      id: session2027Id,
      school_id: schoolAId,
      name: "2027/2028",
      start_date: "2027-09-01",
      end_date: "2028-07-20",
      is_current: false,
      status: "OPEN",
    });
  }

  console.log("\n--- [GROUP 1: DIRECT SUPABASE CRUD & WORKFLOW TESTS] ---");

  // Create a test student in School A with active enrollment in 2026/2027 JSS 1A
  const testAdmNo = `PR-TEST-${Date.now()}`;
  const { data: createdStudent, error: createStudentErr } = await schoolAAdminClient
    .from("students")
    .insert({
      school_id: schoolAId,
      admission_number: testAdmNo,
      first_name: "Aliyu",
      last_name: "Abubakar",
      date_of_birth: "2013-08-14",
      gender: "Male",
      status: "ACTIVE",
    })
    .select()
    .single();

  assert(
    !createStudentErr && !!createdStudent?.id,
    "Setup: test student created",
    createStudentErr,
  );
  const testStudentId = createdStudent?.id || "";

  const { data: initialEnrollment, error: enrErr } = await schoolAAdminClient
    .from("student_enrollments")
    .insert({
      school_id: schoolAId,
      student_id: testStudentId,
      academic_session_id: session2026Id,
      class_section_id: jss1ASectionId,
      status: "ACTIVE",
      start_date: "2026-09-01",
    })
    .select()
    .single();

  assert(
    !enrErr && !!initialEnrollment?.id,
    "Setup: initial active enrollment created in JSS 1A (2026/2027)",
    enrErr,
  );
  const initialEnrollmentId = initialEnrollment?.id || "";

  // 1. EXECUTE PROMOTION (PROMOTED to JSS 2A in 2027/2028)
  const { data: promoRes, error: promoErr } = await schoolAAdminClient.rpc(
    "execute_student_promotion",
    {
      p_student_id: testStudentId,
      p_from_enrollment_id: initialEnrollmentId,
      p_from_session_id: session2026Id,
      p_to_session_id: session2027Id,
      p_action: "PROMOTED",
      p_to_section_id: jss2ASectionId,
      p_average_score: 82.5,
      p_reason: "Promoted on merit to JSS 2A",
    },
  );

  const promoData = promoRes as {
    promotion_id?: string;
    to_enrollment_id?: string;
    action?: string;
    status?: string;
  };
  assert(
    !promoErr && promoData?.status === "success" && !!promoData?.promotion_id,
    "1. execute student promotion via RPC (PROMOTED)",
    promoErr,
  );

  // 2. READ PROMOTION RECORD IN DATABASE
  const { data: readPromo, error: readPromoErr } = await schoolAAdminClient
    .from("promotions")
    .select("*, students(admission_number, first_name, last_name)")
    .eq("id", promoData?.promotion_id || "")
    .single();

  assert(
    !readPromoErr &&
      readPromo?.action === "PROMOTED" &&
      Number(readPromo?.average_score) === 82.5 &&
      readPromo?.from_section_id === jss1ASectionId &&
      readPromo?.to_section_id === jss2ASectionId,
    "2. read promotion record with relations and average score",
    readPromoErr,
  );

  // 3. HISTORICAL INTEGRITY: Previous enrollment preserved as PROMOTED
  const { data: oldEnrAfter } = await schoolAAdminClient
    .from("student_enrollments")
    .select("*")
    .eq("id", initialEnrollmentId)
    .single();

  assert(
    oldEnrAfter?.status === "PROMOTED" && oldEnrAfter?.end_date !== null,
    "3. historical integrity: previous enrollment preserved with status PROMOTED and end_date",
  );

  // 4. DESTINATION ENROLLMENT: New active enrollment created in JSS 2A (2027/2028)
  const { data: newEnr } = await schoolAAdminClient
    .from("student_enrollments")
    .select("*")
    .eq("id", promoData?.to_enrollment_id || "")
    .single();

  assert(
    newEnr?.student_id === testStudentId &&
      newEnr?.academic_session_id === session2027Id &&
      newEnr?.class_section_id === jss2ASectionId &&
      newEnr?.status === "ACTIVE",
    "4. destination enrollment: new active enrollment created in 2027/2028 JSS 2A",
  );

  // 5. TEST REPEAT ACTION (REPEATED)
  const repeatStudentAdmNo = `PR-REP-${Date.now()}`;
  const { data: repStudent } = await schoolAAdminClient
    .from("students")
    .insert({
      school_id: schoolAId,
      admission_number: repeatStudentAdmNo,
      first_name: "Bello",
      last_name: "Garba",
      date_of_birth: "2013-10-10",
      gender: "Male",
      status: "ACTIVE",
    })
    .select()
    .single();

  const { data: repOldEnr } = await schoolAAdminClient
    .from("student_enrollments")
    .insert({
      school_id: schoolAId,
      student_id: repStudent?.id || "",
      academic_session_id: session2026Id,
      class_section_id: jss1ASectionId,
      status: "ACTIVE",
    })
    .select()
    .single();

  const { data: repRes, error: repErr } = await schoolAAdminClient.rpc(
    "execute_student_promotion",
    {
      p_student_id: repStudent?.id || "",
      p_from_enrollment_id: repOldEnr?.id || "",
      p_from_session_id: session2026Id,
      p_to_session_id: session2027Id,
      p_action: "REPEATED",
      p_to_section_id: jss1ASectionId, // same section
      p_average_score: 38,
      p_reason: "Retained in JSS 1A",
    },
  );

  const repData = repRes as { status?: string };
  assert(
    !repErr && repData?.status === "success",
    "5. repeat student progression decision (REPEATED)",
    repErr,
  );

  // 6. TEST GRADUATE ACTION (GRADUATED)
  const gradStudentAdmNo = `PR-GRAD-${Date.now()}`;
  const { data: gradStudent } = await schoolAAdminClient
    .from("students")
    .insert({
      school_id: schoolAId,
      admission_number: gradStudentAdmNo,
      first_name: "Khadija",
      last_name: "Yusuf",
      date_of_birth: "2009-02-02",
      gender: "Female",
      status: "ACTIVE",
    })
    .select()
    .single();

  const { data: gradOldEnr } = await schoolAAdminClient
    .from("student_enrollments")
    .insert({
      school_id: schoolAId,
      student_id: gradStudent?.id || "",
      academic_session_id: session2026Id,
      class_section_id: jss2ASectionId,
      status: "ACTIVE",
    })
    .select()
    .single();

  const { data: gradRes, error: gradErr } = await schoolAAdminClient.rpc(
    "execute_student_promotion",
    {
      p_student_id: gradStudent?.id || "",
      p_from_enrollment_id: gradOldEnr?.id || "",
      p_from_session_id: session2026Id,
      p_to_session_id: session2027Id,
      p_action: "GRADUATED",
      p_average_score: 85,
      p_reason: "Graduated with honors",
    },
  );

  const gradData = gradRes as { status?: string };
  const { data: gradStudentPost } = await schoolAAdminClient
    .from("students")
    .select("status")
    .eq("id", gradStudent?.id || "")
    .single();

  assert(
    !gradErr && gradData?.status === "success" && gradStudentPost?.status === "GRADUATED",
    "6. graduate student progression decision (GRADUATED updates student status to GRADUATED)",
    gradErr,
  );

  console.log("\n--- [GROUP 2: INTEGRITY & IDEMPOTENCE TESTS] ---");

  // 7. DUPLICATE PROMOTION PREVENTION & IDEMPOTENCE
  // Running promotion again for the same student into the same session should NOT create duplicate active enrollments
  const { data: idempRes, error: idempErr } = await schoolAAdminClient.rpc(
    "execute_student_promotion",
    {
      p_student_id: testStudentId,
      p_from_enrollment_id: initialEnrollmentId,
      p_from_session_id: session2026Id,
      p_to_session_id: session2027Id,
      p_action: "PROMOTED",
      p_to_section_id: jss2ASectionId,
      p_average_score: 82.5,
      p_reason: "Duplicate submission check",
    },
  );

  const { data: allActive2027Enrs } = await schoolAAdminClient
    .from("student_enrollments")
    .select("id")
    .eq("student_id", testStudentId)
    .eq("academic_session_id", session2027Id)
    .eq("status", "ACTIVE");

  assert(
    !idempErr && allActive2027Enrs?.length === 1,
    "7. duplicate promotion prevention & idempotence: exactly 1 active enrollment preserved in target session",
    idempErr,
  );

  // 8. DATABASE UNIQUE PARTIAL INDEX CONSTRAINT ENFORCEMENT
  // Direct attempt to insert a second ACTIVE enrollment in the same session must violate unique index
  const { error: dupActiveEnrErr } = await schoolAAdminClient.from("student_enrollments").insert({
    school_id: schoolAId,
    student_id: testStudentId,
    academic_session_id: session2027Id,
    class_section_id: jss1ASectionId,
    status: "ACTIVE", // Duplicate active in session2027Id
  });

  assert(
    !!dupActiveEnrErr &&
      (dupActiveEnrErr.code === "23505" || dupActiveEnrErr.message.includes("unique")),
    "8. database unique partial index: prevents multiple active enrollments per student/session",
  );

  // 9. BATCH PROMOTION RPC EXECUTION
  // Create 2 test students in JSS 1A
  const b1Adm = `PR-BATCH1-${Date.now()}`;
  const b2Adm = `PR-BATCH2-${Date.now()}`;

  const { data: b1Student } = await schoolAAdminClient
    .from("students")
    .insert({
      school_id: schoolAId,
      admission_number: b1Adm,
      first_name: "Fatima",
      last_name: "Umar",
      date_of_birth: "2013-05-05",
      gender: "Female",
    })
    .select()
    .single();

  const { data: b2Student } = await schoolAAdminClient
    .from("students")
    .insert({
      school_id: schoolAId,
      admission_number: b2Adm,
      first_name: "Hassan",
      last_name: "Musa",
      date_of_birth: "2013-07-07",
      gender: "Male",
    })
    .select()
    .single();

  const { data: b1Enr } = await schoolAAdminClient
    .from("student_enrollments")
    .insert({
      school_id: schoolAId,
      student_id: b1Student?.id || "",
      academic_session_id: session2026Id,
      class_section_id: jss1ASectionId,
      status: "ACTIVE",
    })
    .select()
    .single();

  const { data: b2Enr } = await schoolAAdminClient
    .from("student_enrollments")
    .insert({
      school_id: schoolAId,
      student_id: b2Student?.id || "",
      academic_session_id: session2026Id,
      class_section_id: jss1ASectionId,
      status: "ACTIVE",
    })
    .select()
    .single();

  const batchPayload = [
    {
      student_id: b1Student?.id,
      from_enrollment_id: b1Enr?.id,
      from_session_id: session2026Id,
      to_session_id: session2027Id,
      action: "PROMOTED",
      to_section_id: jss2ASectionId,
      average_score: 91,
      reason: "Batch promote A",
    },
    {
      student_id: b2Student?.id,
      from_enrollment_id: b2Enr?.id,
      from_session_id: session2026Id,
      to_session_id: session2027Id,
      action: "PROMOTED",
      to_section_id: jss2ASectionId,
      average_score: 75,
      reason: "Batch promote B",
    },
  ];

  const { data: batchRpcData, error: batchRpcErr } = await schoolAAdminClient.rpc(
    "execute_batch_promotions",
    {
      p_promotions: batchPayload,
    },
  );

  const batchRpcRes = batchRpcData as { total?: number; successful?: number; failed?: number };
  assert(
    !batchRpcErr && batchRpcRes?.total === 2 && batchRpcRes?.successful === 2,
    "9. batch promotion RPC execution: atomic batch of 2 students processed successfully",
    batchRpcErr,
  );

  console.log("\n--- [GROUP 3: TENANT ISOLATION & RLS SECURITY TESTS] ---");

  // Create a promotion in School B
  const schoolBStudentAdm = `PR-SCHB-${Date.now()}`;
  const { data: schBStudent } = await schoolBAdminClient
    .from("students")
    .insert({
      school_id: schoolBId,
      admission_number: schoolBStudentAdm,
      first_name: "SchoolB",
      last_name: "Candidate",
      date_of_birth: "2013-01-01",
      gender: "Male",
    })
    .select()
    .single();

  const { data: schBEnr } = await schoolBAdminClient
    .from("student_enrollments")
    .insert({
      school_id: schoolBId,
      student_id: schBStudent?.id || "",
      academic_session_id: session2026Id,
      class_section_id: jss1ASectionId,
      status: "ACTIVE",
    })
    .select()
    .single();

  const { data: schBPromo } = await schoolBAdminClient
    .from("promotions")
    .insert({
      school_id: schoolBId,
      student_id: schBStudent?.id || "",
      from_enrollment_id: schBEnr?.id || "",
      from_session_id: session2026Id,
      to_session_id: session2027Id,
      action: "PROMOTED",
      average_score: 70,
      approved_by: authBRes.data.user.id,
    })
    .select()
    .single();

  // 10. TENANT ISOLATION (School A queries only return School A promotions)
  const { data: schoolAPromos } = await schoolAAdminClient
    .from("promotions")
    .select("id, school_id");

  const hasSchoolB = schoolAPromos?.some((p) => p.school_id === schoolBId);
  assert(!hasSchoolB, "10. tenant isolation: School A queries only return School A promotions");

  // 11. SCHOOL A CANNOT READ SCHOOL B PROMOTIONS
  const { data: readBFromA } = await schoolAAdminClient
    .from("promotions")
    .select("id")
    .eq("id", schBPromo?.id || "");

  assert(
    !readBFromA || readBFromA.length === 0,
    "11. School A admin cannot read School B promotions",
  );

  // 12. SCHOOL A CANNOT MODIFY SCHOOL B PROMOTIONS
  const { data: modBFromA, error: modBErr } = await schoolAAdminClient
    .from("promotions")
    .update({ reason: "Hacked by School A" })
    .eq("id", schBPromo?.id || "")
    .select();

  assert(
    !modBErr && (!modBFromA || modBFromA.length === 0),
    "12. School A admin cannot modify School B promotions (0 rows updated)",
  );

  // 13. UNAUTHORIZED TEACHER ROLE CANNOT EXECUTE PROMOTION RPC
  const { error: teacherPromoErr } = await teacherClient.rpc("execute_student_promotion", {
    p_student_id: testStudentId,
    p_from_enrollment_id: initialEnrollmentId,
    p_from_session_id: session2026Id,
    p_to_session_id: session2027Id,
    p_action: "PROMOTED",
    p_to_section_id: jss2ASectionId,
  });

  assert(
    !!teacherPromoErr,
    "13. unauthorized teacher role cannot execute promotion RPC (authorization blocked)",
  );

  // 14. UNAUTHORIZED STUDENT ROLE CANNOT EXECUTE PROMOTION RPC
  const { error: studentPromoErr } = await studentClient.rpc("execute_student_promotion", {
    p_student_id: testStudentId,
    p_from_enrollment_id: initialEnrollmentId,
    p_from_session_id: session2026Id,
    p_to_session_id: session2027Id,
    p_action: "PROMOTED",
    p_to_section_id: jss2ASectionId,
  });

  assert(
    !!studentPromoErr,
    "14. unauthorized student role cannot execute promotion RPC (authorization blocked)",
  );

  console.log("\n--- [GROUP 4: REPOSITORY & SERVICE SYNCHRONIZATION TESTS] ---");

  // 15. SUPABASE PROMOTION REPOSITORY CRUD
  const repo = new SupabasePromotionRepository(schoolAAdminClient, schoolAId);
  const candidates = await repo.getCandidates({
    fromSectionId: jss1ASectionId,
    fromSessionId: session2026Id,
  });

  assert(
    candidates.length > 0 && !!candidates[0].studentName && !!candidates[0].admissionNo,
    `15. SupabasePromotionRepository.getCandidates() loaded ${candidates.length} candidates with class/section metadata`,
  );

  // 16. SUPABASE PROMOTION REPOSITORY GET STATS
  const stats = await repo.getStats();
  assert(
    stats.total > 0 && stats.promoted > 0,
    `16. SupabasePromotionRepository.getStats() calculates promotion counts (total=${stats.total}, promoted=${stats.promoted})`,
  );

  // 17. SERVICE SYNCHRONIZATION WITH SUPABASE
  await authService.login("admin@school.demo", PASSWORD);
  const syncedPromotions = await promotionService.syncFromSupabase();
  const memoryPromotions = promotionService.getPromotions();

  assert(
    syncedPromotions.length > 0 &&
      memoryPromotions.length === syncedPromotions.length &&
      getDb().promotions.length === syncedPromotions.length,
    `17. service synchronization with Supabase (synced ${syncedPromotions.length} promotions to reactive store)`,
  );

  console.log("\n==================================================================");
  console.log(`PROMOTION TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("==================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runPromotionTests().catch((err) => {
  console.error("Promotion test suite crashed:", err);
  process.exit(1);
});
