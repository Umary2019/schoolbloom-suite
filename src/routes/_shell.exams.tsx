import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Lock,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { examinationService } from "@/services/examinationService";
import {
  classService,
  sessionService,
  subjectService,
  teacherService,
} from "@/services/schoolService";
import { studentService } from "@/services/studentService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatCard } from "@/components/app/StatCard";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, SelectField, downloadCsv, fmtDate, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  ExamCandidateDetail,
  ExamCandidateEligibility,
  ExamPaper,
  ExamSessionStatus,
  ExamSessionType,
  ExaminationSession,
  ID,
} from "@/types";

export const Route = createFileRoute("/_shell/exams")({
  head: () => ({ meta: [{ title: "Examinations Management — GISS Portal" }] }),
  component: ExamsPage,
});

const blankPaper = {
  examinationSessionId: "",
  academicSessionId: "",
  termId: "",
  classSectionId: "",
  subjectId: "",
  name: "",
  paperCode: "",
  examDate: new Date().toISOString().split("T")[0],
  startTime: "09:00",
  endTime: "11:00",
  venueName: "Main School Auditorium",
  maxMarks: 60,
  durationMinutes: 120,
  notes: "Calculators and geometrical instruments allowed.",
  invigilatorTeacherId: "",
};

const blankSession = {
  academicSessionId: "",
  academicTermId: "",
  name: "2026/2027 First Term Terminal Examinations",
  examinationType: "FINAL" as ExamSessionType,
  startDate: new Date().toISOString().split("T")[0],
  endDate: new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
  description:
    "End of First Term comprehensive examinations for all junior and senior secondary classes.",
};

function ExamsPage() {
  const { user, hasRole } = useAuth();
  const isAdmin = hasRole("administrator", "principal", "exam_officer");
  const isTeacher = hasRole("teacher", "form_master") && !isAdmin;
  const isStudent = hasRole("student");
  const isParent = hasRole("parent");

  const [activeTab, setActiveTab] = useState<"papers" | "sessions" | "candidates">("papers");
  const [selectedSessionId, setSelectedSessionId] = useState<string>("all");
  const [selectedTermId, setSelectedTermId] = useState<string>("all");
  const [selectedSectionId, setSelectedSectionId] = useState<string>("all");
  const [selectedChildId, setSelectedChildId] = useState<string>("");

  // Modals
  const [sessionDialogOpen, setSessionDialogOpen] = useState(false);
  const [sessionForm, setSessionForm] = useState(blankSession);

  const [paperDialogOpen, setPaperDialogOpen] = useState(false);
  const [paperForm, setPaperForm] = useState(blankPaper);
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);

  const [activePaper, setActivePaper] = useState<ExamPaper | null>(null);
  const [candidatesModalOpen, setCandidatesModalOpen] = useState(false);
  const [activeCandidates, setActiveCandidates] = useState<ExamCandidateDetail[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);

  useEffect(() => {
    void examinationService.getPapers();
    void examinationService.getSessions();
  }, []);

  const { data, loading, refresh } = useLiveData(() => {
    const sessions = examinationService.getCachedSessions();
    const papers = examinationService.getCachedPapers();
    const classes = classService.getClasses();
    const sections = classService.getSections();
    const subjects = subjectService.getSubjects();
    const teachers = teacherService.getTeachers();
    const terms = sessionService.getTerms();
    const academicSessions = sessionService.getSessions();
    const students = studentService.getStudents();

    const stats = {
      totalSessions: sessions.length,
      totalPapers: papers.length,
      scheduledPapers: papers.filter((p) => p.status === "SCHEDULED").length,
      completedPapers: papers.filter((p) => p.status === "COMPLETED").length,
      totalCandidates: papers.reduce((acc, p) => acc + (p.candidatesCount || 0), 0),
      totalInvigilators: papers.reduce((acc, p) => acc + (p.invigilators?.length || 0), 0),
    };

    return {
      sessions,
      papers,
      stats,
      classes,
      sections,
      subjects,
      teachers,
      terms,
      academicSessions,
      students,
    };
  }, [user?.id]);

  // Resolve current active student/parent child
  const activeStudent = useMemo(() => {
    if (!data) return null;
    if (isStudent && user) {
      return data.students.find((s) => s.id === user.id) || data.students[0] || null;
    }
    if (isParent && selectedChildId) {
      return data.students.find((s) => s.id === selectedChildId) || null;
    }
    if (isParent) {
      return data.students[0] || null;
    }
    return null;
  }, [data, isStudent, isParent, user, selectedChildId]);

  // Filtered papers
  const filteredPapers = useMemo(() => {
    if (!data) return [];
    return data.papers.filter((p) => {
      if (selectedSessionId !== "all" && p.academicSessionId !== selectedSessionId) return false;
      if (selectedTermId !== "all" && p.termId !== selectedTermId) return false;
      if (selectedSectionId !== "all" && p.classSectionId !== selectedSectionId) return false;

      if (isStudent && activeStudent) {
        return p.classSectionId === activeStudent.classSectionId;
      }
      if (isParent && activeStudent) {
        return p.classSectionId === activeStudent.classSectionId;
      }
      return true;
    });
  }, [
    data,
    selectedSessionId,
    selectedTermId,
    selectedSectionId,
    isStudent,
    isParent,
    activeStudent,
  ]);

  // Conflict checking on paper form change
  async function onPaperFormChange<K extends keyof typeof blankPaper>(
    key: K,
    val: (typeof blankPaper)[K],
  ) {
    const next = { ...paperForm, [key]: val };
    setPaperForm(next);

    if (next.examDate && next.startTime && next.endTime && next.classSectionId) {
      try {
        const conflicts = await examinationService.validateConflicts({
          examDate: next.examDate,
          startTime: next.startTime,
          endTime: next.endTime,
          classSectionId: next.classSectionId,
          venueName: next.venueName,
          teacherIds: next.invigilatorTeacherId ? [next.invigilatorTeacherId] : undefined,
        });

        if (conflicts.length > 0) {
          setConflictWarning(conflicts.map((c) => c.message).join(" "));
        } else {
          setConflictWarning(null);
        }
      } catch (err) {
        console.warn("Conflict check error:", err);
      }
    }
  }

  async function handleSaveSession(e: React.FormEvent) {
    e.preventDefault();
    try {
      await examinationService.createSession({
        name: sessionForm.name,
        examinationType: sessionForm.examinationType,
        academicSessionId: sessionForm.academicSessionId || data?.academicSessions[0]?.id || "",
        academicTermId: sessionForm.academicTermId || data?.terms[0]?.id || null,
        startDate: sessionForm.startDate,
        endDate: sessionForm.endDate,
        description: sessionForm.description,
      });

      toast.success("Examination session created successfully.");
      setSessionDialogOpen(false);
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create examination session.");
    }
  }

  async function handleSavePaper(e: React.FormEvent) {
    e.preventDefault();
    try {
      const activeSession = data?.academicSessions[0]?.id || "";
      const activeTerm = data?.terms[0]?.id || "";

      await examinationService.createPaper({
        examinationSessionId: paperForm.examinationSessionId || undefined,
        academicSessionId: paperForm.academicSessionId || activeSession,
        termId: paperForm.termId || activeTerm,
        classSectionId: paperForm.classSectionId,
        subjectId: paperForm.subjectId,
        name: paperForm.name || "Subject Examination Paper",
        paperCode: paperForm.paperCode || undefined,
        examDate: paperForm.examDate,
        startTime: paperForm.startTime,
        endTime: paperForm.endTime,
        venueName: paperForm.venueName,
        maxMarks: Number(paperForm.maxMarks),
        durationMinutes: Number(paperForm.durationMinutes),
        notes: paperForm.notes || undefined,
        invigilatorTeacherIds: paperForm.invigilatorTeacherId
          ? [paperForm.invigilatorTeacherId]
          : undefined,
      });

      toast.success("Examination paper scheduled successfully.");
      setPaperDialogOpen(false);
      setPaperForm(blankPaper);
      setConflictWarning(null);
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to schedule examination paper.");
    }
  }

  async function handleOpenCandidates(paper: ExamPaper) {
    setActivePaper(paper);
    setCandidatesModalOpen(true);
    setLoadingCandidates(true);
    try {
      const list = await examinationService.getCandidates(paper.id);
      setActiveCandidates(list);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load candidate list.");
    } finally {
      setLoadingCandidates(false);
    }
  }

  async function handleAutoSeat(paper: ExamPaper) {
    try {
      const prefix = paper.venueName?.split(" ")[0]?.slice(0, 3).toUpperCase() || "DESK";
      const count = await examinationService.registerCandidates(paper.id, prefix);
      toast.success(`Successfully registered and allocated seating for ${count} students.`);
      refresh();
      if (activePaper?.id === paper.id) {
        handleOpenCandidates(paper);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to auto-seat candidates.");
    }
  }

  async function handleUpdateAttendance(
    candidateId: ID,
    status: "PRESENT" | "ABSENT" | "EXEMPT" | "MALPRACTICE",
  ) {
    try {
      await examinationService.recordAttendance({ candidateId, status });
      toast.success(`Attendance updated to ${status}.`);
      if (activePaper) {
        const updated = await examinationService.getCandidates(activePaper.id);
        setActiveCandidates(updated);
      }
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to record attendance.");
    }
  }

  async function handleUpdateEligibility(candidateId: ID, eligibility: ExamCandidateEligibility) {
    try {
      await examinationService.updateCandidateEligibility(candidateId, eligibility);
      toast.success(`Candidate eligibility marked as ${eligibility}.`);
      if (activePaper) {
        const updated = await examinationService.getCandidates(activePaper.id);
        setActiveCandidates(updated);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update eligibility.");
    }
  }

  async function handleTransitionSession(sessionId: ID, nextStatus: ExamSessionStatus) {
    try {
      await examinationService.transitionSessionStatus(sessionId, nextStatus);
      toast.success(`Examination session moved to ${nextStatus}.`);
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to transition session.");
    }
  }

  async function handleDeletePaper(paperId: ID) {
    if (!confirm("Are you sure you want to delete this scheduled examination paper?")) return;
    try {
      await examinationService.deletePaper(paperId);
      toast.success("Examination paper deleted.");
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete examination paper.");
    }
  }

  function exportScheduleCsv() {
    if (!data) return;
    const headers = [
      "Paper Name",
      "Date",
      "Time",
      "Class Section",
      "Subject",
      "Venue",
      "Marks",
      "Status",
    ];
    const rows = filteredPapers.map((p) => [
      p.name,
      p.examDate,
      `${p.startTime} - ${p.endTime}`,
      p.classSectionName || p.className || "Class",
      p.subjectName || "Subject",
      p.venueName || "Hall",
      p.maxMarks,
      p.status,
    ]);
    downloadCsv("examination-schedules.csv", toCsv(headers, rows));
    toast.success("Examination schedule exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Examinations Management" description="Loading examination schedules…" />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Examinations Management"
        description="Schedule terminal examinations, manage invigilation rosters, enforce seating eligibility and capture attendance with real-time collision prevention."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportScheduleCsv}>
              <Download className="mr-1.5 size-4" /> Export CSV
            </Button>
            {isAdmin && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSessionForm({
                      ...blankSession,
                      academicSessionId: data.academicSessions[0]?.id || "",
                      academicTermId: data.terms[0]?.id || "",
                    });
                    setSessionDialogOpen(true);
                  }}
                >
                  <Plus className="mr-1.5 size-4" /> New Session
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setPaperForm({
                      ...blankPaper,
                      academicSessionId: data.academicSessions[0]?.id || "",
                      termId: data.terms[0]?.id || "",
                      classSectionId: data.sections[0]?.id || "",
                      subjectId: data.subjects[0]?.id || "",
                      invigilatorTeacherId: data.teachers[0]?.id || "",
                    });
                    setConflictWarning(null);
                    setPaperDialogOpen(true);
                  }}
                >
                  <Plus className="mr-1.5 size-4" /> Schedule Paper
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* KPI Stats */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <StatCard
          label="Total Sessions"
          value={data.stats.totalSessions}
          hint="Academic Examination Periods"
          icon={<Calendar className="size-5 text-primary" />}
        />
        <StatCard
          label="Total Papers"
          value={data.stats.totalPapers}
          hint="Curriculum Subjects"
          icon={<Award className="size-5 text-emerald-600" />}
        />
        <StatCard
          label="Scheduled"
          value={data.stats.scheduledPapers}
          hint="Pending Administration"
          icon={<Clock className="size-5 text-sky-600" />}
        />
        <StatCard
          label="Completed"
          value={data.stats.completedPapers}
          hint="Administered Papers"
          icon={<CheckCircle2 className="size-5 text-purple-600" />}
        />
        <StatCard
          label="Registered Entries"
          value={data.stats.totalCandidates}
          hint="Allocated Candidate Desks"
          icon={<Users className="size-5 text-amber-600" />}
        />
      </div>

      {/* Role Notice & Parent Selector */}
      {isParent && (
        <Card className="bg-muted/40">
          <CardContent className="flex items-center justify-between p-4">
            <div className="flex items-center gap-2">
              <Users className="size-5 text-primary" />
              <span className="text-sm font-medium">Select Child for Examination Schedule:</span>
            </div>
            <div className="w-64">
              <SelectField
                value={selectedChildId || data.students[0]?.id || ""}
                onChange={(v) => setSelectedChildId(v)}
                options={data.students.map((st) => ({
                  value: st.id,
                  label: `${st.firstName} ${st.lastName} (${st.admissionNo})`,
                }))}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filter Toolbar */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <div className="w-48">
            <Label className="text-xs">Academic Session</Label>
            <SelectField
              value={selectedSessionId}
              onChange={setSelectedSessionId}
              options={[
                { value: "all", label: "All Sessions" },
                ...data.academicSessions.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
          </div>
          <div className="w-48">
            <Label className="text-xs">Term</Label>
            <SelectField
              value={selectedTermId}
              onChange={setSelectedTermId}
              options={[
                { value: "all", label: "All Terms" },
                ...data.terms.map((t) => ({ value: t.id, label: t.name })),
              ]}
            />
          </div>
          {!isStudent && !isParent && (
            <div className="w-48">
              <Label className="text-xs">Class Section</Label>
              <SelectField
                value={selectedSectionId}
                onChange={setSelectedSectionId}
                options={[
                  { value: "all", label: "All Sections" },
                  ...data.sections.map((sec) => ({ value: sec.id, label: sec.name })),
                ]}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
        <TabsList>
          <TabsTrigger value="papers">Examination Papers ({filteredPapers.length})</TabsTrigger>
          {isAdmin && (
            <TabsTrigger value="sessions">
              Examination Sessions ({data.sessions.length})
            </TabsTrigger>
          )}
        </TabsList>

        {/* Papers Tab */}
        <TabsContent value="papers" className="space-y-4">
          <Card>
            <CardContent className="p-4">
              <DataTable
                rows={filteredPapers}
                rowKey={(r) => r.id}
                empty={
                  <EmptyState
                    icon={<Calendar className="size-10" />}
                    title="No examination papers scheduled"
                    description="Click 'Schedule Paper' to add an examination to the timetable."
                  />
                }
                columns={[
                  {
                    header: "Date & Time",
                    cell: (r) => (
                      <div>
                        <div className="font-semibold text-foreground">{fmtDate(r.examDate)}</div>
                        <div className="text-xs text-muted-foreground">
                          {r.startTime} – {r.endTime} ({r.durationMinutes} mins)
                        </div>
                      </div>
                    ),
                  },
                  {
                    header: "Class Section",
                    cell: (r) => (
                      <span className="font-medium text-foreground">
                        {r.classSectionName || r.className || "Class Section"}
                      </span>
                    ),
                  },
                  {
                    header: "Subject / Paper",
                    cell: (r) => (
                      <div>
                        <div className="font-semibold text-foreground">{r.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {r.subjectName} {r.paperCode ? `(${r.paperCode})` : ""}
                        </div>
                      </div>
                    ),
                  },
                  {
                    header: "Venue / Center",
                    cell: (r) => (
                      <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs">
                        {r.venueName || "Hall"}
                      </span>
                    ),
                  },
                  {
                    header: "Status",
                    cell: (r) => <StatusBadge status={r.status.toLowerCase()} />,
                  },
                  {
                    header: "Total Marks",
                    cell: (r) => <span className="font-semibold">{r.maxMarks} pts</span>,
                  },
                  {
                    header: "Candidates & Actions",
                    cell: (r) => (
                      <div className="flex items-center gap-1.5">
                        <Button size="xs" variant="outline" onClick={() => handleOpenCandidates(r)}>
                          <Users className="mr-1 size-3" />
                          Roster & Desks
                        </Button>
                        {isAdmin && (
                          <>
                            <Button
                              size="xs"
                              variant="ghost"
                              className="text-xs text-primary"
                              onClick={() => handleAutoSeat(r)}
                              title="Auto-seat all active enrolled students"
                            >
                              Auto-Seat
                            </Button>
                            <Button
                              size="xs"
                              variant="ghost"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleDeletePaper(r.id)}
                            >
                              <Trash2 className="size-3" />
                            </Button>
                          </>
                        )}
                      </div>
                    ),
                  },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Sessions Tab */}
        {isAdmin && (
          <TabsContent value="sessions" className="space-y-4">
            <Card>
              <CardContent className="p-4">
                <DataTable
                  rows={data.sessions}
                  rowKey={(s) => s.id}
                  empty={
                    <EmptyState
                      icon={<Award className="size-10" />}
                      title="No examination sessions created"
                      description="Create an examination session to group term papers and govern workflow."
                    />
                  }
                  columns={[
                    {
                      header: "Session Name",
                      cell: (s) => (
                        <div>
                          <div className="font-semibold text-foreground">{s.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {s.sessionName || "2026/2027"} • {s.termName || "First Term"}
                          </div>
                        </div>
                      ),
                    },
                    {
                      header: "Type",
                      cell: (s) => (
                        <span className="rounded bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                          {s.examinationType}
                        </span>
                      ),
                    },
                    {
                      header: "Date Window",
                      cell: (s) => (
                        <div className="text-xs">
                          {fmtDate(s.startDate)} to {fmtDate(s.endDate)}
                        </div>
                      ),
                    },
                    {
                      header: "Workflow Status",
                      cell: (s) => <StatusBadge status={s.status.toLowerCase()} />,
                    },
                    {
                      header: "Actions",
                      cell: (s) => (
                        <div className="flex items-center gap-1">
                          {s.status === "DRAFT" && (
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => handleTransitionSession(s.id, "SCHEDULED")}
                            >
                              Schedule
                            </Button>
                          )}
                          {s.status === "SCHEDULED" && (
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => handleTransitionSession(s.id, "IN_PROGRESS")}
                            >
                              Commence
                            </Button>
                          )}
                          {s.status === "IN_PROGRESS" && (
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => handleTransitionSession(s.id, "COMPLETED")}
                            >
                              Complete
                            </Button>
                          )}
                          {s.status === "COMPLETED" && (
                            <Button
                              size="xs"
                              variant="default"
                              onClick={() => handleTransitionSession(s.id, "PUBLISHED")}
                            >
                              <Sparkles className="mr-1 size-3" />
                              Publish
                            </Button>
                          )}
                          {s.status === "PUBLISHED" && (
                            <Button
                              size="xs"
                              variant="secondary"
                              onClick={() => handleTransitionSession(s.id, "LOCKED")}
                            >
                              <Lock className="mr-1 size-3" />
                              Lock
                            </Button>
                          )}
                        </div>
                      ),
                    },
                  ]}
                />
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {/* Create Session Dialog */}
      <Dialog open={sessionDialogOpen} onOpenChange={setSessionDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New Examination Session</DialogTitle>
            <DialogDescription>
              Define the master examination window for the term.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveSession} className="space-y-3">
            <div>
              <Label>Session Title</Label>
              <Input
                value={sessionForm.name}
                onChange={(e) => setSessionForm({ ...sessionForm, name: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Type</Label>
                <SelectField
                  value={sessionForm.examinationType}
                  onChange={(v) =>
                    setSessionForm({ ...sessionForm, examinationType: v as ExamSessionType })
                  }
                  options={[
                    { value: "FINAL", label: "Final Term Exam" },
                    { value: "MID_TERM", label: "Mid-Term Assessment" },
                    { value: "MOCK", label: "Mock WAEC/NECO" },
                    { value: "ENTRANCE", label: "Entrance Examination" },
                  ]}
                />
              </div>
              <div>
                <Label>Term</Label>
                <SelectField
                  value={sessionForm.academicTermId || data.terms[0]?.id || ""}
                  onChange={(v) => setSessionForm({ ...sessionForm, academicTermId: v })}
                  options={data.terms.map((t) => ({ value: t.id, label: t.name }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={sessionForm.startDate}
                  onChange={(e) => setSessionForm({ ...sessionForm, startDate: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label>End Date</Label>
                <Input
                  type="date"
                  value={sessionForm.endDate}
                  onChange={(e) => setSessionForm({ ...sessionForm, endDate: e.target.value })}
                  required
                />
              </div>
            </div>
            <div>
              <Label>Description / Instructions</Label>
              <Input
                value={sessionForm.description}
                onChange={(e) => setSessionForm({ ...sessionForm, description: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSessionDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Session</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Schedule Paper Dialog */}
      <Dialog open={paperDialogOpen} onOpenChange={setPaperDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Schedule Examination Paper</DialogTitle>
            <DialogDescription>
              Assign paper details, invigilator, and examination hall. Conflicts are prevented
              automatically.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSavePaper} className="space-y-3">
            {conflictWarning && (
              <Alert variant="destructive">
                <AlertTriangle className="size-4" />
                <AlertTitle>Schedule Conflict Detected</AlertTitle>
                <AlertDescription className="text-xs">{conflictWarning}</AlertDescription>
              </Alert>
            )}

            <div>
              <Label>Paper Title</Label>
              <Input
                value={paperForm.name}
                placeholder="e.g. Mathematics Paper 1 (Objective)"
                onChange={(e) => onPaperFormChange("name", e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Class Section</Label>
                <SelectField
                  value={paperForm.classSectionId}
                  onChange={(v) => onPaperFormChange("classSectionId", v)}
                  options={data.sections.map((s) => ({ value: s.id, label: s.name }))}
                />
              </div>
              <div>
                <Label>Subject</Label>
                <SelectField
                  value={paperForm.subjectId}
                  onChange={(v) => onPaperFormChange("subjectId", v)}
                  options={data.subjects.map((s) => ({ value: s.id, label: s.name }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Exam Date</Label>
                <Input
                  type="date"
                  value={paperForm.examDate}
                  onChange={(e) => onPaperFormChange("examDate", e.target.value)}
                  required
                />
              </div>
              <div>
                <Label>Start Time</Label>
                <Input
                  type="time"
                  value={paperForm.startTime}
                  onChange={(e) => onPaperFormChange("startTime", e.target.value)}
                  required
                />
              </div>
              <div>
                <Label>End Time</Label>
                <Input
                  type="time"
                  value={paperForm.endTime}
                  onChange={(e) => onPaperFormChange("endTime", e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Examination Venue / Hall</Label>
                <Input
                  value={paperForm.venueName}
                  onChange={(e) => onPaperFormChange("venueName", e.target.value)}
                  required
                />
              </div>
              <div>
                <Label>Chief Invigilator</Label>
                <SelectField
                  value={paperForm.invigilatorTeacherId}
                  onChange={(v) => onPaperFormChange("invigilatorTeacherId", v)}
                  options={data.teachers.map((t) => ({ value: t.id, label: t.name }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Max Marks</Label>
                <Input
                  type="number"
                  value={paperForm.maxMarks}
                  onChange={(e) => onPaperFormChange("maxMarks", Number(e.target.value))}
                />
              </div>
              <div>
                <Label>Paper Code</Label>
                <Input
                  value={paperForm.paperCode}
                  placeholder="e.g. MTH-101"
                  onChange={(e) => onPaperFormChange("paperCode", e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label>Instructions to Candidates</Label>
              <Input
                value={paperForm.notes}
                onChange={(e) => onPaperFormChange("notes", e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPaperDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={Boolean(conflictWarning)}>
                Schedule Examination
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Candidates & Attendance Modal */}
      <Dialog open={candidatesModalOpen} onOpenChange={setCandidatesModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Candidate Roster & Attendance: {activePaper?.name}</DialogTitle>
            <DialogDescription>
              Venue: {activePaper?.venueName} • Date: {fmtDate(activePaper?.examDate)} (
              {activePaper?.startTime} - {activePaper?.endTime})
            </DialogDescription>
          </DialogHeader>

          {activePaper && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b pb-2">
                <span className="text-xs text-muted-foreground">
                  {activeCandidates.length} candidate(s) allocated
                </span>
                {isAdmin && (
                  <Button size="xs" variant="outline" onClick={() => handleAutoSeat(activePaper)}>
                    <UserCheck className="mr-1 size-3" />
                    Auto-Allocate Enrolled Students
                  </Button>
                )}
              </div>

              {loadingCandidates ? (
                <TableSkeleton rows={4} cols={5} />
              ) : (
                <div className="max-h-96 overflow-y-auto">
                  <DataTable
                    rows={activeCandidates}
                    rowKey={(c) => c.id}
                    empty={
                      <EmptyState
                        icon={<Users className="size-8" />}
                        title="No candidates seated"
                        description="Click 'Auto-Allocate Enrolled Students' to populate seating."
                      />
                    }
                    columns={[
                      {
                        header: "Desk No",
                        cell: (c) => (
                          <span className="font-mono text-xs font-semibold">
                            {c.deskNumber || "-"}
                          </span>
                        ),
                      },
                      {
                        header: "Student",
                        cell: (c) => (
                          <div>
                            <div className="font-medium text-foreground">{c.studentName}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {c.admissionNumber}
                            </div>
                          </div>
                        ),
                      },
                      {
                        header: "Eligibility",
                        cell: (c) =>
                          isAdmin ? (
                            <SelectField
                              value={c.eligibilityStatus}
                              onChange={(v) =>
                                handleUpdateEligibility(c.id, v as ExamCandidateEligibility)
                              }
                              options={[
                                { value: "ELIGIBLE", label: "Eligible" },
                                { value: "INELIGIBLE", label: "Ineligible" },
                                { value: "EXEMPT", label: "Exempt" },
                              ]}
                            />
                          ) : (
                            <StatusBadge status={c.eligibilityStatus.toLowerCase()} />
                          ),
                      },
                      {
                        header: "Attendance",
                        cell: (c) => <StatusBadge status={c.attendanceStatus.toLowerCase()} />,
                      },
                      {
                        header: "Mark Status",
                        cell: (c) =>
                          isAdmin || isTeacher ? (
                            <div className="flex items-center gap-1">
                              <Button
                                size="xs"
                                variant={c.attendanceStatus === "PRESENT" ? "default" : "outline"}
                                onClick={() => handleUpdateAttendance(c.id, "PRESENT")}
                              >
                                Present
                              </Button>
                              <Button
                                size="xs"
                                variant={
                                  c.attendanceStatus === "ABSENT" ? "destructive" : "outline"
                                }
                                onClick={() => handleUpdateAttendance(c.id, "ABSENT")}
                              >
                                Absent
                              </Button>
                              <Button
                                size="xs"
                                variant={
                                  c.attendanceStatus === "MALPRACTICE" ? "destructive" : "outline"
                                }
                                onClick={() => handleUpdateAttendance(c.id, "MALPRACTICE")}
                              >
                                Malpractice
                              </Button>
                            </div>
                          ) : null,
                      },
                    ]}
                  />
                </div>
              )}

              <DialogFooter>
                <Button variant="outline" onClick={() => setCandidatesModalOpen(false)}>
                  Close
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
