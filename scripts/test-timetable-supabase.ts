import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database.types";
import { SupabaseTimetableRepository } from "../src/repositories/TimetableRepository";
import { timetableService } from "../src/services/timetableService";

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

async function runTimetableTests() {
  console.log("==================================================================");
  console.log("STARTING SUPABASE TIMETABLE MANAGEMENT MODULE END-TO-END TESTS");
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
  assert(Boolean(authAAdmin.data?.user?.id), "T01a: School A Admin signed in successfully");

  const schoolBAdminClient = makeClient();
  const authBAdmin = await signInWithRetry(
    schoolBAdminClient,
    "schoolb.user@school.demo",
    PASSWORD,
  );
  assert(Boolean(authBAdmin.data?.user?.id), "T01b: School B Admin signed in successfully");

  const teacherAClient = makeClient();
  const authTeacherA = await signInWithRetry(teacherAClient, "teacher@school.demo", PASSWORD);
  assert(Boolean(authTeacherA.data?.user?.id), "T01c: Teacher A signed in successfully");

  const teacherBClient = makeClient();
  const authTeacherB = await signInWithRetry(teacherBClient, "teacher.b@school.demo", PASSWORD);
  assert(Boolean(authTeacherB.data?.user?.id), "T01d: Teacher B signed in successfully");

  const studentClient = makeClient();
  const authStudent = await signInWithRetry(studentClient, "student@school.demo", PASSWORD);
  assert(Boolean(authStudent.data?.user?.id), "T01e: Student signed in successfully");

  const parentClient = makeClient();
  const authParent = await signInWithRetry(parentClient, "parent@school.demo", PASSWORD);
  assert(Boolean(authParent.data?.user?.id), "T01f: Parent signed in successfully");

  // Fetch reference entities for School A
  const { data: schoolASessions } = await schoolAAdminClient
    .from("academic_sessions")
    .select("id, name")
    .eq("school_id", schoolAId)
    .order("created_at", { ascending: true });

  const activeSessionId = schoolASessions?.[0]?.id || "11111111-1111-1111-1111-111111111111";

  const { data: schoolATerms } = await schoolAAdminClient
    .from("terms")
    .select("id, name, academic_session_id")
    .eq("school_id", schoolAId)
    .order("sequence_no", { ascending: true });

  const activeTerm1Id = schoolATerms?.[0]?.id || "22222222-2222-2222-2222-222222222222";
  let activeTerm2Id = schoolATerms?.[1]?.id;

  if (!activeTerm2Id) {
    const { data: createdTerm2 } = await schoolAAdminClient
      .from("terms")
      .insert({
        school_id: schoolAId,
        academic_session_id: activeSessionId,
        name: "Second Term",
        sequence_no: 2,
        start_date: "2027-01-10",
        end_date: "2027-04-15",
        status: "CLOSED",
        is_current: false,
      })
      .select("id")
      .single();
    activeTerm2Id = createdTerm2?.id || "22222222-2222-2222-2222-222222222223";
  }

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

  // Ensure a test room exists for School A
  let testRoomId: string | null = null;
  const { data: existingRooms } = await schoolAAdminClient
    .from("rooms")
    .select("id, name")
    .eq("school_id", schoolAId)
    .limit(1);

  if (existingRooms && existingRooms.length > 0 && existingRooms[0]) {
    testRoomId = existingRooms[0].id;
  } else {
    const { data: newRoom } = await schoolAAdminClient
      .from("rooms")
      .insert({
        school_id: schoolAId,
        name: "Science Lab 101",
        type: "LABORATORY",
        capacity: 40,
        status: "ACTIVE",
      })
      .select("id")
      .single();
    testRoomId = newRoom?.id || null;
  }

  // Reference entities for School B
  const { data: schoolBSections } = await schoolBAdminClient
    .from("class_sections")
    .select("id, name")
    .eq("school_id", schoolBId)
    .limit(1);
  const schoolBSectionId = schoolBSections?.[0]?.id;

  const { data: schoolBTeachers } = await schoolBAdminClient
    .from("teachers")
    .select("id")
    .eq("school_id", schoolBId)
    .limit(1);
  const schoolBTeacherId = schoolBTeachers?.[0]?.id;

  assert(
    Boolean(section1Id && subject1Id && teacher1?.id && activeSessionId && activeTerm1Id),
    "T02: Core reference entities verified for School A",
    { section1Id, subject1Id, teacher1Id: teacher1?.id, activeSessionId, activeTerm1Id },
  );

  // Clean up any existing test timetable entries for fresh test run
  await schoolAAdminClient
    .from("timetable_entries")
    .delete()
    .eq("school_id", schoolAId)
    .eq("academic_session_id", activeSessionId);

  await schoolBAdminClient.from("timetable_entries").delete().eq("school_id", schoolBId);

  console.log("\n--- [GROUP 2: DATABASE CONFLICT TRIGGER VALIDATION] ---");

  // T03: Valid entry creation
  const { data: entry1, error: entry1Err } = await schoolAAdminClient
    .from("timetable_entries")
    .insert({
      school_id: schoolAId,
      academic_session_id: activeSessionId,
      term_id: activeTerm1Id,
      academic_term_id: activeTerm1Id,
      class_section_id: section1Id!,
      subject_id: subject1Id!,
      teacher_id: teacher1!.id,
      day_of_week: "Monday",
      period_number: 1,
      start_time: "08:00:00",
      end_time: "08:45:00",
      room_name: "Room 101",
      room_id: testRoomId,
      status: "ACTIVE",
      notes: "Period 1 Maths",
    })
    .select()
    .single();

  assert(
    Boolean(entry1?.id && !entry1Err),
    "T03: Inserted valid timetable entry Monday Period 1",
    entry1Err?.message,
  );

  // T04: Teacher conflict trigger: same teacher, same day, same period in different section
  const { error: teacherConflictErr } = await schoolAAdminClient.from("timetable_entries").insert({
    school_id: schoolAId,
    academic_session_id: activeSessionId,
    term_id: activeTerm1Id,
    class_section_id: section2Id!,
    subject_id: subject2Id!,
    teacher_id: teacher1!.id, // Same teacher!
    day_of_week: "Monday",
    period_number: 1,
    start_time: "08:00:00",
    end_time: "08:45:00",
    room_name: "Room 102",
    status: "ACTIVE",
  });

  assert(
    Boolean(teacherConflictErr && teacherConflictErr.message.includes("TEACHER_CONFLICT")),
    "T04: Database trigger blocked Teacher conflict (same teacher scheduled twice at same time)",
    teacherConflictErr?.message,
  );

  // T05: Class Section conflict trigger: same section, same day, same period with different teacher
  const { error: classConflictErr } = await schoolAAdminClient.from("timetable_entries").insert({
    school_id: schoolAId,
    academic_session_id: activeSessionId,
    term_id: activeTerm1Id,
    class_section_id: section1Id!, // Same class section!
    subject_id: subject2Id!,
    teacher_id: teacher2!.id,
    day_of_week: "Monday",
    period_number: 1,
    start_time: "08:00:00",
    end_time: "08:45:00",
    room_name: "Room 102",
    status: "ACTIVE",
  });

  assert(
    Boolean(classConflictErr && classConflictErr.message.includes("CLASS_CONFLICT")),
    "T05: Database trigger blocked Class conflict (section scheduled with two subjects at same time)",
    classConflictErr?.message,
  );

  // T06: Room conflict trigger by room_name
  const { error: roomNameConflictErr } = await schoolAAdminClient.from("timetable_entries").insert({
    school_id: schoolAId,
    academic_session_id: activeSessionId,
    term_id: activeTerm1Id,
    class_section_id: section2Id!,
    subject_id: subject2Id!,
    teacher_id: teacher2!.id,
    day_of_week: "Monday",
    period_number: 1,
    start_time: "08:00:00",
    end_time: "08:45:00",
    room_name: "Room 101", // Same room name!
    status: "ACTIVE",
  });

  assert(
    Boolean(roomNameConflictErr && roomNameConflictErr.message.includes("ROOM_CONFLICT")),
    "T06: Database trigger blocked Room collision by room_name",
    roomNameConflictErr?.message,
  );

  // T07: Room conflict trigger by room_id
  if (testRoomId) {
    const { error: roomIdConflictErr } = await schoolAAdminClient.from("timetable_entries").insert({
      school_id: schoolAId,
      academic_session_id: activeSessionId,
      term_id: activeTerm1Id,
      class_section_id: section2Id!,
      subject_id: subject2Id!,
      teacher_id: teacher2!.id,
      day_of_week: "Monday",
      period_number: 1,
      start_time: "08:00:00",
      end_time: "08:45:00",
      room_id: testRoomId, // Same room id!
      status: "ACTIVE",
    });

    assert(
      Boolean(roomIdConflictErr && roomIdConflictErr.message.includes("ROOM_CONFLICT")),
      "T07: Database trigger blocked Room collision by room_id",
      roomIdConflictErr?.message,
    );
  }

  // T08: Time validation: end_time <= start_time
  const { error: invalidTimeErr } = await schoolAAdminClient.from("timetable_entries").insert({
    school_id: schoolAId,
    academic_session_id: activeSessionId,
    term_id: activeTerm1Id,
    class_section_id: section2Id!,
    subject_id: subject2Id!,
    teacher_id: teacher2!.id,
    day_of_week: "Monday",
    period_number: 2,
    start_time: "09:30:00",
    end_time: "08:45:00", // Invalid: end is before start
    room_name: "Room 102",
    status: "ACTIVE",
  });

  assert(
    Boolean(invalidTimeErr && invalidTimeErr.message.includes("INVALID_TIME")),
    "T08: Database trigger blocked invalid schedule time (end_time <= start_time)",
    invalidTimeErr?.message,
  );

  // T09: Cross-tenant integrity: section from School B assigned to School A
  if (schoolBSectionId) {
    const { error: crossTenantSectionErr } = await schoolAAdminClient
      .from("timetable_entries")
      .insert({
        school_id: schoolAId,
        academic_session_id: activeSessionId,
        term_id: activeTerm1Id,
        class_section_id: schoolBSectionId, // Foreign school section!
        subject_id: subject1Id!,
        teacher_id: teacher1!.id,
        day_of_week: "Tuesday",
        period_number: 1,
        start_time: "08:00:00",
        end_time: "08:45:00",
        status: "ACTIVE",
      });

    assert(
      Boolean(crossTenantSectionErr && crossTenantSectionErr.message.includes("TENANT_CONFLICT")),
      "T09: Database trigger rejected foreign tenant class_section",
      crossTenantSectionErr?.message,
    );
  }

  // T10: Cross-tenant integrity: teacher from School B assigned to School A
  if (schoolBTeacherId) {
    const { error: crossTenantTeacherErr } = await schoolAAdminClient
      .from("timetable_entries")
      .insert({
        school_id: schoolAId,
        academic_session_id: activeSessionId,
        term_id: activeTerm1Id,
        class_section_id: section1Id!,
        subject_id: subject1Id!,
        teacher_id: schoolBTeacherId, // Foreign school teacher!
        day_of_week: "Tuesday",
        period_number: 1,
        start_time: "08:00:00",
        end_time: "08:45:00",
        status: "ACTIVE",
      });

    assert(
      Boolean(crossTenantTeacherErr && crossTenantTeacherErr.message.includes("TENANT_CONFLICT")),
      "T10: Database trigger rejected foreign tenant teacher",
      crossTenantTeacherErr?.message,
    );
  }

  console.log("\n--- [GROUP 3: PRE-VALIDATION RPC (NON-THROWING) TESTS] ---");

  // T11: RPC validate_timetable_conflicts detects teacher conflict
  const { data: rpcTeacherConflicts } = await schoolAAdminClient.rpc(
    "validate_timetable_conflicts",
    {
      p_school_id: schoolAId,
      p_session_id: activeSessionId,
      p_term_id: activeTerm1Id,
      p_section_id: section2Id!,
      p_teacher_id: teacher1!.id, // Busy teacher
      p_subject_id: subject2Id!,
      p_day: "Monday",
      p_period: 1,
      p_start: "08:00:00",
      p_end: "08:45:00",
      p_room_name: "Room 205",
    },
  );

  const teacherConfArray = (rpcTeacherConflicts as Array<{ type: string }>) || [];
  assert(
    teacherConfArray.some((c) => c.type === "teacher"),
    "T11: RPC pre-validation correctly reported teacher conflict",
    teacherConfArray,
  );

  // T12: RPC validate_timetable_conflicts detects class section conflict
  const { data: rpcClassConflicts } = await schoolAAdminClient.rpc("validate_timetable_conflicts", {
    p_school_id: schoolAId,
    p_session_id: activeSessionId,
    p_term_id: activeTerm1Id,
    p_section_id: section1Id!, // Busy section
    p_teacher_id: teacher2!.id,
    p_subject_id: subject2Id!,
    p_day: "Monday",
    p_period: 1,
    p_start: "08:00:00",
    p_end: "08:45:00",
    p_room_name: "Room 205",
  });

  const classConfArray = (rpcClassConflicts as Array<{ type: string }>) || [];
  assert(
    classConfArray.some((c) => c.type === "class" || c.type === "section"),
    "T12: RPC pre-validation correctly reported class section conflict",
    classConfArray,
  );

  // T13: RPC validate_timetable_conflicts detects room conflict
  const { data: rpcRoomConflicts } = await schoolAAdminClient.rpc("validate_timetable_conflicts", {
    p_school_id: schoolAId,
    p_session_id: activeSessionId,
    p_term_id: activeTerm1Id,
    p_section_id: section2Id!,
    p_teacher_id: teacher2!.id,
    p_subject_id: subject2Id!,
    p_day: "Monday",
    p_period: 1,
    p_start: "08:00:00",
    p_end: "08:45:00",
    p_room_name: "Room 101", // Busy room
  });

  const roomConfArray = (rpcRoomConflicts as Array<{ type: string }>) || [];
  assert(
    roomConfArray.some((c) => c.type === "room"),
    "T13: RPC pre-validation correctly reported room conflict",
    roomConfArray,
  );

  // T14: RPC validate_timetable_conflicts returns empty array for free slot
  const { data: rpcFreeConflicts } = await schoolAAdminClient.rpc("validate_timetable_conflicts", {
    p_school_id: schoolAId,
    p_session_id: activeSessionId,
    p_term_id: activeTerm1Id,
    p_section_id: section1Id!,
    p_teacher_id: teacher1!.id,
    p_subject_id: subject1Id!,
    p_day: "Monday",
    p_period: 2, // Free period
    p_start: "08:45:00",
    p_end: "09:30:00",
    p_room_name: "Room 101",
  });

  assert(
    Array.isArray(rpcFreeConflicts) && rpcFreeConflicts.length === 0,
    "T14: RPC pre-validation returns 0 conflicts for free period",
  );

  console.log("\n--- [GROUP 4: REPOSITORY & SERVICE ARCHITECTURE TESTS] ---");

  // Instantiate SupabaseTimetableRepository with authenticated School A Admin client
  const repoA = new SupabaseTimetableRepository(schoolAAdminClient, schoolAId);

  // T15: Repository createSlot
  const createdSlot = await repoA.createSlot({
    schoolId: schoolAId,
    academicSessionId: activeSessionId,
    termId: activeTerm1Id,
    academicTermId: activeTerm1Id,
    classSectionId: section1Id!,
    subjectId: subject2Id!,
    teacherId: teacher2!.id,
    dayOfWeek: "Monday",
    periodNumber: 2,
    startTime: "08:45",
    endTime: "09:30",
    room: "Room 102",
    notes: "English Language Period 2",
  });

  assert(
    Boolean(createdSlot.id && createdSlot.period === 2),
    "T15: SupabaseTimetableRepository.createSlot created Period 2",
  );

  // T16: Repository getSlots with relational joins
  const allSlots = await repoA.getSlots({ sessionId: activeSessionId, termId: activeTerm1Id });
  assert(
    allSlots.length >= 2 &&
      Boolean(allSlots[0]?.subjectName) &&
      Boolean(allSlots[0]?.teacherName) &&
      Boolean(allSlots[0]?.sectionName),
    "T16: SupabaseTimetableRepository.getSlots returned populated joins (subject, teacher, section)",
    { count: allSlots.length, sample: allSlots[0] },
  );

  // T17: Repository updateSlot
  const updatedSlot = await repoA.updateSlot(createdSlot.id, {
    room: "Language Lab A",
    notes: "Updated lab location",
  });
  assert(
    updatedSlot.room === "Language Lab A" && updatedSlot.notes === "Updated lab location",
    "T17: SupabaseTimetableRepository.updateSlot successfully updated room and notes",
  );

  // T18: Repository updateSlot collision check
  let updateCollisionCaught = false;
  try {
    // Attempt to move Period 2 to Period 1 (where entry1 is already scheduled)
    await repoA.updateSlot(createdSlot.id, {
      periodNumber: 1,
      startTime: "08:00",
      endTime: "08:45",
    });
  } catch (err) {
    updateCollisionCaught = true;
  }
  assert(
    updateCollisionCaught,
    "T18: SupabaseTimetableRepository.updateSlot blocked moving slot onto collision",
  );

  // T19: Non-ACTIVE status allows overlapping slots
  const draftSlot = await repoA.createSlot({
    schoolId: schoolAId,
    academicSessionId: activeSessionId,
    termId: activeTerm1Id,
    classSectionId: section1Id!,
    subjectId: subject1Id!,
    teacherId: teacher1!.id,
    dayOfWeek: "Monday",
    periodNumber: 3,
    startTime: "09:45",
    endTime: "10:30",
    room: "Room 101",
    status: "CANCELLED", // Non-active status
  });
  assert(draftSlot.status === "CANCELLED", "T19: Created CANCELLED timetable slot");

  // An active slot can now be scheduled during Period 3 without blocking
  const activePeriod3Slot = await repoA.createSlot({
    schoolId: schoolAId,
    academicSessionId: activeSessionId,
    termId: activeTerm1Id,
    classSectionId: section1Id!,
    subjectId: subject2Id!,
    teacherId: teacher2!.id,
    dayOfWeek: "Monday",
    periodNumber: 3,
    startTime: "09:45",
    endTime: "10:30",
    room: "Room 101",
    status: "ACTIVE",
  });
  assert(
    activePeriod3Slot.status === "ACTIVE",
    "T20: ACTIVE slot scheduled without collision from CANCELLED slot",
  );

  // T21: Batch creation RPC
  const batchRes = await repoA.batchCreateSlots({
    schoolId: schoolAId,
    entries: [
      {
        schoolId: schoolAId,
        academicSessionId: activeSessionId,
        termId: activeTerm1Id,
        classSectionId: section1Id!,
        subjectId: subject1Id!,
        teacherId: teacher1!.id,
        dayOfWeek: "Tuesday",
        periodNumber: 1,
        startTime: "08:00",
        endTime: "08:45",
        room: "Room 101",
      },
      {
        schoolId: schoolAId,
        academicSessionId: activeSessionId,
        termId: activeTerm1Id,
        classSectionId: section1Id!,
        subjectId: subject2Id!,
        teacherId: teacher2!.id,
        dayOfWeek: "Tuesday",
        periodNumber: 2,
        startTime: "08:45",
        endTime: "09:30",
        room: "Room 102",
      },
    ],
  });
  assert(
    batchRes.success && batchRes.count === 2,
    "T21: RPC batch_create_timetable_entries created 2 slots atomically",
  );

  // T22: Batch creation atomic rollback on collision
  let batchRollbackTriggered = false;
  try {
    await repoA.batchCreateSlots({
      schoolId: schoolAId,
      entries: [
        {
          schoolId: schoolAId,
          academicSessionId: activeSessionId,
          termId: activeTerm1Id,
          classSectionId: section1Id!,
          subjectId: subject1Id!,
          teacherId: teacher1!.id,
          dayOfWeek: "Wednesday",
          periodNumber: 1,
          startTime: "08:00",
          endTime: "08:45",
          room: "Room 101",
        },
        {
          // Colliding entry with the one right above (same section, same time)
          schoolId: schoolAId,
          academicSessionId: activeSessionId,
          termId: activeTerm1Id,
          classSectionId: section1Id!,
          subjectId: subject2Id!,
          teacherId: teacher2!.id,
          dayOfWeek: "Wednesday",
          periodNumber: 1,
          startTime: "08:00",
          endTime: "08:45",
          room: "Room 102",
        },
      ],
    });
  } catch (err) {
    batchRollbackTriggered = true;
  }
  assert(
    batchRollbackTriggered,
    "T22: RPC batch_create_timetable_entries rolled back entire transaction on collision",
  );

  // Verify Wednesday Period 1 has 0 slots due to transaction rollback
  const wedSlots = await repoA.getSlots({ dayOfWeek: "Wednesday" });
  assert(
    wedSlots.length === 0,
    "T23: Confirmed zero slots persisted after batch transaction rollback",
  );

  // T24: Copy timetable schedule RPC from Term 1 to Term 2
  const copyRes = await repoA.copySchedule({
    schoolId: schoolAId,
    sourceSessionId: activeSessionId,
    sourceTermId: activeTerm1Id,
    targetSessionId: activeSessionId,
    targetTermId: activeTerm2Id,
  });

  assert(
    copyRes.success && copyRes.copiedCount >= 2,
    "T24: RPC copy_timetable_schedule duplicated schedule to Term 2",
    copyRes,
  );

  const term2Slots = await repoA.getSlots({ sessionId: activeSessionId, termId: activeTerm2Id });
  assert(term2Slots.length >= 2, "T25: Target Term 2 has duplicated active slots");

  // T26: GetStats metrics computation
  const stats = await repoA.getStats({ sessionId: activeSessionId, termId: activeTerm1Id });
  assert(
    stats.totalSlots >= 3 &&
      stats.activeSlots >= 2 &&
      stats.uniqueTeachers >= 1 &&
      stats.uniqueRooms >= 1,
    "T26: Timetable metrics calculated accurately",
    stats,
  );

  console.log("\n--- [GROUP 5: ROW-LEVEL SECURITY & TENANT ISOLATION TESTS] ---");

  // T27: School A Admin full select
  const { data: adminViewSlots, error: adminViewErr } = await schoolAAdminClient
    .from("timetable_entries")
    .select("id, class_section_id, teacher_id")
    .eq("school_id", schoolAId);
  assert(
    Boolean(adminViewSlots && adminViewSlots.length > 0 && !adminViewErr),
    "T27: RLS: Administrator has full visibility of school timetable",
  );

  // T28: Teacher A scoped select
  const { data: teacherViewSlots } = await teacherAClient
    .from("timetable_entries")
    .select("id, class_section_id, teacher_id")
    .eq("school_id", schoolAId);

  // Teacher should only see slots where they are the teacher OR form master
  const teacherOwnSlotsOnly = (teacherViewSlots || []).every(
    (s) => s.teacher_id === teacher1?.id || s.class_section_id === section1Id,
  );
  assert(
    Boolean(teacherViewSlots && teacherOwnSlotsOnly),
    "T28: RLS: Teacher view is properly scoped to assigned slots / form master sections",
  );

  // T29: Student scoped select
  const { data: studentViewSlots } = await studentClient
    .from("timetable_entries")
    .select("id, class_section_id")
    .eq("school_id", schoolAId);

  assert(
    Array.isArray(studentViewSlots),
    "T29: RLS: Student query executes without permission error",
  );

  // T30: Parent scoped select
  const { data: parentViewSlots } = await parentClient
    .from("timetable_entries")
    .select("id, class_section_id")
    .eq("school_id", schoolAId);

  assert(
    Array.isArray(parentViewSlots),
    "T30: RLS: Parent query executes without permission error",
  );

  // T31: Cross-Tenant Isolation: School B cannot view School A entries
  const { data: schoolBViewOfA } = await schoolBAdminClient
    .from("timetable_entries")
    .select("id")
    .eq("school_id", schoolAId);

  assert(
    !schoolBViewOfA || schoolBViewOfA.length === 0,
    "T31: RLS: Multi-tenant isolation verified (School B Admin sees 0 School A entries)",
  );

  // T32: Cross-Tenant Isolation: School B cannot mutate School A entries
  const { error: schoolBMutateErr } = await schoolBAdminClient
    .from("timetable_entries")
    .delete()
    .eq("id", entry1!.id);

  // RLS delete policy requires is_school_admin(school_id) which evaluates false for School B on School A
  const { data: checkAfterIllegalDelete } = await schoolAAdminClient
    .from("timetable_entries")
    .select("id")
    .eq("id", entry1!.id);

  assert(
    Boolean(checkAfterIllegalDelete && checkAfterIllegalDelete.length === 1),
    "T32: RLS: School B cannot delete School A timetable slot",
  );

  // T33: Mutation protection: Student cannot insert timetable slots
  const { error: studentInsertErr } = await studentClient.from("timetable_entries").insert({
    school_id: schoolAId,
    academic_session_id: activeSessionId,
    term_id: activeTerm1Id,
    class_section_id: section1Id!,
    subject_id: subject1Id!,
    teacher_id: teacher1!.id,
    day_of_week: "Thursday",
    period_number: 1,
    start_time: "08:00:00",
    end_time: "08:45:00",
    status: "ACTIVE",
  });

  assert(Boolean(studentInsertErr), "T33: RLS: Student blocked from inserting timetable entries");

  // T34: Deletion & Slot freeing
  await repoA.deleteSlot(entry1!.id);
  const deletedSlotCheck = await repoA.getSlot(entry1!.id);
  assert(!deletedSlotCheck, "T34: Timetable slot successfully deleted");

  // Re-scheduling on freed slot
  const freedSlotRes = await repoA.createSlot({
    schoolId: schoolAId,
    academicSessionId: activeSessionId,
    termId: activeTerm1Id,
    classSectionId: section1Id!,
    subjectId: subject2Id!,
    teacherId: teacher2!.id,
    dayOfWeek: "Monday",
    periodNumber: 1,
    startTime: "08:00",
    endTime: "08:45",
    room: "Room 101",
  });
  assert(
    Boolean(freedSlotRes.id),
    "T35: Previously occupied period successfully rescheduled after deletion",
  );

  console.log("\n==================================================================");
  console.log(`TIMETABLE TEST SUITE COMPLETED: ${passed} PASSED, ${failed} FAILED`);
  console.log("==================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runTimetableTests().catch((err) => {
  console.error("FATAL ERROR IN TIMETABLE TEST SUITE:", err);
  process.exit(1);
});
