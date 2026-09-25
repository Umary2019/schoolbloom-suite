import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCheck, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { attendanceService, type AttendanceSheet } from "@/services/attendanceService";
import { subjectService, sessionService } from "@/services/schoolService";
import { auditService } from "@/services/auditService";
import { sectionsFor, sectionOptions, subjectIdsFor } from "@/lib/scope";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { SelectField, todayIso } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AttendanceStatus } from "@/types";

export const Route = createFileRoute("/_shell/attendance/period")({
  head: () => ({ meta: [{ title: "Period Attendance — GISS Portal" }] }),
  component: PeriodAttendancePage,
});

const STATUS_OPTIONS: AttendanceStatus[] = [
  "present",
  "absent",
  "late",
  "excused",
  "medical",
  "authorized",
];

function PeriodAttendancePage() {
  const { user } = useAuth();
  const [date, setDate] = useState(todayIso());
  const [selectedSection, setSelectedSection] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedPeriod, setSelectedPeriod] = useState(1);
  const [sheet, setSheet] = useState<AttendanceSheet | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, loading } = useLiveData(() => {
    const sections = sectionsFor(user);
    const term = sessionService.currentTerm();
    let subjects = selectedSection ? subjectService.getForSection(selectedSection) : [];
    if (user && user.role === "teacher") {
      const allowedSubjectIds = new Set(subjectIdsFor(user, selectedSection));
      subjects = subjects.filter((s) => allowedSubjectIds.has(s.id));
    }
    return { sections, term, subjects };
  }, [user?.id, selectedSection]);

  useEffect(() => {
    if (data?.sections.length && !selectedSection) {
      setSelectedSection(data.sections[0].id);
    }
  }, [data, selectedSection]);

  useEffect(() => {
    if (
      data?.subjects.length &&
      (!selectedSubject || !data.subjects.some((s) => s.id === selectedSubject))
    ) {
      setSelectedSubject(data.subjects[0].id);
    }
  }, [data, selectedSubject]);

  useEffect(() => {
    if (selectedSection && selectedSubject && date) {
      const s = attendanceService.getAttendance({
        date,
        classSectionId: selectedSection,
        subjectId: selectedSubject,
        period: selectedPeriod,
        mode: "period",
      });
      setSheet(s);
    }
  }, [selectedSection, selectedSubject, selectedPeriod, date]);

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
    if (!sheet || !data?.term) return;
    setBusy(true);
    try {
      await attendanceService.saveAttendance(sheet, {
        submit,
        termId: data.term.id,
        markedBy: user?.id,
      });

      const secName = data.sections.find((s) => s.id === sheet.classSectionId)?.name;
      const subName = data.subjects.find((s) => s.id === sheet.subjectId)?.name;
      auditService.record({
        userId: user!.id,
        userName: user!.name,
        action: submit ? "Period Attendance Submitted" : "Period Attendance Saved",
        entity: "AttendanceSession",
        description: `${submit ? "Submitted" : "Saved"} Period ${selectedPeriod} (${subName}) attendance for ${secName}`,
      });

      toast.success(submit ? "Period attendance submitted" : "Period attendance draft saved");
      const updated = attendanceService.getAttendance({
        date,
        classSectionId: selectedSection,
        subjectId: selectedSubject,
        period: selectedPeriod,
        mode: "period",
      });
      setSheet(updated);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save period attendance.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Period Attendance"
        description="Mark subject-by-period class attendance."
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
                <Send className="mr-1.5 size-4" /> Submit Period Attendance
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
                <label className="text-xs font-medium text-muted-foreground">Date</label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Class Arm</label>
                <SelectField
                  value={selectedSection}
                  onChange={setSelectedSection}
                  options={sectionOptions(data?.sections ?? [])}
                />
              </div>
              <div className="grid gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Subject</label>
                <SelectField
                  value={selectedSubject}
                  onChange={setSelectedSubject}
                  options={(data?.subjects ?? []).map((s) => ({ value: s.id, label: s.name }))}
                />
              </div>
              <div className="grid gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Period</label>
                <SelectField
                  value={String(selectedPeriod)}
                  onChange={(v) => setSelectedPeriod(Number(v))}
                  options={[1, 2, 3, 4, 5, 6, 7, 8].map((p) => ({
                    value: String(p),
                    label: `Period ${p}`,
                  }))}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="gap-0 py-0">
            {!sheet || sheet.rows.length === 0 ? (
              <EmptyState title="No students found for this class" />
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
                            placeholder="Optional note..."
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
