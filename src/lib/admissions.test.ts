import assert from "node:assert/strict";
import test from "node:test";

import {
  MockAdmissionRepository,
  normalizeAdmissionApplicationRow,
} from "../repositories/AdmissionRepository.ts";

test("admission rows normalize to the UI status and target class contract", () => {
  const mapped = normalizeAdmissionApplicationRow({
    id: "app-1",
    school_id: "school-1",
    application_number: "APP-2026-001",
    applicant_name: "Jane Doe",
    date_of_birth: "2015-03-04",
    gender: "Female",
    guardian_name: "John Doe",
    guardian_phone: "+2348010000000",
    guardian_email: "john@example.com",
    address: "Gombe",
    desired_class_section_id: "section-42",
    application_date: "2026-08-12",
    status: "APPROVED",
    review_note: "Strong candidate",
    reviewed_at: "2026-08-20T00:00:00.000Z",
    created_at: "2026-08-12T00:00:00.000Z",
    updated_at: "2026-08-20T00:00:00.000Z",
    class_sections: { class_id: "class-9" },
  });

  assert.equal(mapped.applicationNo, "APP-2026-001");
  assert.equal(mapped.status, "approved");
  assert.equal(mapped.targetClassId, "class-9");
  assert.equal(mapped.guardianName, "John Doe");
  assert.equal(mapped.applicantFirstName, "Jane");
  assert.equal(mapped.applicantLastName, "Doe");
});

test("admission rows correctly map explicit first_name, last_name, session, term, and rejection reason", () => {
  const mapped = normalizeAdmissionApplicationRow({
    id: "app-2",
    school_id: "school-1",
    application_number: "APP-2026-002",
    first_name: "Ahmad",
    last_name: "Bello",
    middle_name: "Garba",
    applicant_name: "Ahmad Bello",
    date_of_birth: "2014-06-15",
    gender: "Male",
    desired_class_id: "class-jss1",
    academic_session_id: "session-2026",
    academic_term_id: "term-1",
    guardian_name: "Bello Garba",
    guardian_phone: "+2348022223333",
    guardian_relationship: "Father",
    status: "REJECTED",
    rejection_reason: "Entrance cutoff not met",
    entrance_score: 42,
  });

  assert.equal(mapped.applicantFirstName, "Ahmad");
  assert.equal(mapped.applicantLastName, "Bello");
  assert.equal(mapped.applicantOtherName, "Garba");
  assert.equal(mapped.targetClassId, "class-jss1");
  assert.equal(mapped.academicSessionId, "session-2026");
  assert.equal(mapped.academicTermId, "term-1");
  assert.equal(mapped.status, "rejected");
  assert.equal(mapped.rejectionReason, "Entrance cutoff not met");
  assert.equal(mapped.entranceScore, 42);
});

test("MockAdmissionRepository handles full draft -> submit -> review -> approve -> enroll lifecycle", async () => {
  const repo = new MockAdmissionRepository();

  // 1. Create Draft
  const draft = await repo.createApplication({
    applicantFirstName: "Musa",
    applicantLastName: "Ibrahim",
    gender: "Male",
    dateOfBirth: "2014-01-01",
    targetClassId: "class-jss1",
    guardianName: "Ibrahim Musa",
    guardianPhone: "+2348099998888",
    guardianEmail: "ibrahim@example.com",
    guardianRelationship: "Father",
    status: "draft",
  });
  assert.equal(draft.status, "draft");

  // 2. Submit Draft
  await repo.submitApplication(draft.id);
  const submitted = await repo.getApplication(draft.id);
  assert.equal(submitted?.status, "pending");

  // 3. Keep Under Review
  await repo.decideApplication(draft.id, "under_review", "Exam score is 68%");
  const underReview = await repo.getApplication(draft.id);
  assert.equal(underReview?.status, "under_review");

  // 4. Approve
  await repo.decideApplication(draft.id, "approved", "Interview passed");
  const approved = await repo.getApplication(draft.id);
  assert.equal(approved?.status, "approved");

  // 5. Enroll
  const studentId = await repo.enrollApplicant(draft.id, "sec-jss1-a");
  assert.ok(studentId);

  const enrolled = await repo.getApplication(draft.id);
  assert.equal(enrolled?.status, "enrolled");
  assert.equal(enrolled?.enrolledStudentId, studentId);

  // 6. Prevent duplicate enrollment
  await assert.rejects(
    async () => {
      await repo.enrollApplicant(draft.id, "sec-jss1-a");
    },
    { message: /already enrolled/ },
  );

  // 7. Stats
  const stats = await repo.getStats();
  assert.ok(stats.total > 0);
  assert.ok(stats.enrolled > 0);
});
