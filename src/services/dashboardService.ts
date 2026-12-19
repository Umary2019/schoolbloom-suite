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
    const currentTermInvoices = db.invoices.filter((invoice) => invoice.termId === termId);
    const currentTermInvoiceIds = new Set(currentTermInvoices.map((invoice) => invoice.id));
    const feeCollected = db.payments
      .filter((payment) => currentTermInvoiceIds.has(payment.invoiceId))
      .reduce((total, payment) => total + payment.amount, 0);
    const performanceCounts = results.reduce(
      (counts, result) => {
        if (result.average >= 70) counts.excellent += 1;
        else if (result.average >= 60) counts.good += 1;
        else if (result.average >= 50) counts.average += 1;
        else counts.needsImprovement += 1;
        return counts;
      },
      { excellent: 0, good: 0, average: 0, needsImprovement: 0 },
    );
    const performanceTotal = results.length;
    const overallPerformance = performanceTotal
      ? Math.round(
          (results.reduce((total, result) => total + result.average, 0) / performanceTotal) * 10,
        ) / 10
      : 0;
    const performance = performanceTotal
      ? {
          excellent: Math.round((performanceCounts.excellent / performanceTotal) * 1000) / 10,
          good: Math.round((performanceCounts.good / performanceTotal) * 1000) / 10,
          average: Math.round((performanceCounts.average / performanceTotal) * 1000) / 10,
          needsImprovement:
            Math.round((performanceCounts.needsImprovement / performanceTotal) * 1000) / 10,
        }
      : { excellent: 0, good: 0, average: 0, needsImprovement: 0 };
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const upcomingEvents = db.events
      .filter((event) => new Date(`${event.startDate}T00:00:00`) >= today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .slice(0, 5);

    return {
      totalStudents: students.length,
      totalTeachers: db.teachers.filter((t) => t.status === "active").length,
      totalStaff: db.staff.length,
      totalClasses: db.sections.length,
      feeCollected,
      performance,
      overallPerformance,
      upcomingEvents,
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
