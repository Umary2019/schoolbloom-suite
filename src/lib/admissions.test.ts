import assert from "node:assert/strict";
import test from "node:test";

import { normalizeAdmissionApplicationRow } from "../repositories/AdmissionRepository.ts";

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
});
