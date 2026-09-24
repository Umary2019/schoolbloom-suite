import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Check,
  Download,
  FileSpreadsheet,
  Plus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { examService } from "@/services/examService";
import {
  classService,
  sessionService,
  subjectService,
  teacherService,
} from "@/services/schoolService";
import { studentService } from "@/services/studentService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, SelectField, downloadCsv, fmtDate, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ExamSchedule } from "@/types";

export const Route = createFileRoute("/_shell/exams")({
  head: () => ({ meta: [{ title: "Examination Schedules & Candidates — GISS Portal" }] }),
  component: ExamsPage,
});

const blankExam = {
  termId: "term-1",
  subjectId: "sub-mth",
  classId: "cls-jss1",
  examDate: "2026-12-01",
  startTime: "09:00",
  endTime: "11:00",
  hall: "Main School Auditorium",
  invigilatorTeacherId: "tch-1",
  totalMarks: 60,
  instructions: "Calculators and drawing instruments required.",
};

function ExamsPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("administrator", "principal", "exam_officer");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(blankExam);
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);

  const [activeExam, setActiveExam] = useState<ExamSchedule | null>(null);
  const [candidatesOpen, setCandidatesOpen] = useState(false);

  const { data, loading, refresh } = useLiveData(() => {
    const exams = examService.getSchedules();
    const classes = classService.getClasses();
    const sections = classService.getSections();
    const subjects = subjectService.getSubjects();
    const teachers = teacherService.getTeachers();
    const terms = sessionService.getTerms();
    const currentTerm = sessionService.currentTerm();
    const students = studentService.getStudents();
    return { exams, classes, sections, subjects, teachers, terms, currentTerm, students };
  });

  function onFormChange<K extends keyof typeof blankExam>(key: K, val: (typeof blankExam)[K]) {
    const next = { ...form, [key]: val };
    setForm(next);

    const conflicts = examService.findConflicts(next);
    if (conflicts.length > 0) {
      setConflictWarning(conflicts.map((c) => c.message).join(" "));
    } else {
      setConflictWarning(null);
    }
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const result = examService.createSchedule(form);
    if (!result.success) {
      toast.error(result.error ?? "Failed to schedule exam");
      return;
    }
    toast.success("Examination scheduled successfully");
    setDialogOpen(false);
    setForm(blankExam);
    setConflictWarning(null);
    refresh();
  }

  function handleAutoAssignCandidates(schedule: ExamSchedule) {
    if (!data) return;
    const targetSectionIds = new Set(
      data.sections.filter((s) => s.classId === schedule.classId).map((s) => s.id),
    );
    const eligibleStudents = data.students.filter(
      (st) => targetSectionIds.has(st.classSectionId) && st.status === "active",
    );

    const prefix = schedule.hall.split(" ")[0].slice(0, 3).toUpperCase();
    examService.bulkAssignCandidates(
      schedule.id,
      eligibleStudents.map((s) => s.id),
      prefix,
    );
    toast.success(`Assigned ${eligibleStudents.length} candidates with seat allocations`);
    refresh();
  }

  function exportCsv() {
    if (!data) return;
    const headers = ["Date", "Time", "Class", "Subject", "Hall", "Invigilator", "Total Marks"];
    const rows = data.exams.map((ex) => [
      ex.examDate,
      `${ex.startTime} - ${ex.endTime}`,
      data.classes.find((c) => c.id === ex.classId)?.name ?? ex.classId,
      data.subjects.find((s) => s.id === ex.subjectId)?.name ?? ex.subjectId,
      ex.hall,
      data.teachers.find((t) => t.id === ex.invigilatorTeacherId)?.name ?? ex.invigilatorTeacherId,
      ex.totalMarks,
    ]);
    downloadCsv("exam-schedules.csv", toCsv(headers, rows));
    toast.success("Exam schedules exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Examination Schedules" description="Loading timetable…" />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  const candidates = activeExam ? examService.getCandidates(activeExam.id) : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Examination Schedules & Candidates"
        description="Schedule terminal examinations, assign venues and invigilators, generate seating and track exam attendance."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 size-4" /> Export CSV
            </Button>
            {canManage ? (
              <Button
                size="sm"
                onClick={() => {
                  setForm({
                    ...blankExam,
                    termId: data.currentTerm?.id ?? "term-1",
                    invigilatorTeacherId: data.teachers[0]?.id ?? "tch-1",
                  });
                  setConflictWarning(null);
                  setDialogOpen(true);
                }}
              >
                <Plus className="mr-1.5 size-4" /> Schedule Exam
              </Button>
            ) : null}
          </div>
        }
      />

      <Card>
        <CardContent className="p-4">
          <DataTable
            rows={data.exams}
            rowKey={(r) => r.id}
            empty={
              <EmptyState
                icon={<Calendar className="size-10" />}
                title="No examination schedules"
                description="Click 'Schedule Exam' to define paper dates and venues."
              />
            }
            columns={[
              {
                header: "Date & Time",
                cell: (r) => (
                  <div>
                    <div className="font-semibold text-foreground">{fmtDate(r.examDate)}</div>
                    <div className="text-xs text-muted-foreground">
                      {r.startTime} – {r.endTime}
                    </div>
                  </div>
                ),
              },
              {
                header: "Class",
                cell: (r) => (
                  <span className="font-medium text-foreground">
                    {data.classes.find((c) => c.id === r.classId)?.name ?? r.classId}
                  </span>
                ),
              },
              {
                header: "Subject",
                cell: (r) => (
                  <span className="font-medium text-foreground">
                    {data.subjects.find((s) => s.id === r.subjectId)?.name ?? r.subjectId}
                  </span>
                ),
              },
              {
                header: "Venue / Hall",
                cell: (r) => (
                  <span className="rounded bg-muted px-2 py-0.5 text-xs font-mono">{r.hall}</span>
                ),
              },
              {
                header: "Invigilator",
                cell: (r) => (
                  <span className="text-xs">
                    {data.teachers.find((t) => t.id === r.invigilatorTeacherId)?.name ??
                      r.invigilatorTeacherId}
                  </span>
                ),
              },
              {
                header: "Marks",
                cell: (r) => <span className="font-semibold">{r.totalMarks} marks</span>,
              },
              {
                header: "Seating & Attendance",
                cell: (r) => {
                  const count = examService.getCandidates(r.id).length;
                  return (
                    <div className="flex items-center gap-2">
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          setActiveExam(r);
                          setCandidatesOpen(true);
                        }}
                      >
                        <Users className="mr-1 size-3" />
                        {count > 0 ? `${count} Candidates` : "Seat Candidates"}
                      </Button>
                      {count === 0 && canManage ? (
                        <Button
                          size="xs"
                          variant="ghost"
                          className="text-xs text-primary"
                          onClick={() => handleAutoAssignCandidates(r)}
                        >
                          Auto-Seat
                        </Button>
                      ) : null}
                    </div>
                  );
                },
              },
            ]}
          />
        </CardContent>
      </Card>

      {/* Schedule Exam Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Schedule Examination Paper</DialogTitle>
            <DialogDescription>
              Assign paper details, invigilator, and examination hall. Conflicts are prevented
              automatically.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            {conflictWarning ? (
              <Alert variant="destructive">
                <AlertTriangle className="size-4" />
                <AlertTitle>Exam Clash Detected</AlertTitle>
                <AlertDescription className="text-xs">{conflictWarning}</AlertDescription>
              </Alert>
            ) : null}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Class</Label>
                <SelectField
                  value={form.classId}
                  onChange={(v) => onFormChange("classId", v)}
                  options={data.classes.map((c) => ({ value: c.id, label: c.name }))}
                />
              </div>
              <div>
                <Label>Subject</Label>
                <SelectField
                  value={form.subjectId}
                  onChange={(v) => onFormChange("subjectId", v)}
                  options={data.subjects.map((s) => ({ value: s.id, label: s.name }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor="exDate">Exam Date</Label>
                <Input
                  id="exDate"
                  type="date"
                  value={form.examDate}
                  onChange={(e) => onFormChange("examDate", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="exStart">Start Time</Label>
                <Input
                  id="exStart"
                  type="time"
                  value={form.startTime}
                  onChange={(e) => onFormChange("startTime", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="exEnd">End Time</Label>
                <Input
                  id="exEnd"
                  type="time"
                  value={form.endTime}
                  onChange={(e) => onFormChange("endTime", e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="exHall">Hall / Examination Center</Label>
                <Input
                  id="exHall"
                  value={form.hall}
                  onChange={(e) => onFormChange("hall", e.target.value)}
                />
              </div>
              <div>
                <Label>Chief Invigilator</Label>
                <SelectField
                  value={form.invigilatorTeacherId}
                  onChange={(v) => onFormChange("invigilatorTeacherId", v)}
                  options={data.teachers.map((t) => ({ value: t.id, label: t.name }))}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="exInst">Instructions to Candidates</Label>
              <Input
                id="exInst"
                value={form.instructions}
                onChange={(e) => onFormChange("instructions", e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!!conflictWarning}>
                Confirm Exam Schedule
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Candidate Seating & Attendance Sheet Dialog */}
      <Dialog open={candidatesOpen} onOpenChange={setCandidatesOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Candidate Seating & Attendance:{" "}
              {data.subjects.find((s) => s.id === activeExam?.subjectId)?.name}
            </DialogTitle>
            <DialogDescription>
              Venue: {activeExam?.hall} • Date: {fmtDate(activeExam?.examDate)} (
              {activeExam?.startTime}–{activeExam?.endTime})
            </DialogDescription>
          </DialogHeader>

          {activeExam ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b pb-2">
                <span className="text-xs text-muted-foreground">
                  {candidates.length} candidate(s) registered
                </span>
                {candidates.length === 0 && canManage ? (
                  <Button size="xs" onClick={() => handleAutoAssignCandidates(activeExam)}>
                    Auto-Generate Seating from Enrolled Students
                  </Button>
                ) : null}
              </div>

              <div className="max-h-96 overflow-y-auto">
                <DataTable
                  rows={candidates}
                  rowKey={(c) => c.id}
                  empty={
                    <EmptyState
                      icon={<Users className="size-8" />}
                      title="No seating allocated"
                      description="Click auto-generate above to seat students for this examination."
                    />
                  }
                  columns={[
                    {
                      header: "Seat No",
                      cell: (c) => (
                        <span className="font-mono text-xs font-semibold">{c.seatNumber}</span>
                      ),
                    },
                    {
                      header: "Candidate Name",
                      cell: (c) => {
                        const st = data.students.find((s) => s.id === c.studentId);
                        return st ? (
                          <div>
                            <div className="font-medium text-foreground">
                              {st.firstName} {st.lastName}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {st.admissionNo}
                            </div>
                          </div>
                        ) : (
                          c.studentId
                        );
                      },
                    },
                    {
                      header: "Status",
                      cell: (c) => <StatusBadge status={c.attendance} />,
                    },
                    {
                      header: "Mark Attendance",
                      cell: (c) =>
                        canManage ? (
                          <div className="flex items-center gap-1">
                            <Button
                              size="xs"
                              variant={c.attendance === "present" ? "default" : "outline"}
                              onClick={() => {
                                examService.updateCandidateAttendance(c.id, "present");
                                refresh();
                              }}
                            >
                              Present
                            </Button>
                            <Button
                              size="xs"
                              variant={c.attendance === "absent" ? "destructive" : "outline"}
                              onClick={() => {
                                examService.updateCandidateAttendance(c.id, "absent");
                                refresh();
                              }}
                            >
                              Absent
                            </Button>
                            <Button
                              size="xs"
                              variant={c.attendance === "late" ? "secondary" : "outline"}
                              onClick={() => {
                                examService.updateCandidateAttendance(c.id, "late");
                                refresh();
                              }}
                            >
                              Late
                            </Button>
                          </div>
                        ) : null,
                    },
                  ]}
                />
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setCandidatesOpen(false)}>
                  Close
                </Button>
              </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
