import { getDb } from "@/lib/db";
import { attendanceService } from "./attendanceService";
import { scoreService } from "./scoreService";
import type { ResultStatus } from "@/types";

export const dashboardService = {
  getOverview() {
    const db = getDb();
    const termId = db.settings.currentTermId;
    const students = db.students.filter((s) => s.status === "active");
    const attendance = attendanceService.getDailySummary();
    const submissions = scoreService.getSubmissions({ termId });
    const submitted = submissions.filter((s) =>
      ["submitted", "verified", "locked", "published"].includes(s.status),
    ).length;
    const results = db.results.filter((r) => r.termId === termId);
    const byStatus = (status: ResultStatus) => results.filter((r) => r.status === status).length;

    return {
      totalStudents: students.length,
      totalTeachers: db.teachers.filter((t) => t.status === "active").length,
      totalClasses: db.sections.length,
      attendance,
      submissions: {
        total: submissions.length,
        submitted,
        pending: submissions.length - submitted,
        percentage: submissions.length ? Math.round((submitted / submissions.length) * 100) : 0,
      },
      results: {
        draft: byStatus("draft"),
        calculated: byStatus("calculated"),
        under_review: byStatus("under_review"),
        approved: byStatus("approved"),
        published: byStatus("published"),
        locked: byStatus("locked"),
        awaitingApproval: byStatus("calculated") + byStatus("under_review"),
      },
      recentActivity: db.auditLogs.slice(0, 6),
      trend: attendanceService.getTrend(8),
    };
  },
};
