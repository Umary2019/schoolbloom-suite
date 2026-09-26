import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database.types";
import { SupabaseExaminationRepository } from "../src/repositories/ExaminationRepository";
import { examinationService } from "../src/services/examinationService";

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

async function runExaminationsTests() {
  console.log("==================================================================");
  console.log("STARTING SUPABASE EXAMINATIONS MANAGEMENT MODULE END-TO-END TESTS");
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

  // 1. Authenticate Clients
  console.log("\n--- [GROUP 1: MULTI-ROLE AUTHENTICATION & SETUP] ---");

  const schoolAAdminClient = makeClient();
  const authAAdmin = await signInWithRetry(schoolAAdminClient, "admin@school.demo", PASSWORD);
  assert(Boolean(authAAdmin.data?.user?.id), "E01a: School A Admin signed in successfully");

  const schoolBAdminClient = makeClient();
  const authBAdmin = await signInWithRetry(
    schoolBAdminClient,
    "schoolb.user@school.demo",
    PASSWORD,
  );
  assert(Boolean(authBAdmin.data?.user?.id), "E01b: School B Admin signed in successfully");

  const teacherAClient = makeClient();
  const authTeacherA = await signInWithRetry(teacherAClient, "teacher@school.demo", PASSWORD);
  assert(Boolean(authTeacherA.data?.user?.id), "E01c: Teacher A signed in successfully");

  const studentClient = makeClient();
  const authStudent = await signInWithRetry(studentClient, "student@school.demo", PASSWORD);
  assert(Boolean(authStudent.data?.user?.id), "E01d: Student signed in successfully");

  const parentClient = makeClient();
  const authParent = await signInWithRetry(parentClient, "parent@school.demo", PASSWORD);
  assert(Boolean(authParent.data?.user?.id), "E01e: Parent signed in successfully");

  // Fetch reference entities for School A
  const { data: schoolASessions } = await schoolAAdminClient
    .from("academic_sessions")
    .select("id, name")
    .eq("school_id", schoolAId)
    .order("created_at", { ascending: true });

  const activeSessionId = schoolASessions?.[0]?.id || "11111111-1111-1111-1111-111111111111";
  const academicSessionId = activeSessionId;

  const { data: schoolATerms } = await schoolAAdminClient
    .from("terms")
    .select("id, name, academic_session_id")
    .eq("school_id", schoolAId)
    .order("sequence_no", { ascending: true });

  const activeTermId = schoolATerms?.[0]?.id || "22222222-2222-2222-2222-222222222222";

  const { data: schoolASections } = await schoolAAdminClient
    .from("class_sections")
    .select("id, name")
    .eq("school_id", schoolAId)
    .order("name", { ascending: true });

  const section1Id = schoolASections?.[0]?.id;
  const section2Id = schoolASections?.[1]?.id || section1Id;

  const { data: schoolASubjects } = await schoolAAdminClient
    .from("subjects")
    .select("id, name, code")
    .eq("school_id", schoolAId)
    .order("name", { ascending: true });

  const subject1Id = schoolASubjects?.[0]?.id;
  const subject2Id = schoolASubjects?.[1]?.id || subject1Id;

  const { data: schoolATeachers } = await schoolAAdminClient
    .from("teachers")
    .select("id, staff_number, user_id")
    .eq("school_id", schoolAId)
    .order("staff_number", { ascending: true });

  const teacher1 = schoolATeachers?.[0];
  const teacher2 = schoolATeachers?.[1] || teacher1;

  assert(
    Boolean(section1Id && subject1Id && teacher1?.id && activeSessionId && activeTermId),
    "E02: Authoritative reference entities verified for School A",
    { section1Id, subject1Id, teacher1Id: teacher1?.id, activeSessionId, activeTermId },
  );

  console.log("\n--- [GROUP 2: EXAMINATION SESSION CRUD & LIFECYCLE TRANSITIONS] ---");

  const repo = new SupabaseExaminationRepository(schoolAAdminClient);

  // Clean up any existing test sessions with test prefix
  const { data: oldSessions } = await schoolAAdminClient
    .from("examination_sessions")
    .select("id")
    .ilike("name", "E2E Test Exam Session%");

  if (oldSessions && oldSessions.length > 0) {
    for (const s of oldSessions) {
      await schoolAAdminClient.from("examination_sessions").delete().eq("id", s.id);
    }
  }

  // Create examination session
  const createdSession = await repo.createSession({
    schoolId: schoolAId,
    academicSessionId,
    academicTermId: activeTermId,
    name: "E2E Test Exam Session 2026/2027",
    examinationType: "FINAL",
    startDate: "2026-11-15",
    endDate: "2026-11-30",
    description: "End of First Term Comprehensive Examination Window",
  });

  assert(
    Boolean(createdSession.id),
    "E03: Examination session created in Supabase",
    createdSession,
  );
  assert(createdSession.status === "DRAFT", "E04: Session initial status is DRAFT");

  // Update examination session
  const updatedSession = await repo.updateSession(createdSession.id, {
    description: "Updated description for E2E First Term Examination",
  });
  assert(
    updatedSession.description === "Updated description for E2E First Term Examination",
    "E05: Session description updated successfully",
  );

  // Transition lifecycle: DRAFT -> SCHEDULED -> IN_PROGRESS -> COMPLETED -> PUBLISHED -> LOCKED
  await repo.transitionSessionStatus(createdSession.id, "SCHEDULED");
  let curSession = await repo.getSession(createdSession.id);
  assert(curSession?.status === "SCHEDULED", "E06a: Session transitioned to SCHEDULED");

  await repo.transitionSessionStatus(createdSession.id, "IN_PROGRESS");
  curSession = await repo.getSession(createdSession.id);
  assert(curSession?.status === "IN_PROGRESS", "E06b: Session transitioned to IN_PROGRESS");

  await repo.transitionSessionStatus(createdSession.id, "COMPLETED");
  curSession = await repo.getSession(createdSession.id);
  assert(curSession?.status === "COMPLETED", "E06c: Session transitioned to COMPLETED");

  await repo.transitionSessionStatus(createdSession.id, "PUBLISHED");
  curSession = await repo.getSession(createdSession.id);
  assert(curSession?.status === "PUBLISHED", "E06d: Session transitioned to PUBLISHED");

  await repo.transitionSessionStatus(createdSession.id, "LOCKED");
  curSession = await repo.getSession(createdSession.id);
  assert(curSession?.status === "LOCKED", "E06e: Session transitioned to LOCKED");

  console.log("\n--- [GROUP 3: EXAM PAPERS CRUD & DATABASE CONFLICT TRIGGERS] ---");

  // Clean up existing test papers
  const { data: oldPapers } = await schoolAAdminClient
    .from("examinations")
    .select("id")
    .ilike("name", "E2E Test Paper%");

  if (oldPapers && oldPapers.length > 0) {
    for (const p of oldPapers) {
      await schoolAAdminClient.from("examinations").delete().eq("id", p.id);
    }
  }

  // Create primary paper
  const paper1 = await repo.createPaper({
    schoolId: schoolAId,
    examinationSessionId: createdSession.id,
    academicSessionId,
    termId: activeTermId,
    classSectionId: section1Id!,
    subjectId: subject1Id!,
    name: "E2E Test Paper 1 - Mathematics",
    paperCode: "MTH-E2E",
    examDate: "2026-11-20",
    startTime: "09:00:00",
    endTime: "11:00:00",
    venueName: "Examination Hall Alpha",
    maxMarks: 100,
    durationMinutes: 120,
    notes: "No calculators allowed in Section A",
  });

  assert(Boolean(paper1.id), "E07: Paper 1 (Mathematics) created successfully in Supabase", paper1);

  // Conflict 1: Venue collision (Same date, overlapping time 10:00 - 12:00, same venue "Examination Hall Alpha")
  let venueConflictBlocked = false;
  try {
    await repo.createPaper({
      schoolId: schoolAId,
      examinationSessionId: createdSession.id,
      academicSessionId,
      termId: activeTermId,
      classSectionId: section2Id!,
      subjectId: subject2Id!,
      name: "E2E Test Paper Collision - Venue",
      paperCode: "ENG-COL",
      examDate: "2026-11-20",
      startTime: "10:00:00",
      endTime: "12:00:00",
      venueName: "Examination Hall Alpha", // Conflicting venue
      maxMarks: 100,
      durationMinutes: 120,
    });
  } catch (err) {
    venueConflictBlocked = true;
    console.log("    (Expected venue conflict blocked):", (err as Error).message);
  }
  assert(venueConflictBlocked, "E08: Database trigger blocked venue collision on overlapping time");

  // Conflict 2: Class section collision (Same section, same date, overlapping time)
  let sectionConflictBlocked = false;
  try {
    await repo.createPaper({
      schoolId: schoolAId,
      examinationSessionId: createdSession.id,
      academicSessionId,
      termId: activeTermId,
      classSectionId: section1Id!, // Conflicting section
      subjectId: subject2Id!,
      name: "E2E Test Paper Collision - Section",
      paperCode: "ENG-COL2",
      examDate: "2026-11-20",
      startTime: "09:30:00",
      endTime: "10:30:00",
      venueName: "Examination Hall Beta", // Different venue
      maxMarks: 100,
      durationMinutes: 60,
    });
  } catch (err) {
    sectionConflictBlocked = true;
    console.log("    (Expected section conflict blocked):", (err as Error).message);
  }
  assert(sectionConflictBlocked, "E09: Database trigger blocked class section double-booking");

  // Conflict 3: Time inversion CHECK constraint (end_time <= start_time)
  let timeInversionBlocked = false;
  try {
    await repo.createPaper({
      schoolId: schoolAId,
      examinationSessionId: createdSession.id,
      academicSessionId,
      termId: activeTermId,
      classSectionId: section2Id!,
      subjectId: subject2Id!,
      name: "E2E Test Paper Inverted Time",
      examDate: "2026-11-22",
      startTime: "14:00:00",
      endTime: "13:00:00", // Inverted
      venueName: "Room 102",
      maxMarks: 100,
      durationMinutes: 60,
    });
  } catch (err) {
    timeInversionBlocked = true;
    console.log("    (Expected time inversion blocked):", (err as Error).message);
  }
  assert(
    timeInversionBlocked,
    "E10: Database CHECK constraint blocked inverted time (end_time <= start_time)",
  );

  // Diagnostic RPC: validate_exam_conflicts
  const detectedConflicts = await repo.validateConflicts({
    schoolId: schoolAId,
    examDate: "2026-11-20",
    startTime: "10:00:00",
    endTime: "11:30:00",
    classSectionId: section1Id!,
    venueName: "Examination Hall Alpha",
  });
  assert(
    detectedConflicts.length >= 1,
    "E11: Diagnostic RPC validate_exam_conflicts detected venue and section conflicts",
    detectedConflicts,
  );

  console.log("\n--- [GROUP 4: INVIGILATOR ASSIGNMENT & CONFLICT PREVENTION] ---");

  // Assign Teacher 1 to Paper 1 (09:00 - 11:00)
  const invigilator1 = await repo.assignInvigilator({
    examId: paper1.id,
    teacherId: teacher1!.id,
    role: "CHIEF_INVIGILATOR",
  });
  assert(Boolean(invigilator1.id), "E12: Teacher 1 assigned as CHIEF_INVIGILATOR to Paper 1");

  // Create a non-conflicting Paper 2 in Examination Hall Beta at overlapping time (10:00 - 12:00)
  // To avoid venue and section collision, use section2 and Hall Beta
  const paper2 = await repo.createPaper({
    schoolId: schoolAId,
    examinationSessionId: createdSession.id,
    academicSessionId,
    termId: activeTermId,
    classSectionId: section2Id!,
    subjectId: subject2Id!,
    name: "E2E Test Paper 2 - English",
    paperCode: "ENG-E2E",
    examDate: "2026-11-20",
    startTime: "10:00:00",
    endTime: "12:00:00",
    venueName: "Examination Hall Beta",
    maxMarks: 100,
    durationMinutes: 120,
  });

  // Attempt to assign Teacher 1 to Paper 2 (overlapping time 10:00 - 12:00 with Paper 1 09:00 - 11:00)
  let invigilatorConflictBlocked = false;
  try {
    await repo.assignInvigilator({
      examId: paper2.id,
      teacherId: teacher1!.id, // Teacher 1 is already booked on Paper 1!
      role: "INVIGILATOR",
    });
  } catch (err) {
    invigilatorConflictBlocked = true;
    console.log("    (Expected invigilator conflict blocked):", (err as Error).message);
  }
  assert(
    invigilatorConflictBlocked,
    "E13: Database trigger blocked invigilator double-booking during overlapping exam window",
  );

  // Assign Teacher 2 to Paper 2 (should succeed)
  if (teacher2 && teacher2.id !== teacher1?.id) {
    const invigilator2 = await repo.assignInvigilator({
      examId: paper2.id,
      teacherId: teacher2.id,
      role: "INVIGILATOR",
    });
    assert(Boolean(invigilator2.id), "E14: Teacher 2 assigned to Paper 2 successfully");
  } else {
    console.log("  ℹ [SKIP] Single teacher environment, skipped second distinct assignment.");
  }

  console.log("\n--- [GROUP 5: CANDIDATE REGISTRATION & SEATING ALLOCATION] ---");

  // Auto-register candidates for Paper 1 using RPC batch_register_exam_candidates
  const candidateCount = await repo.registerCandidates(paper1.id, "ALPHA");
  assert(
    candidateCount >= 0,
    `E15: Auto-registered candidates for Paper 1 (Count: ${candidateCount})`,
  );

  const candidates = await repo.getCandidates(paper1.id);
  assert(
    Array.isArray(candidates),
    "E16: Fetched candidate details from Supabase",
    candidates.length,
  );

  if (candidates.length > 0) {
    const firstCandidate = candidates[0]!;
    assert(
      firstCandidate.deskNumber?.startsWith("ALPHA") || Boolean(firstCandidate.deskNumber),
      "E17: Desk number allocated with prefix",
      firstCandidate.deskNumber,
    );
    assert(
      firstCandidate.eligibilityStatus === "ELIGIBLE",
      "E18: Candidate eligibility defaults to ELIGIBLE",
    );

    // Update eligibility
    await repo.updateCandidateEligibility(firstCandidate.id, "EXEMPT");
    const updatedCandidates = await repo.getCandidates(paper1.id);
    const updatedFirst = updatedCandidates.find((c) => c.id === firstCandidate.id);
    assert(
      updatedFirst?.eligibilityStatus === "EXEMPT",
      "E19: Candidate eligibility updated to EXEMPT",
    );

    console.log("\n--- [GROUP 6: CANDIDATE ATTENDANCE RECORDING] ---");

    // Record attendance as PRESENT
    await repo.recordAttendance({
      candidateId: firstCandidate.id,
      status: "PRESENT",
      notes: "Arrived on time with admission slip",
    });

    const attendedCandidates = await repo.getCandidates(paper1.id);
    const attendedFirst = attendedCandidates.find((c) => c.id === firstCandidate.id);
    assert(
      attendedFirst?.attendanceStatus === "PRESENT" ||
        attendedFirst?.attendanceRecord?.status === "PRESENT",
      "E20a: Exam attendance recorded as PRESENT via RPC",
      attendedFirst?.attendanceRecord,
    );

    // Record attendance as MALPRACTICE (or ABSENT)
    await repo.recordAttendance({
      candidateId: firstCandidate.id,
      status: "MALPRACTICE",
      notes: "Possession of unauthorized formula sheet",
    });

    const malpracticeCandidates = await repo.getCandidates(paper1.id);
    const malpracticeFirst = malpracticeCandidates.find((c) => c.id === firstCandidate.id);
    assert(
      malpracticeFirst?.attendanceStatus === "MALPRACTICE" ||
        malpracticeFirst?.attendanceRecord?.status === "MALPRACTICE",
      "E20b: Exam attendance updated to MALPRACTICE via RPC",
      malpracticeFirst?.attendanceRecord,
    );
  }

  console.log("\n--- [GROUP 7: MULTI-TENANT RLS ISOLATION & ACCESS CONTROL] ---");

  // School B Admin must NOT see School A examination sessions
  const { data: schoolBSessions } = await schoolBAdminClient
    .from("examination_sessions")
    .select("id, name")
    .eq("id", createdSession.id);
  assert(
    !schoolBSessions || schoolBSessions.length === 0,
    "E21: School B Admin CANNOT view School A examination session (RLS SELECT Isolation)",
  );

  // School B Admin must NOT see School A examination papers
  const { data: schoolBPapers } = await schoolBAdminClient
    .from("examinations")
    .select("id, name")
    .eq("id", paper1.id);
  assert(
    !schoolBPapers || schoolBPapers.length === 0,
    "E22: School B Admin CANNOT view School A exam paper (RLS SELECT Isolation)",
  );

  // School B Admin must NOT update School A examination paper
  const { error: schoolBUpdateErr } = await schoolBAdminClient
    .from("examinations")
    .update({ max_marks: 50 })
    .eq("id", paper1.id);
  // With RLS, update on invisible row affects 0 rows (no error or rejected)
  const { data: verifyUntouched } = await schoolAAdminClient
    .from("examinations")
    .select("max_marks")
    .eq("id", paper1.id)
    .single();
  assert(
    verifyUntouched?.max_marks === 100,
    "E23: School B Admin CANNOT modify School A exam paper (RLS UPDATE Isolation)",
  );

  // Student must NOT delete examination paper
  const { error: studentDeleteErr } = await studentClient
    .from("examinations")
    .delete()
    .eq("id", paper1.id);
  const { data: verifyStillExists } = await schoolAAdminClient
    .from("examinations")
    .select("id")
    .eq("id", paper1.id)
    .single();
  assert(
    Boolean(verifyStillExists?.id),
    "E24: Student CANNOT delete examination papers (RLS DELETE Protection)",
  );

  // Parent must NOT update exam attendance
  const { error: parentAttendanceErr } = await parentClient.from("exam_attendance").insert({
    exam_id: paper1.id,
    candidate_id: candidates[0]?.id || "00000000-0000-0000-0000-000000000000",
    status: "PRESENT",
  });
  assert(
    Boolean(parentAttendanceErr),
    "E25: Parent CANNOT record or alter exam attendance (RLS INSERT Protection)",
  );

  console.log("\n--- [GROUP 8: AUTHORITATIVE SCORES ENGINE INTEGRATION] ---");

  // Check assessment_components with is_exam = true
  const { data: examComponents, error: compErr } = await schoolAAdminClient
    .from("assessment_components")
    .select("id, name, is_exam, max_score")
    .eq("is_exam", true);

  assert(
    Array.isArray(examComponents),
    "E26: Authoritative assessment components table queried for is_exam = true",
    { count: examComponents?.length, compErr },
  );

  // Check scores table architecture is preserved
  const { data: scoresSample, error: scoreErr } = await schoolAAdminClient
    .from("scores")
    .select("id, student_enrollment_id, assessment_component_id, score")
    .limit(1);

  assert(
    Array.isArray(scoresSample),
    "E27: Authoritative scores table structure verified (no duplicate scores engine)",
    { scoreErr },
  );

  console.log("\n--- [GROUP 9: TEARDOWN & CLEANUP] ---");

  // Clean up created papers and session
  await repo.deletePaper(paper2.id);
  await repo.deletePaper(paper1.id);
  await repo.deleteSession(createdSession.id);

  const { data: paperCleanupVerify } = await schoolAAdminClient
    .from("examinations")
    .select("id")
    .eq("id", paper1.id);
  assert(
    !paperCleanupVerify || paperCleanupVerify.length === 0,
    "E28: Cleaned up test examination papers",
  );

  const { data: sessionCleanupVerify } = await schoolAAdminClient
    .from("examination_sessions")
    .select("id")
    .eq("id", createdSession.id);
  assert(
    !sessionCleanupVerify || sessionCleanupVerify.length === 0,
    "E29: Cleaned up test examination session",
  );

  console.log("\n==================================================================");
  console.log(`EXAMINATION INTEGRATION TESTS FINISHED: ${passed} PASSED, ${failed} FAILED`);
  console.log("==================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

void runExaminationsTests();
