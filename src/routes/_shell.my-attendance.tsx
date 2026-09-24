import { createFileRoute } from "@tanstack/react-router";
import { Calendar, CheckCircle2, UserCheck, UserX } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { attendanceService } from "@/services/attendanceService";
import { studentService } from "@/services/studentService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatCard } from "@/components/app/StatCard";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, fmtDate } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_shell/my-attendance")({
  head: () => ({ meta: [{ title: "My Attendance — GISS Student Portal" }] }),
  component: MyAttendancePage,
});

function MyAttendancePage() {
  const { user } = useAuth();

  const { data, loading } = useLiveData(() => {
    if (!user?.linkedId) return null;
    const student = studentService.getStudent(user.linkedId);
    const attendance = attendanceService.getStudentAttendance(user.linkedId);
    return { student, attendance };
  }, [user?.linkedId]);

  if (loading) return <TableSkeleton />;
  if (!data?.student) {
    return (
      <EmptyState
        title="Student account not linked"
        description="No student profile is linked to this account."
      />
    );
  }

  const { student, attendance } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Attendance"
        description={`${student.fullName} (${student.admissionNo}) · Class: ${student.sectionName}`}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Overall Attendance" value={`${attendance.percentage}%`} icon={Calendar} />
        <StatCard label="Days Present" value={attendance.present} icon={UserCheck} />
        <StatCard label="Days Absent" value={attendance.absent} icon={UserX} />
        <StatCard label="Late Days" value={attendance.late} icon={CheckCircle2} />
      </div>

      <Card className="gap-0 py-0">
        <CardHeader className="border-b px-4 py-3">
          <CardTitle className="text-base">Daily Attendance History</CardTitle>
        </CardHeader>
        {attendance.records.length === 0 ? (
          <EmptyState title="No attendance logs found." />
        ) : (
          <DataTable
            rows={attendance.records}
            rowKey={(r) => r.id}
            columns={[
              { header: "Date", cell: (r) => fmtDate(r.date) },
              { header: "Session Mode", cell: (r) => <span className="capitalize">{r.mode}</span> },
              { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
              { header: "Note / Remarks", cell: (r) => r.note || "—" },
            ]}
          />
        )}
      </Card>
    </div>
  );
}
