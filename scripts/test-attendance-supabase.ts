import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database.types";
import { attendancePercentage } from "../src/lib/engine";
import { formatSupabaseError } from "../src/lib/errorUtils";
import type { AttendanceRecord } from "../src/types";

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

async function runAttendanceTests() {
  console.log("==================================================================");
  console.log("STARTING SUPABASE ATTENDANCE MODULE INTEGRATION TESTS");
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
  const jss1aId = "d1111111-0000-0000-0000-000000000001";
  const jss1bId = "d1111111-0000-0000-0000-000000000002";
  const jss2aId = "d1111111-0000-0000-0000-000000000003";
  const termId = "22222222-2222-2222-2222-222222222222";
  const teacherAId = "f1111111-0000-0000-0000-000000000001";
  const mathSubjectId = "b1111111-0000-0000-0000-000000000001";

  const adminClient = makeClient();
  const teacherAClient = makeClient();
  const teacherBClient = makeClient();
  const formMasterClient = makeClient();
  const schoolBClient = makeClient();
  const studentClient = makeClient();
  const parentClient = makeClient();

  // -----------------------------------------------------------------------------
  // SECTION 1: AUTHENTICATION
  // -----------------------------------------------------------------------------
  console.log("\n[SECTION 1] Authenticating Test Users...");
  const adminAuth = await signInWithRetry(adminClient, "admin@school.demo", PASSWORD);
  assert(!!adminAuth.data?.user?.id, "Admin authenticated successfully");

  const tAAuth = await signInWithRetry(teacherAClient, "teacher@school.demo", PASSWORD);
  assert(!!tAAuth.data?.user?.id, "Teacher A authenticated successfully");

  const tBAuth = await signInWithRetry(teacherBClient, "teacher.b@school.demo", PASSWORD);
  assert(!!tBAuth.data?.user?.id, "Teacher B authenticated successfully");

  const fmAuth = await signInWithRetry(formMasterClient, "formmaster@school.demo", PASSWORD);
  assert(!!fmAuth.data?.user?.id, "Form Master authenticated successfully");

  const sBAuth = await signInWithRetry(schoolBClient, "schoolb.user@school.demo", PASSWORD);
  assert(!!sBAuth.data?.user?.id, "School B Admin authenticated successfully");

  await signInWithRetry(studentClient, "student@school.demo", PASSWORD);
  await signInWithRetry(parentClient, "parent@school.demo", PASSWORD);

  const testSessionIds: string[] = [];

  // Pre-clean any leftover sessions from previous aborted runs
  await adminClient.from("attendance_sessions").delete().eq("attendance_date", "2026-09-25");

  // -----------------------------------------------------------------------------
  // SECTION 2: DAILY ATTENDANCE & TEACHER A FLOW (PROMPT SECTION 34)
  // -----------------------------------------------------------------------------
  console.log("\n[SECTION 2] Teacher A Marks Daily Attendance for JSS 2A...");
  // 1. Verify JSS 2A enrolled students
  const { data: jss2aEnrollments } = await teacherAClient
    .from("student_enrollments")
    .select("id, student_id, students(id, first_name, last_name, admission_number)")
    .eq("class_section_id", jss2aId)
    .eq("status", "ACTIVE");

  assert((jss2aEnrollments?.length ?? 0) >= 2, "Verified JSS 2A has enrolled students");

  const ahmadEnr = jss2aEnrollments?.find(
    (e) => (e.students as { first_name: string } | null)?.first_name === "Ahmad",
  );
  const musaEnr = jss2aEnrollments?.find(
    (e) => (e.students as { first_name: string } | null)?.first_name === "Musa",
  );
  assert(!!ahmadEnr && !!musaEnr, "Identified Ahmad Bello and Musa Ibrahim enrollments");

  // 2. Teacher A creates attendance session for JSS 2A on 2026-09-25
  const testDate = "2026-09-25";
  const { data: session2A, error: sErr } = await teacherAClient
    .from("attendance_sessions")
    .insert({
      school_id: schoolAId,
      term_id: termId,
      class_section_id: jss2aId,
      attendance_date: testDate,
      session_type: "DAILY",
      teacher_id: teacherAId,
      status: "DRAFT",
    })
    .select()
    .single();

  assert(!sErr && !!session2A?.id, "Teacher A created JSS 2A attendance session");
  if (session2A?.id) testSessionIds.push(session2A.id);

  // 3. Mark All Present (initial state)
  const initialRecords = [
    {
      attendance_session_id: session2A!.id,
      student_enrollment_id: ahmadEnr!.id,
      status: "PRESENT",
      note: "Present at roll call",
    },
    {
      attendance_session_id: session2A!.id,
      student_enrollment_id: musaEnr!.id,
      status: "PRESENT",
      note: "Present at roll call",
    },
  ];

  const { error: rInitErr } = await teacherAClient
    .from("attendance_records")
    .upsert(initialRecords, { onConflict: "attendance_session_id, student_enrollment_id" });
  assert(!rInitErr, "Marked All Present in JSS 2A");

  // 4. Change Ahmad to Absent, Change Musa to Late (exact prompt flow)
  const updatedRecords = [
    {
      attendance_session_id: session2A!.id,
      student_enrollment_id: ahmadEnr!.id,
      status: "ABSENT",
      note: "Unexcused morning absence",
    },
    {
      attendance_session_id: session2A!.id,
      student_enrollment_id: musaEnr!.id,
      status: "LATE",
      note: "Arrived at 8:30 AM",
    },
  ];

  const { error: rUpErr } = await teacherAClient
    .from("attendance_records")
    .upsert(updatedRecords, { onConflict: "attendance_session_id, student_enrollment_id" });
  assert(!rUpErr, "Saved updated attendance (Ahmad = ABSENT, Musa = LATE)");

  // 5. Read back from Supabase & verify persistence
  const { data: fetchedRecords } = await teacherAClient
    .from("attendance_records")
    .select("status, note, student_enrollment_id")
    .eq("attendance_session_id", session2A!.id);

  const ahmadRecord = fetchedRecords?.find((r) => r.student_enrollment_id === ahmadEnr!.id);
  const musaRecord = fetchedRecords?.find((r) => r.student_enrollment_id === musaEnr!.id);

  assert(ahmadRecord?.status === "ABSENT", "Persisted: Ahmad Bello status is ABSENT");
  assert(musaRecord?.status === "LATE", "Persisted: Musa Ibrahim status is LATE");

  // -----------------------------------------------------------------------------
  // SECTION 3: ATTENDANCE CALCULATIONS (STUDENT & CLASS STATS)
  // -----------------------------------------------------------------------------
  console.log("\n[SECTION 3] Verifying Attendance Statistics & Calculations...");
  // Student statistics calculation for Ahmad (1 session, ABSENT)
  const ahmadMapped: AttendanceRecord[] = [
    {
      id: "rec-1",
      sessionId: session2A!.id,
      studentId: ahmadEnr!.student_id,
      status: "absent",
    },
  ];
  const ahmadRate = attendancePercentage(ahmadMapped);
  assert(ahmadRate === 0, "Ahmad attendance rate is 0% (ABSENT)");

  // Student statistics calculation for Musa (1 session, LATE)
  const musaMapped: AttendanceRecord[] = [
    {
      id: "rec-2",
      sessionId: session2A!.id,
      studentId: musaEnr!.student_id,
      status: "late",
    },
  ];
  const musaRate = attendancePercentage(musaMapped);
  assert(musaRate === 100, "Musa attendance rate is 100% (LATE counts as attended in formula)");

  // Class statistics calculation (1 ABSENT, 1 LATE => 50% rate)
  const classMapped: AttendanceRecord[] = [...ahmadMapped, ...musaMapped];
  const classRate = attendancePercentage(classMapped);
  assert(classRate === 50, "Class JSS 2A attendance rate is 50%");

  // -----------------------------------------------------------------------------
  // SECTION 4: TEACHER AUTHORIZATION & ASSIGNMENT ISOLATION
  // -----------------------------------------------------------------------------
  console.log("\n[SECTION 4] Testing Teacher Assignment Isolation...");
  // Teacher A attempts to insert for JSS 1B (unassigned class section)
  const { data: unauthTA, error: eUnauthTA } = await teacherAClient
    .from("attendance_sessions")
    .insert({
      school_id: schoolAId,
      term_id: termId,
      class_section_id: jss1bId, // Teacher A has NO assignment in JSS 1B
      attendance_date: "2026-09-25",
      session_type: "DAILY",
      teacher_id: teacherAId,
      status: "DRAFT",
    })
    .select();

  assert(
    !unauthTA && eUnauthTA?.code === "42501",
    "RLS blocks Teacher A from marking attendance for unassigned class (JSS 1B)",
  );

  // Teacher B attempts to insert for JSS 2A (unassigned to Teacher B)
  const { data: unauthTB, error: eUnauthTB } = await teacherBClient
    .from("attendance_sessions")
    .insert({
      school_id: schoolAId,
      term_id: termId,
      class_section_id: jss2aId, // Teacher B has NO assignment in JSS 2A
      attendance_date: "2026-09-25",
      session_type: "DAILY",
      teacher_id: "f1111111-0000-0000-0000-000000000002",
      status: "DRAFT",
    })
    .select();

  assert(
    !unauthTB && eUnauthTB?.code === "42501",
    "RLS blocks Teacher B from marking attendance for JSS 2A (unassigned)",
  );

  // -----------------------------------------------------------------------------
  // SECTION 5: FORM MASTER AUTHORIZATION
  // -----------------------------------------------------------------------------
  console.log("\n[SECTION 5] Testing Form Master Authorization...");
  // Form Master reads JSS 2A sessions
  const { data: fmRead } = await formMasterClient
    .from("attendance_sessions")
    .select("*")
    .eq("class_section_id", jss2aId);
  assert((fmRead?.length ?? 0) > 0, "Form Master can view assigned class (JSS 2A) attendance");

  // Form Master attempts to insert for unassigned class (JSS 1B)
  const { data: fmUnauth, error: eFMUnauth } = await formMasterClient
    .from("attendance_sessions")
    .insert({
      school_id: schoolAId,
      term_id: termId,
      class_section_id: jss1bId, // Form Master has NO assignment in JSS 1B
      attendance_date: "2026-09-25",
      session_type: "DAILY",
      teacher_id: "c99ab961-7e07-444f-b44a-cb534f35e051",
      status: "DRAFT",
    })
    .select();

  assert(
    !fmUnauth && eFMUnauth?.code === "42501",
    "RLS blocks Form Master from marking unassigned class (JSS 1B)",
  );

  // -----------------------------------------------------------------------------
  // SECTION 6: TENANT ISOLATION (SCHOOL A VS SCHOOL B)
  // -----------------------------------------------------------------------------
  console.log("\n[SECTION 6] Testing Multi-School Tenant Isolation...");
  // School B reads School A attendance sessions
  const { data: sBReadSessions } = await schoolBClient
    .from("attendance_sessions")
    .select("*")
    .eq("school_id", schoolAId);
  assert(sBReadSessions?.length === 0, "School B admin CANNOT see School A attendance sessions");

  // School B reads School A attendance records
  const { data: sBReadRecords } = await schoolBClient
    .from("attendance_records")
    .select("*")
    .eq("attendance_session_id", session2A!.id);
  assert(sBReadRecords?.length === 0, "School B admin CANNOT see School A attendance records");

  // School B attempts to insert into School A
  const { error: eSBInsert } = await schoolBClient.from("attendance_sessions").insert({
    school_id: schoolAId,
    term_id: termId,
    class_section_id: jss2aId,
    attendance_date: "2026-09-26",
    session_type: "DAILY",
    teacher_id: teacherAId,
    status: "DRAFT",
  });
  assert(
    eSBInsert?.code === "42501",
    "RLS blocks School B admin from inserting into School A attendance",
  );

  // School B attempts to update School A session
  const { data: sBUpdate } = await schoolBClient
    .from("attendance_sessions")
    .update({ status: "LOCKED" })
    .eq("id", session2A!.id)
    .select();
  assert(
    (sBUpdate?.length ?? 0) === 0,
    "RLS blocks School B admin from modifying School A attendance",
  );

  // -----------------------------------------------------------------------------
  // SECTION 7: PERIOD ATTENDANCE INTEGRATION
  // -----------------------------------------------------------------------------
  console.log("\n[SECTION 7] Testing Period Attendance Integration...");
  const { data: periodSession, error: pErr } = await teacherAClient
    .from("attendance_sessions")
    .insert({
      school_id: schoolAId,
      term_id: termId,
      class_section_id: jss2aId,
      attendance_date: "2026-09-25",
      session_type: "PERIOD",
      subject_id: mathSubjectId,
      period_number: 1,
      teacher_id: teacherAId,
      status: "DRAFT",
    })
    .select()
    .single();

  assert(
    !pErr && !!periodSession?.id,
    "Teacher A created Period Attendance session (Math Period 1)",
  );
  if (periodSession?.id) testSessionIds.push(periodSession.id);

  // Bulk upsert records for period session
  const { error: pRecErr } = await teacherAClient.from("attendance_records").upsert(
    [
      {
        attendance_session_id: periodSession!.id,
        student_enrollment_id: ahmadEnr!.id,
        status: "PRESENT",
      },
      {
        attendance_session_id: periodSession!.id,
        student_enrollment_id: musaEnr!.id,
        status: "PRESENT",
      },
    ],
    { onConflict: "attendance_session_id, student_enrollment_id" },
  );
  assert(!pRecErr, "Saved Period Attendance records for Ahmad and Musa");

  // -----------------------------------------------------------------------------
  // SECTION 8: PARENT & STUDENT ACCESS CONTROL
  // -----------------------------------------------------------------------------
  console.log("\n[SECTION 8] Testing Parent & Student Access Control...");
  const { error: eStudentInsert } = await studentClient.from("attendance_sessions").insert({
    school_id: schoolAId,
    term_id: termId,
    class_section_id: jss2aId,
    attendance_date: "2026-09-27",
    session_type: "DAILY",
    teacher_id: teacherAId,
  });
  assert(eStudentInsert?.code === "42501", "RLS blocks Student from creating attendance");

  const { error: eParentInsert } = await parentClient.from("attendance_sessions").insert({
    school_id: schoolAId,
    term_id: termId,
    class_section_id: jss2aId,
    attendance_date: "2026-09-27",
    session_type: "DAILY",
    teacher_id: teacherAId,
  });
  assert(eParentInsert?.code === "42501", "RLS blocks Parent from creating attendance");

  // -----------------------------------------------------------------------------
  // SECTION 9: DUPLICATE RECORD PREVENTION
  // -----------------------------------------------------------------------------
  console.log("\n[SECTION 9] Testing Duplicate Record Prevention...");
  const { error: eDupRecord } = await adminClient.from("attendance_records").insert({
    attendance_session_id: session2A!.id,
    student_enrollment_id: ahmadEnr!.id,
    status: "PRESENT",
  });
  assert(
    eDupRecord?.code === "23505",
    "Database unique constraint blocks duplicate attendance record for same session + enrollment",
  );

  const formattedErr = formatSupabaseError(eDupRecord);
  assert(
    formattedErr.includes("Attendance record already exists for this student in this session") ||
      formattedErr.includes("already exists"),
    `Error properly formatted: "${formattedErr}"`,
  );

  // -----------------------------------------------------------------------------
  // CLEANUP
  // -----------------------------------------------------------------------------
  console.log("\n[CLEANUP] Cleaning up test attendance sessions...");
  for (const id of testSessionIds) {
    await adminClient.from("attendance_sessions").delete().eq("id", id);
  }
  console.log(`Cleaned up ${testSessionIds.length} test sessions.`);

  console.log("\n==================================================================");
  console.log(`ATTENDANCE INTEGRATION TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("==================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runAttendanceTests().catch((err) => {
  console.error("Fatal error running attendance integration tests:", err);
  process.exit(1);
});
