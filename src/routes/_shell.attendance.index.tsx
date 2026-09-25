import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, CheckCheck, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { attendanceService, type AttendanceSheet } from "@/services/attendanceService";
import { sessionService } from "@/services/schoolService";
import { auditService } from "@/services/auditService";
import { sectionsFor, sectionOptions } from "@/lib/scope";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { SelectField, todayIso } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AttendanceStatus } from "@/types";

export const Route = createFileRoute("/_shell/attendance/")({
  head: () => ({ meta: [{ title: "Daily Attendance — GISS Portal" }] }),
  component: DailyAttendancePage,
});

const STATUS_OPTIONS: AttendanceStatus[] = [
  "present",
  "absent",
  "late",
  "excused",
  "medical",
  "authorized",
];

function DailyAttendancePage() {
  const { user } = useAuth();
  const [date, setDate] = useState(todayIso());
  const [selectedSection, setSelectedSection] = useState("");
  const [sheet, setSheet] = useState<AttendanceSheet | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: initialData, loading } = useLiveData(() => {
    const sections = sectionsFor(user);
    const term = sessionService.currentTerm();
    return { sections, term };
  }, [user?.id]);

  useEffect(() => {
    if (initialData?.sections.length && !selectedSection) {
      setSelectedSection(initialData.sections[0].id);
    }
  }, [initialData, selectedSection]);

  useEffect(() => {
    if (selectedSection && date) {
      const s = attendanceService.getAttendance({
        date,
        classSectionId: selectedSection,
        mode: "daily",
      });
      setSheet(s);
    }
  }, [selectedSection, date]);

  function updateRowStatus(studentId: string, status: AttendanceStatus) {
    if (!sheet) return;
    setSheet({
      ...sheet,
      rows: sheet.rows.map((r) => (r.studentId === studentId ? { ...r, status } : r)),
    });
  }

  function updateRowNote(studentId: string, note: string) {
    if (!sheet) return;
    setSheet({
      ...sheet,
      rows: sheet.rows.map((r) => (r.studentId === studentId ? { ...r, note } : r)),
    });
  }

  function markAllPresent() {
    if (!sheet) return;
    setSheet({
      ...sheet,
      rows: sheet.rows.map((r) => ({ ...r, status: "present" })),
    });
    toast.info("Marked all students as Present");
  }

  async function handleSave(submit = false) {
    if (!sheet || !initialData?.term) return;
    setBusy(true);
    try {
      await attendanceService.saveAttendance(sheet, {
        submit,
        termId: initialData.term.id,
        markedBy: user?.id,
      });

      const secName = initialData.sections.find((s) => s.id === sheet.classSectionId)?.name;
      auditService.record({
        userId: user!.id,
        userName: user!.name,
        action: submit ? "Daily Attendance Submitted" : "Daily Attendance Saved",
        entity: "AttendanceSession",
        description: `${submit ? "Submitted" : "Saved"} attendance for ${secName} on ${sheet.date}`,
      });

      toast.success(submit ? "Attendance submitted successfully" : "Attendance draft saved");
      const updated = attendanceService.getAttendance({
        date,
        classSectionId: selectedSection,
        mode: "daily",
      });
      setSheet(updated);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save attendance.");
    } finally {
      setBusy(false);
    }
  }

  const counts = {
    present: sheet?.rows.filter((r) => r.status === "present").length ?? 0,
    absent: sheet?.rows.filter((r) => r.status === "absent").length ?? 0,
    late: sheet?.rows.filter((r) => r.status === "late").length ?? 0,
    excused:
      sheet?.rows.filter((r) => ["excused", "medical", "authorized"].includes(r.status)).length ??
      0,
    total: sheet?.rows.length ?? 0,
  };
  const percentage =
    counts.total > 0
      ? Math.round(((counts.present + counts.late + counts.excused) / counts.total) * 1000) / 10
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Attendance"
        description="Mark morning roll call and track daily class attendance."
        actions={
          sheet && sheet.rows.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={markAllPresent}>
                <CheckCheck className="mr-1.5 size-4" /> Mark All Present
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleSave(false)} disabled={busy}>
                <Save className="mr-1.5 size-4" /> Save Draft
              </Button>
              <Button size="sm" onClick={() => handleSave(true)} disabled={busy}>
                <Send className="mr-1.5 size-4" /> Submit Attendance
              </Button>
            </div>
          ) : null
        }
      />

      {loading ? (
        <TableSkeleton />
      ) : (
        <>
          <Card>
            <CardContent className="grid gap-3 pt-6 sm:grid-cols-2 lg:grid-cols-4">
              <div className="grid gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Attendance Date</label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Class Arm</label>
                <SelectField
                  value={selectedSection}
                  onChange={setSelectedSection}
                  options={sectionOptions(initialData?.sections ?? [])}
                />
              </div>
              <div className="col-span-2 flex items-center justify-between rounded-lg border bg-muted/30 px-4 py-2 sm:mt-auto">
                <div className="flex items-center gap-3">
                  <div className="text-center">
                    <p className="text-lg font-bold text-emerald-600">{counts.present}</p>
                    <p className="text-[10px] uppercase text-muted-foreground">Present</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-red-600">{counts.absent}</p>
                    <p className="text-[10px] uppercase text-muted-foreground">Absent</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-amber-600">{counts.late}</p>
                    <p className="text-[10px] uppercase text-muted-foreground">Late</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-sky-600">{counts.excused}</p>
                    <p className="text-[10px] uppercase text-muted-foreground">Excused</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xl font-bold">{percentage}%</p>
                  <StatusBadge status={sheet?.status ?? "empty"} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="gap-0 py-0">
            {!sheet || sheet.rows.length === 0 ? (
              <EmptyState
                title="No students enrolled in this arm"
                description="Select another class arm or enroll students first."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">Student</th>
                      <th className="px-4 py-3">Admission No</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Remarks / Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sheet.rows.map((row, idx) => (
                      <tr key={row.studentId} className="border-b last:border-0 hover:bg-muted/20">
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">{idx + 1}</td>
                        <td className="px-4 py-2.5 font-medium">{row.name}</td>
                        <td className="px-4 py-2.5 font-mono text-xs">{row.admissionNo}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {STATUS_OPTIONS.map((st) => {
                              const active = row.status === st;
                              const colors: Record<AttendanceStatus, string> = {
                                present: active
                                  ? "bg-emerald-600 text-white"
                                  : "hover:bg-emerald-50 text-emerald-800",
                                absent: active
                                  ? "bg-red-600 text-white"
                                  : "hover:bg-red-50 text-red-800",
                                late: active
                                  ? "bg-amber-500 text-white"
                                  : "hover:bg-amber-50 text-amber-800",
                                excused: active
                                  ? "bg-sky-600 text-white"
                                  : "hover:bg-sky-50 text-sky-800",
                                medical: active
                                  ? "bg-purple-600 text-white"
                                  : "hover:bg-purple-50 text-purple-800",
                                authorized: active
                                  ? "bg-blue-600 text-white"
                                  : "hover:bg-blue-50 text-blue-800",
                              };
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => updateRowStatus(row.studentId, st)}
                                  className={`rounded px-2 py-1 text-xs font-medium capitalize border transition-all ${
                                    active
                                      ? "border-transparent shadow-sm"
                                      : "border-muted bg-background"
                                  } ${colors[st]}`}
                                >
                                  {st}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <Input
                            placeholder="Optional reason..."
                            className="h-8 text-xs"
                            value={row.note || ""}
                            onChange={(e) => updateRowNote(row.studentId, e.target.value)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
