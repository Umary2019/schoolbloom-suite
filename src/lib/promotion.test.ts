import assert from "node:assert/strict";
import test from "node:test";

import {
  MockPromotionRepository,
  normalizePromotionAction,
  normalizePromotionRow,
  toDbAction,
} from "../repositories/PromotionRepository.ts";

test("promotion action normalization handles casing and synonyms", () => {
  assert.equal(normalizePromotionAction("PROMOTED"), "promoted");
  assert.equal(normalizePromotionAction("REPEATED"), "repeated");
  assert.equal(normalizePromotionAction("REPEATING"), "repeated");
  assert.equal(normalizePromotionAction("GRADUATED"), "graduated");
  assert.equal(normalizePromotionAction("WITHDRAWN"), "withdrawn");
  assert.equal(normalizePromotionAction("TRANSFERRED"), "transferred");
  assert.equal(normalizePromotionAction("NOT_PROMOTED"), "not_promoted");
  assert.equal(normalizePromotionAction("HELD"), "not_promoted");
});

test("toDbAction converts domain status to database contract string", () => {
  assert.equal(toDbAction("promoted"), "PROMOTED");
  assert.equal(toDbAction("repeated"), "REPEATED");
  assert.equal(toDbAction("graduated"), "GRADUATED");
  assert.equal(toDbAction("withdrawn"), "WITHDRAWN");
  assert.equal(toDbAction("transferred"), "TRANSFERRED");
  assert.equal(toDbAction("not_promoted"), "NOT_PROMOTED");
});

test("promotion row normalization maps fields and preserves average score", () => {
  const row = {
    id: "promo-1",
    school_id: "school-1",
    student_id: "student-1",
    from_enrollment_id: "enr-1",
    to_enrollment_id: "enr-2",
    from_section_id: "sec-1",
    to_section_id: "sec-2",
    from_session_id: "sess-2025",
    to_session_id: "sess-2026",
    action: "PROMOTED",
    average_score: 78.5,
    decision_date: "2026-09-20",
    approved_by: "user-admin",
    reason: "Promoted to JSS 2A based on excellent performance",
    created_at: "2026-09-20T10:00:00Z",
  };

  const normalized = normalizePromotionRow(row);
  assert.equal(normalized.id, "promo-1");
  assert.equal(normalized.status, "promoted");
  assert.equal(normalized.averageScore, 78.5);
  assert.equal(normalized.fromSectionId, "sec-1");
  assert.equal(normalized.toSectionId, "sec-2");
  assert.equal(normalized.fromSessionId, "sess-2025");
  assert.equal(normalized.toSessionId, "sess-2026");
  assert.equal(normalized.remarks, "Promoted to JSS 2A based on excellent performance");
});

test("MockPromotionRepository handles single, repeat, graduate, and batch promotions", async () => {
  const repo = new MockPromotionRepository();

  // 1. Single promote
  const promo = await repo.promoteStudent({
    studentId: "st-1",
    fromEnrollmentId: "enr-st1",
    fromSessionId: "sess-1",
    toSessionId: "sess-2",
    action: "promoted",
    toSectionId: "sec-jss2a",
    averageScore: 74,
    reason: "Passed all exams",
  });

  assert.equal(promo.status, "promoted");
  assert.equal(promo.toSectionId, "sec-jss2a");

  // 2. Repeat
  const repeatPromo = await repo.promoteStudent({
    studentId: "st-2",
    fromEnrollmentId: "enr-st2",
    fromSessionId: "sess-1",
    toSessionId: "sess-2",
    action: "repeated",
    toSectionId: "sec-jss1a",
    averageScore: 42,
    reason: "Retained to improve basic foundation",
  });

  assert.equal(repeatPromo.status, "repeated");

  // 3. Batch promote
  const batchRes = await repo.promoteBatch({
    fromSessionId: "sess-1",
    toSessionId: "sess-2",
    fromSectionId: "sec-jss1a",
    defaultTargetSectionId: "sec-jss2a",
    promotions: [
      {
        studentId: "st-3",
        fromEnrollmentId: "enr-st3",
        action: "promoted",
        toSectionId: "sec-jss2a",
        averageScore: 88,
      },
      {
        studentId: "st-4",
        fromEnrollmentId: "enr-st4",
        action: "graduated",
        averageScore: 82,
      },
    ],
  });

  assert.equal(batchRes.total, 2);
  assert.equal(batchRes.successful, 2);
  assert.equal(batchRes.failed, 0);

  // 4. Stats
  const stats = await repo.getStats();
  assert.ok(stats.total >= 4);
  assert.ok(stats.promoted >= 2);
  assert.ok(stats.repeated >= 1);
  assert.ok(stats.graduated >= 1);
});
