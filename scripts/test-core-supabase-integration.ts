import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database.types";
import { formatSupabaseError } from "../src/lib/errorUtils.ts";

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

async function runCoreIntegrationTests() {
  console.log("==================================================================");
  console.log("STARTING CORE MODULES SUPABASE INTEGRATION TESTS");
  console.log("Target Instance:", SUPABASE_URL);
  console.log("==================================================================");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, desc: string, details?: unknown) {
    if (condition) {
      console.log(`  ✔ [PASS] ${desc}`);
      passed++;
    } else {
      console.error(`  ✖ [FAIL] ${desc}`);
      if (details) console.error("    Details:", details);
      failed++;
    }
  }

  // 1. Authenticate as School A Admin
  console.log("\n[SECTION 1] Authenticating School A Admin...");
  const adminA = makeClient();
  const { data: authA, error: errAuthA } = await adminA.auth.signInWithPassword({
    email: "admin@school.demo",
    password: PASSWORD,
  });
  assert(!errAuthA && !!authA.session, "School A admin authenticated successfully");

  // Get active school for Admin A
  const { data: memA } = await adminA
    .from("school_memberships")
    .select("school_id, role, schools(id, name, code)")
    .eq("user_id", authA.user!.id)
    .single();

  const schoolAId = memA!.school_id;
  assert(!!schoolAId, `Resolved School A ID: ${schoolAId}`);

  // SECTION 2: School / Settings
  console.log("\n[SECTION 2] School / Settings Integration...");
  const { data: schoolA, error: errSchoolA } = await adminA
    .from("schools")
    .select("*")
    .eq("id", schoolAId)
    .single();

  assert(!errSchoolA && schoolA?.code === "GISS", "School A data matches GISS", schoolA);

  const { data: settingsA, error: errSettingsA } = await adminA
    .from("school_settings")
    .select("*")
    .eq("school_id", schoolAId)
    .single();

  assert(!errSettingsA && !!settingsA, "School settings retrieved for School A");

  // SECTION 3: Classes and Sections
  console.log("\n[SECTION 3] Classes & Class Sections Integration...");
  const testClassName = `Test Form ${Date.now().toString().slice(-4)}`;
  const { data: newClass, error: errClass } = await adminA
    .from("classes")
    .insert({
      school_id: schoolAId,
      name: testClassName,
      level_order: 10,
    })
    .select("id, name")
    .single();

  assert(!errClass && !!newClass?.id, `Created class: ${testClassName}`);

  const testSectionName = `${testClassName} - A`;
  const { data: newSection, error: errSection } = await adminA
    .from("class_sections")
    .insert({
      school_id: schoolAId,
      class_id: newClass!.id,
      name: testSectionName,
      arm: "A",
      capacity: 35,
    })
    .select("id, name, capacity")
    .single();

  assert(!errSection && newSection?.capacity === 35, `Created section: ${testSectionName}`);

  // Update Section
  const { error: errUpdateSec } = await adminA
    .from("class_sections")
    .update({ capacity: 40 })
    .eq("id", newSection!.id);

  assert(!errUpdateSec, "Updated section capacity to 40");

  // SECTION 4: Guardians
  console.log("\n[SECTION 4] Guardians CRUD & Relationships...");
  const testGuardianPhone = `+234 809 ${Math.floor(1000000 + Math.random() * 9000000)}`;
  const { data: newGuardian, error: errGuardian } = await adminA
    .from("guardians")
    .insert({
      school_id: schoolAId,
      full_name: "Dr. Danladi Yakubu",
      phone: testGuardianPhone,
      email: "danladi.yakubu@test.demo",
      relationship: "Father",
      occupation: "Civil Servant",
    })
    .select("id, full_name")
    .single();

  assert(!errGuardian && !!newGuardian?.id, "Created guardian in Supabase");

  // Update guardian
  const { error: errUpGuard } = await adminA
    .from("guardians")
    .update({ occupation: "Senior Civil Servant" })
    .eq("id", newGuardian!.id);

  assert(!errUpGuard, "Updated guardian occupation");

  // SECTION 5: Students & Historical Enrollment
  console.log("\n[SECTION 5] Students & Historical Enrollment Integration...");
  const testAdmissionNo = `GISS/TEST/${Date.now().toString().slice(-5)}`;
  const { data: newStudent, error: errStudent } = await adminA
    .from("students")
    .insert({
      school_id: schoolAId,
      admission_number: testAdmissionNo,
      first_name: "Zainab",
      last_name: "Danladi",
      gender: "Female",
      date_of_birth: "2013-03-15",
      admission_date: "2026-09-01",
      status: "ACTIVE",
    })
    .select("id, first_name, last_name, admission_number")
    .single();

  assert(!errStudent && !!newStudent?.id, `Created student with admission no: ${testAdmissionNo}`);

  // Get active academic session
  const { data: activeSession } = await adminA
    .from("academic_sessions")
    .select("id")
    .eq("school_id", schoolAId)
    .eq("is_current", true)
    .single();

  assert(!!activeSession?.id, `Found active session: ${activeSession?.id}`);

  // Create initial enrollment in the created section
  const { data: enrollment1, error: errEnr1 } = await adminA
    .from("student_enrollments")
    .insert({
      school_id: schoolAId,
      student_id: newStudent!.id,
      class_section_id: newSection!.id,
      academic_session_id: activeSession!.id,
      status: "ACTIVE",
      start_date: "2026-09-01",
    })
    .select("id, status")
    .single();

  assert(!errEnr1 && enrollment1?.status === "ACTIVE", "Created active student enrollment");

  // Link Guardian as primary
  const { error: errLinkGuard } = await adminA.from("student_guardians").insert({
    student_id: newStudent!.id,
    guardian_id: newGuardian!.id,
    is_primary: true,
    receives_notifications: true,
  });

  assert(!errLinkGuard, "Linked primary guardian to student in student_guardians", errLinkGuard);

  // Student class transfer (retains history)
  console.log("\n  -> Testing Historical Enrollment Preservation...");
  // 1. Mark previous enrollment TRANSFERRED
  await adminA
    .from("student_enrollments")
    .update({ status: "TRANSFERRED", end_date: new Date().toISOString().split("T")[0] })
    .eq("id", enrollment1!.id);

  // 2. Fetch existing seeded JSS 1A section
  const { data: jss1a } = await adminA
    .from("class_sections")
    .select("id, name")
    .eq("school_id", schoolAId)
    .ilike("name", "%JSS 1A%")
    .limit(1)
    .single();

  const { data: enrollment2, error: errEnr2 } = await adminA
    .from("student_enrollments")
    .insert({
      school_id: schoolAId,
      student_id: newStudent!.id,
      class_section_id: jss1a!.id,
      academic_session_id: activeSession!.id,
      status: "ACTIVE",
      start_date: new Date().toISOString().split("T")[0],
    })
    .select("id, status")
    .single();

  assert(!errEnr2 && !!enrollment2?.id, "Created new active enrollment after transfer");

  // Verify historical enrollments count
  const { data: allStudentEnrollments } = await adminA
    .from("student_enrollments")
    .select("id, status, class_section_id")
    .eq("student_id", newStudent!.id)
    .order("created_at");

  assert(
    allStudentEnrollments?.length === 2 &&
      allStudentEnrollments[0].status === "TRANSFERRED" &&
      allStudentEnrollments[1].status === "ACTIVE",
    "Enrollment history retained (1 TRANSFERRED, 1 ACTIVE)",
  );

  // Archive Student (withdrawn)
  const { error: errArchive } = await adminA
    .from("students")
    .update({ status: "WITHDRAWN" })
    .eq("id", newStudent!.id);

  assert(!errArchive, "Archived/withdrawn student (soft update)");

  const { data: archivedStudent } = await adminA
    .from("students")
    .select("id, status")
    .eq("id", newStudent!.id)
    .single();

  assert(archivedStudent?.status === "WITHDRAWN", "Historical student record retained in database");

  // SECTION 6: Subjects & Class Subjects
  console.log("\n[SECTION 6] Subjects & Class Subjects Integration...");
  const testSubCode = `SUB${Date.now().toString().slice(-4)}`;
  const { data: newSubject, error: errSub } = await adminA
    .from("subjects")
    .insert({
      school_id: schoolAId,
      code: testSubCode,
      name: "Computer Science & Robotics",
      status: "ACTIVE",
    })
    .select("id, code, name")
    .single();

  assert(!errSub && !!newSubject?.id, `Created subject: ${newSubject?.name} (${testSubCode})`);

  // Configure class_subjects
  const { data: newCs, error: errCs } = await adminA
    .from("class_subjects")
    .insert({
      school_id: schoolAId,
      class_section_id: jss1a!.id,
      subject_id: newSubject!.id,
      is_compulsory: true,
      counts_for_overall: true,
      counts_for_position: true,
    })
    .select("id, is_compulsory")
    .single();

  assert(!errCs && !!newCs?.id, "Configured subject for class section in class_subjects");

  // SECTION 7: Teachers
  console.log("\n[SECTION 7] Teachers CRUD Integration...");
  const testStaffNo = `GISS/TCH/${Date.now().toString().slice(-4)}`;
  const { data: newTeacher, error: errTeacher } = await adminA
    .from("teachers")
    .insert({
      school_id: schoolAId,
      staff_number: testStaffNo,
      qualification: "B.Tech Computer Science",
      phone: "+234 803 555 1234",
      status: "ACTIVE",
    })
    .select("id, staff_number, qualification")
    .single();

  assert(!errTeacher && !!newTeacher?.id, `Created teacher with staff number: ${testStaffNo}`);

  // SECTION 8: Teacher Assignments
  console.log("\n[SECTION 8] Teacher Assignments Integration...");
  // Get active term
  const { data: activeTerm } = await adminA
    .from("terms")
    .select("id")
    .eq("academic_session_id", activeSession!.id)
    .limit(1)
    .single();

  const { data: newAssign, error: errAssign } = await adminA
    .from("teacher_assignments")
    .insert({
      school_id: schoolAId,
      teacher_id: newTeacher!.id,
      class_subject_id: newCs!.id,
      academic_session_id: activeSession!.id,
      term_id: activeTerm!.id,
      is_primary_teacher: true,
    })
    .select("id")
    .single();

  assert(!errAssign && !!newAssign?.id, "Assigned teacher to subject and class section");

  // SECTION 9: Multi-School Tenant Isolation
  console.log("\n[SECTION 9] Tenant Isolation Verification (School A vs School B)...");
  const adminB = makeClient();
  const { data: authB, error: errAuthB } = await adminB.auth.signInWithPassword({
    email: "schoolb.user@school.demo",
    password: PASSWORD,
  });
  assert(!errAuthB && !!authB.session, "School B admin authenticated successfully");

  // School B queries School A student
  const { data: leakedStudent } = await adminB
    .from("students")
    .select("id, admission_number")
    .eq("id", newStudent!.id)
    .maybeSingle();

  assert(!leakedStudent, "School B admin CANNOT read School A student");

  // School B queries School A teacher
  const { data: leakedTeacher } = await adminB
    .from("teachers")
    .select("id, staff_number")
    .eq("id", newTeacher!.id)
    .maybeSingle();

  assert(!leakedTeacher, "School B admin CANNOT read School A teacher");

  // School B queries School A subject
  const { data: leakedSubject } = await adminB
    .from("subjects")
    .select("id, code")
    .eq("id", newSubject!.id)
    .maybeSingle();

  assert(!leakedSubject, "School B admin CANNOT read School A subject");

  // School B queries School A class section
  const { data: leakedSection } = await adminB
    .from("class_sections")
    .select("id, name")
    .eq("id", newSection!.id)
    .maybeSingle();

  assert(!leakedSection, "School B admin CANNOT read School A class section");

  // School B attempts to delete School A class section
  const { error: errIllegalDelete } = await adminB
    .from("class_sections")
    .delete()
    .eq("id", newSection!.id);

  const { data: intactSection } = await adminA
    .from("class_sections")
    .select("id")
    .eq("id", newSection!.id)
    .single();

  assert(!!intactSection, "School A record remains untouched after School B delete attempt");

  // SECTION 10: Error Handling & Error Formatter Verification
  console.log("\n[SECTION 10] Error Handling & Formatter Verification...");
  // Duplicate admission number
  const { error: errDupAdm } = await adminA.from("students").insert({
    school_id: schoolAId,
    admission_number: testAdmissionNo, // duplicate
    first_name: "Duplicate",
    last_name: "Student",
    gender: "Male",
    date_of_birth: "2014-01-01",
    admission_date: "2026-09-01",
    status: "ACTIVE",
  });

  const formattedMsg = formatSupabaseError(errDupAdm);
  assert(
    !!errDupAdm && formattedMsg.includes("admission number already exists"),
    `Duplicate admission number cleanly formatted: "${formattedMsg}"`,
  );

  // Clean up created test records
  console.log("\n[CLEANUP] Cleaning up test records...");
  await adminA.from("teacher_assignments").delete().eq("id", newAssign!.id);
  await adminA.from("class_subjects").delete().eq("id", newCs!.id);
  await adminA.from("subjects").delete().eq("id", newSubject!.id);
  await adminA.from("teachers").delete().eq("id", newTeacher!.id);
  await adminA.from("student_guardians").delete().eq("student_id", newStudent!.id);
  await adminA.from("student_enrollments").delete().eq("student_id", newStudent!.id);
  await adminA.from("students").delete().eq("id", newStudent!.id);
  await adminA.from("guardians").delete().eq("id", newGuardian!.id);
  await adminA.from("class_sections").delete().eq("id", newSection!.id);
  await adminA.from("classes").delete().eq("id", newClass!.id);

  console.log("\n==================================================================");
  console.log(`INTEGRATION TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("==================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runCoreIntegrationTests().catch((err) => {
  console.error("FATAL ERROR in core integration tests:", err);
  process.exit(1);
});
