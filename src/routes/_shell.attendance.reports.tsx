import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Download, Printer } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { attendanceService } from "@/services/attendanceService";
import { classService } from "@/services/schoolService";
import { studentService } from "@/services/studentService";
import { sectionsFor, sectionOptions } from "@/lib/scope";
import { PageHeader } from "@/components/app/PageHeader";
import {
  DataTable,
  downloadCsv,
  fmtDate,
  SelectField,
  toCsv,
  todayIso,
} from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_shell/attendance/reports")({
  head: () => ({ meta: [{ title: "Attendance Reports — GISS Portal" }] }),
  component: AttendanceReportsPage,
});

function AttendanceReportsPage() {
  const { user } = useAuth();
  const [selectedSection, setSelectedSection] = useState("");
  const [reportDate, setReportDate] = useState(todayIso());

  const { data, loading } = useLiveData(() => {
    const sections = sectionsFor(user);
    const secId = selectedSection || sections[0]?.id;
    const dailySummary = attendanceService.getDailySummary(reportDate);

    // Class attendance breakdown
    const classBreakdowns = sections.map((s) => {
      const att = attendanceService.getSectionAttendance(s.id);
      return {
        id: s.id,
        name: s.name,
        percentage: att.percentage,
        recordedDays: att.days.length,
      };
    });

    // Student summary for current section
    const studentBreakdowns = secId
      ? studentService.getBySection(secId).map((st) => {
          const stAtt = attendanceService.getStudentAttendance(st.id);
          return {
            id: st.id,
            name: st.fullName,
            admissionNo: st.admissionNo,
            percentage: stAtt.percentage,
            present: stAtt.present,
            absent: stAtt.absent,
            late: stAtt.late,
            excused: stAtt.excused,
            total: stAtt.total,
          };
        })
      : [];

    return {
      sections,
      dailySummary,
      classBreakdowns,
      studentBreakdowns,
    };
  }, [user?.id, selectedSection, reportDate]);

  function exportClassReport() {
    if (!data?.classBreakdowns) return;
    const headers = ["Class Arm", "Recorded Days", "Overall Attendance %"];
    const rows = data.classBreakdowns.map((c) => [c.name, c.recordedDays, `${c.percentage}%`]);
    downloadCsv("class_attendance_summary.csv", toCsv(headers, rows));
    toast.success("Exported Class Summary to CSV");
  }

  function exportStudentReport() {
    if (!data?.studentBreakdowns) return;
    const headers = [
      "Student",
      "Admission No",
      "Present",
      "Absent",
      "Late",
      "Excused",
      "Total Sessions",
      "Rate %",
    ];
    const rows = data.studentBreakdowns.map((s) => [
      s.name,
      s.admissionNo,
      s.present,
      s.absent,
      s.late,
      s.excused,
      s.total,
      `${s.percentage}%`,
    ]);
    downloadCsv("student_attendance_report.csv", toCsv(headers, rows));
    toast.success("Exported Student Report to CSV");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Reports"
        description="Comprehensive daily roll-call summaries, class comparisons, and student reports."
        actions={
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="mr-2 size-4" /> Print Report
          </Button>
        }
      />

      <Tabs defaultValue="classes" className="space-y-4">
        <TabsList className="grid w-full max-w-lg grid-cols-3">
          <TabsTrigger value="classes">Class Comparison</TabsTrigger>
          <TabsTrigger value="students">Student Roster</TabsTrigger>
          <TabsTrigger value="daily">Daily Summary</TabsTrigger>
        </TabsList>

        <TabsContent value="classes">
          <Card className="gap-0 py-0">
            <CardHeader className="border-b px-4 py-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base">School-wide Class Attendance</CardTitle>
              <Button variant="outline" size="sm" onClick={exportClassReport}>
                <Download className="mr-1.5 size-3.5" /> Export CSV
              </Button>
            </CardHeader>
            {loading ? (
              <TableSkeleton />
            ) : (
              <DataTable
                rows={data?.classBreakdowns ?? []}
                rowKey={(r) => r.id}
                columns={[
                  {
                    header: "Class Arm",
                    cell: (r) => <span className="font-semibold">{r.name}</span>,
                  },
                  { header: "Days Recorded", cell: (r) => r.recordedDays },
                  {
                    header: "Average Attendance Rate",
                    cell: (r) => <span className="font-bold">{r.percentage}%</span>,
                  },
                ]}
              />
            )}
          </Card>
        </TabsContent>

        <TabsContent value="students">
          <Card className="gap-0 py-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
              <div className="w-64">
                <label className="text-xs font-medium text-muted-foreground">
                  Select Class Arm
                </label>
                <SelectField
                  value={selectedSection || data?.sections[0]?.id || ""}
                  onChange={setSelectedSection}
                  options={sectionOptions(data?.sections ?? [])}
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={exportStudentReport}
                disabled={!data?.studentBreakdowns.length}
              >
                <Download className="mr-1.5 size-3.5" /> Export Student CSV
              </Button>
            </div>
            {loading ? (
              <TableSkeleton />
            ) : (
              <DataTable
                rows={data?.studentBreakdowns ?? []}
                rowKey={(r) => r.id}
                empty={<EmptyState title="No student attendance data found for this arm" />}
                columns={[
                  { header: "Student", cell: (r) => <span className="font-medium">{r.name}</span> },
                  { header: "Admission No", cell: (r) => r.admissionNo },
                  {
                    header: "Present",
                    cell: (r) => (
                      <span className="text-emerald-600 font-semibold">{r.present}</span>
                    ),
                  },
                  {
                    header: "Absent",
                    cell: (r) => <span className="text-red-600 font-semibold">{r.absent}</span>,
                  },
                  {
                    header: "Late",
                    cell: (r) => <span className="text-amber-600 font-semibold">{r.late}</span>,
                  },
                  {
                    header: "Excused",
                    cell: (r) => <span className="text-sky-600">{r.excused}</span>,
                  },
                  { header: "Total Days", cell: (r) => r.total },
                  {
                    header: "Rate",
                    cell: (r) => <span className="font-bold">{r.percentage}%</span>,
                  },
                ]}
              />
            )}
          </Card>
        </TabsContent>

        <TabsContent value="daily">
          <Card className="space-y-4 p-6">
            <div className="flex flex-wrap items-center gap-3">
              <div className="grid gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Date for Summary
                </label>
                <Input
                  type="date"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                />
              </div>
            </div>

            {data?.dailySummary ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 pt-4 border-t">
                <div className="rounded-lg border bg-muted/20 p-4 text-center">
                  <p className="text-3xl font-bold text-foreground">
                    {data.dailySummary.percentage}%
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Overall School Attendance</p>
                </div>
                <div className="rounded-lg border bg-muted/20 p-4 text-center">
                  <p className="text-3xl font-bold text-emerald-600">{data.dailySummary.present}</p>
                  <p className="text-xs text-muted-foreground mt-1">Total Present</p>
                </div>
                <div className="rounded-lg border bg-muted/20 p-4 text-center">
                  <p className="text-3xl font-bold text-red-600">{data.dailySummary.absent}</p>
                  <p className="text-xs text-muted-foreground mt-1">Total Absent</p>
                </div>
                <div className="rounded-lg border bg-muted/20 p-4 text-center">
                  <p className="text-3xl font-bold text-amber-600">{data.dailySummary.late}</p>
                  <p className="text-xs text-muted-foreground mt-1">Total Late</p>
                </div>
              </div>
            ) : null}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
