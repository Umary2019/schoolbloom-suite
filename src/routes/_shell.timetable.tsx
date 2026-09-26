import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Clock,
  Copy,
  DoorOpen,
  Download,
  GraduationCap,
  Layers,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { timetableService, type TimetableConflict } from "@/services/timetableService";
import {
  classService,
  sessionService,
  subjectService,
  teacherService,
} from "@/services/schoolService";
import { studentService } from "@/services/studentService";
import { linkedStudents } from "@/lib/scope";
import { PageHeader } from "@/components/app/PageHeader";
import { StatCard } from "@/components/app/StatCard";
import { SelectField, downloadCsv, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import type { DayOfWeek, ID, TimetableSlot } from "@/types";

export const Route = createFileRoute("/_shell/timetable")({
  head: () => ({ meta: [{ title: "Timetable Management — GISS Portal" }] }),
  component: TimetablePage,
});

const DAYS: DayOfWeek[] = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

const PERIODS = [
  { period: 1, start: "08:00", end: "08:45" },
  { period: 2, start: "08:45", end: "09:30" },
  { period: 3, start: "09:45", end: "10:30" },
  { period: 4, start: "10:30", end: "11:15" },
  { period: 5, start: "11:30", end: "12:15" },
  { period: 6, start: "12:15", end: "13:00" },
  { period: 7, start: "13:15", end: "14:00" },
  { period: 8, start: "14:00", end: "14:45" },
];

function TimetablePage() {
  const { user, hasRole } = useAuth();
  const isAdmin = hasRole("administrator", "principal", "exam_officer");
  const isTeacher = user?.role === "teacher" || user?.role === "form_master";
  const isStudent = user?.role === "student";
  const isParent = user?.role === "parent";

  useEffect(() => {
    void timetableService.getSlots();
  }, []);

  // Data fetching
  const { data, loading, refresh } = useLiveData(() => {
    const slots = timetableService.getCachedSlots();
    const sections = classService.getSections();
    const subjects = subjectService.getSubjects();
    const teachers = teacherService.getTeachers();
    const sessions = sessionService.getSessions();
    const terms = sessionService.getTerms();
    const students = studentService.getStudents();

    const currentSession = sessionService.currentSession() || sessions[0];
    const currentTerm = sessionService.currentTerm() || terms[0];

    return {
      slots,
      sections,
      subjects,
      teachers,
      sessions,
      terms,
      students,
      currentSession,
      currentTerm,
    };
  }, [user?.id]);

  // Session & Term selection
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");
  const [selectedTermId, setSelectedTermId] = useState<string>("");

  useEffect(() => {
    if (data?.currentSession && !selectedSessionId) {
      setSelectedSessionId(data.currentSession.id);
    }
    if (data?.currentTerm && !selectedTermId) {
      setSelectedTermId(data.currentTerm.id);
    }
  }, [data, selectedSessionId, selectedTermId]);

  // Role-specific view state
  const [viewMode, setViewMode] = useState<"section" | "teacher" | "room">("section");
  const [selectedSectionId, setSelectedSectionId] = useState<string>("");
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>("");
  const [selectedRoom, setSelectedRoom] = useState<string>("");
  const [selectedChildId, setSelectedChildId] = useState<string>("");

  // Determine user-scoped defaults
  useEffect(() => {
    if (!data) return;

    if (isTeacher) {
      const myTeacher = data.teachers.find((t) => t.id === user?.linkedId);
      if (myTeacher && !selectedTeacherId) {
        setSelectedTeacherId(myTeacher.id);
        setViewMode("teacher");
      }
    } else if (isStudent) {
      const myStudent = data.students.find((s) => s.id === user?.linkedId);
      if (myStudent && myStudent.classSectionId && !selectedSectionId) {
        setSelectedSectionId(myStudent.classSectionId);
        setViewMode("section");
      }
    } else if (isParent) {
      const children = linkedStudents(user);
      if (children.length > 0 && !selectedChildId) {
        const firstChild = children[0];
        setSelectedChildId(firstChild.id);
        if (firstChild.classSectionId) {
          setSelectedSectionId(firstChild.classSectionId);
          setViewMode("section");
        }
      }
    } else if (isAdmin && !selectedSectionId && data.sections.length > 0) {
      setSelectedSectionId(data.sections[0].id);
    }
  }, [
    data,
    user,
    isAdmin,
    isTeacher,
    isStudent,
    isParent,
    selectedSectionId,
    selectedTeacherId,
    selectedChildId,
  ]);

  // Handle Parent Child switch
  const handleChildChange = (childId: string) => {
    setSelectedChildId(childId);
    const child = data?.students.find((s) => s.id === childId);
    if (child?.classSectionId) {
      setSelectedSectionId(child.classSectionId);
    }
  };

  // Rooms list
  const allRooms = useMemo(() => {
    if (!data) return [];
    const roomsFromSlots = data.slots.map((s) => s.roomName || s.room).filter(Boolean);
    const defaults = ["Room 101", "Room 102", "Room 201", "Science Lab 1", "Computer Lab"];
    return Array.from(new Set([...roomsFromSlots, ...defaults])).sort();
  }, [data]);

  // Displayed slots
  const displayedSlots = useMemo(() => {
    if (!data) return [];
    return data.slots.filter((s) => {
      // Session & Term filter
      if (selectedSessionId && s.academicSessionId && s.academicSessionId !== selectedSessionId) {
        return false;
      }
      if (selectedTermId && (s.termId || s.academicTermId)) {
        if (s.termId !== selectedTermId && s.academicTermId !== selectedTermId) {
          return false;
        }
      }

      if (viewMode === "section") {
        return !selectedSectionId || s.classSectionId === selectedSectionId;
      }
      if (viewMode === "teacher") {
        return !selectedTeacherId || s.teacherId === selectedTeacherId;
      }
      if (viewMode === "room") {
        return !selectedRoom || (s.roomName || s.room) === selectedRoom;
      }
      return true;
    });
  }, [
    data,
    selectedSessionId,
    selectedTermId,
    viewMode,
    selectedSectionId,
    selectedTeacherId,
    selectedRoom,
  ]);

  // Summary Metrics
  const metrics = useMemo(() => {
    const total = displayedSlots.length;
    const active = displayedSlots.filter((s) => (s.status || "ACTIVE") === "ACTIVE").length;
    const teachersCount = new Set(displayedSlots.map((s) => s.teacherId)).size;
    const roomsCount = new Set(displayedSlots.map((s) => s.roomName || s.room).filter(Boolean))
      .size;

    return { total, active, teachersCount, roomsCount };
  }, [displayedSlots]);

  // Modal: Add Slot State
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({
    sessionId: "",
    termId: "",
    classSectionId: "",
    subjectId: "",
    teacherId: "",
    dayOfWeek: "Monday" as DayOfWeek,
    period: 1,
    startTime: "08:00",
    endTime: "08:45",
    room: "Room 101",
    notes: "",
  });
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);
  const [isCheckingConflict, setIsCheckingConflict] = useState(false);

  // Modal: Copy Schedule State
  const [copyDialogOpen, setCopyDialogOpen] = useState(false);
  const [copyForm, setCopyForm] = useState({
    sourceSessionId: "",
    sourceTermId: "",
    targetSessionId: "",
    targetTermId: "",
    classSectionId: "",
  });
  const [isCopying, setIsCopying] = useState(false);

  // Pre-fill form when opening Add Slot
  const handleOpenAddDialog = () => {
    if (!data) return;
    const firstSection = selectedSectionId || data.sections[0]?.id || "";
    const firstSubject = data.subjects[0]?.id || "";
    const firstTeacher = selectedTeacherId || data.teachers[0]?.id || "";

    setForm({
      sessionId: selectedSessionId || data.currentSession?.id || "",
      termId: selectedTermId || data.currentTerm?.id || "",
      classSectionId: firstSection,
      subjectId: firstSubject,
      teacherId: firstTeacher,
      dayOfWeek: "Monday",
      period: 1,
      startTime: "08:00",
      endTime: "08:45",
      room: selectedRoom || "Room 101",
      notes: "",
    });
    setConflictWarning(null);
    setDialogOpen(true);
  };

  // Real-time conflict validation
  const validateFormConflicts = async (updatedForm: typeof form) => {
    if (!updatedForm.classSectionId || !updatedForm.teacherId || !updatedForm.dayOfWeek) {
      return;
    }

    setIsCheckingConflict(true);
    try {
      const conflicts = await timetableService.findConflicts({
        academicSessionId: updatedForm.sessionId,
        termId: updatedForm.termId,
        academicTermId: updatedForm.termId,
        classSectionId: updatedForm.classSectionId,
        subjectId: updatedForm.subjectId,
        teacherId: updatedForm.teacherId,
        dayOfWeek: updatedForm.dayOfWeek,
        periodNumber: updatedForm.period,
        startTime: updatedForm.startTime,
        endTime: updatedForm.endTime,
        room: updatedForm.room,
        roomName: updatedForm.room,
      });

      if (conflicts.length > 0) {
        setConflictWarning(conflicts.map((c) => c.message).join(" "));
      } else {
        setConflictWarning(null);
      }
    } catch {
      setConflictWarning(null);
    } finally {
      setIsCheckingConflict(false);
    }
  };

  const onFieldChange = <K extends keyof typeof form>(field: K, val: (typeof form)[K]) => {
    const next = { ...form, [field]: val };
    if (field === "period") {
      const pInfo = PERIODS.find((p) => p.period === val);
      if (pInfo) {
        next.startTime = pInfo.start;
        next.endTime = pInfo.end;
      }
    }
    setForm(next);
    validateFormConflicts(next);
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.sessionId || !form.termId) {
      toast.error("Please ensure academic session and term are selected.");
      return;
    }

    const res = await timetableService.createSlot({
      academicSessionId: form.sessionId,
      termId: form.termId,
      academicTermId: form.termId,
      classSectionId: form.classSectionId,
      subjectId: form.subjectId,
      teacherId: form.teacherId,
      dayOfWeek: form.dayOfWeek,
      periodNumber: form.period,
      startTime: form.startTime,
      endTime: form.endTime,
      room: form.room,
      roomName: form.room,
      notes: form.notes,
    });

    if (!res.success) {
      toast.error(res.error || "Failed to schedule slot.");
      return;
    }

    toast.success("Timetable slot scheduled successfully.");
    setDialogOpen(false);
    setConflictWarning(null);
    refresh();
  };

  const handleDeleteSlot = async (id: string) => {
    const res = await timetableService.deleteSlot(id);
    if (!res.success) {
      toast.error(res.error || "Failed to remove timetable slot.");
      return;
    }
    toast.success("Timetable slot removed.");
    refresh();
  };

  const handleCopySchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !copyForm.sourceSessionId ||
      !copyForm.sourceTermId ||
      !copyForm.targetSessionId ||
      !copyForm.targetTermId
    ) {
      toast.error("Please fill in all session and term fields.");
      return;
    }

    setIsCopying(true);
    try {
      const res = await timetableService.copySchedule({
        schoolId: "",
        sourceSessionId: copyForm.sourceSessionId,
        sourceTermId: copyForm.sourceTermId,
        targetSessionId: copyForm.targetSessionId,
        targetTermId: copyForm.targetTermId,
        classSectionId: copyForm.classSectionId || null,
      });

      if (!res.success) {
        toast.error(res.error || "Failed to duplicate timetable schedule.");
        return;
      }

      toast.success(`Successfully duplicated ${res.copiedCount} timetable slots.`);
      setCopyDialogOpen(false);
      refresh();
    } finally {
      setIsCopying(false);
    }
  };

  const exportCsv = () => {
    if (!data) return;
    const headers = [
      "Day",
      "Period",
      "Start Time",
      "End Time",
      "Class Section",
      "Subject",
      "Teacher",
      "Room / Venue",
      "Status",
    ];
    const rows = displayedSlots.map((s) => [
      s.dayOfWeek,
      `Period ${s.periodNumber || s.period}`,
      s.startTime,
      s.endTime,
      s.sectionName ||
        data.sections.find((sec) => sec.id === s.classSectionId)?.name ||
        s.classSectionId,
      s.subjectName || data.subjects.find((sub) => sub.id === s.subjectId)?.name || s.subjectId,
      s.teacherName || data.teachers.find((t) => t.id === s.teacherId)?.name || s.teacherId,
      s.roomName || s.room,
      s.status || "ACTIVE",
    ]);
    downloadCsv(`timetable-${viewMode}.csv`, toCsv(headers, rows));
    toast.success("Timetable exported to CSV");
  };

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Timetable Management" description="Loading timetable grid…" />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  // Children options for parent
  const parentChildren = isParent ? linkedStudents(user) : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timetable Management"
        description="Master school schedules, teacher assignments, and classroom bookings with automated collision detection."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => refresh()}>
              <RefreshCw className="mr-1.5 size-4" /> Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 size-4" /> Export CSV
            </Button>
            {isAdmin && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setCopyForm({
                      sourceSessionId: selectedSessionId,
                      sourceTermId: selectedTermId,
                      targetSessionId: selectedSessionId,
                      targetTermId: "",
                      classSectionId: selectedSectionId,
                    });
                    setCopyDialogOpen(true);
                  }}
                >
                  <Copy className="mr-1.5 size-4" /> Copy Schedule
                </Button>
                <Button size="sm" onClick={handleOpenAddDialog}>
                  <Plus className="mr-1.5 size-4" /> Add Period Slot
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard
          label="Scheduled Slots"
          value={metrics.total}
          hint="Total periods scheduled"
          icon={<Calendar className="size-5" />}
        />
        <StatCard
          label="Active Lessons"
          value={metrics.active}
          hint="Non-cancelled periods"
          icon={<Clock className="size-5" />}
        />
        <StatCard
          label="Teachers Scheduled"
          value={metrics.teachersCount}
          hint="Active faculty members"
          icon={<Users className="size-5" />}
        />
        <StatCard
          label="Rooms in Use"
          value={metrics.roomsCount}
          hint="Classrooms & facilities"
          icon={<DoorOpen className="size-5" />}
        />
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          {/* Main Controls & Filters Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                View By:
              </span>

              {/* Role specific View Mode controls */}
              {isAdmin && (
                <div className="inline-flex rounded-md border p-1">
                  <Button
                    size="xs"
                    variant={viewMode === "section" ? "default" : "ghost"}
                    onClick={() => setViewMode("section")}
                  >
                    Class Section
                  </Button>
                  <Button
                    size="xs"
                    variant={viewMode === "teacher" ? "default" : "ghost"}
                    onClick={() => {
                      setViewMode("teacher");
                      if (!selectedTeacherId && data.teachers[0]) {
                        setSelectedTeacherId(data.teachers[0].id);
                      }
                    }}
                  >
                    Teacher
                  </Button>
                  <Button
                    size="xs"
                    variant={viewMode === "room" ? "default" : "ghost"}
                    onClick={() => {
                      setViewMode("room");
                      if (!selectedRoom && allRooms[0]) {
                        setSelectedRoom(allRooms[0]);
                      }
                    }}
                  >
                    Room / Venue
                  </Button>
                </div>
              )}

              {isTeacher && (
                <div className="inline-flex rounded-md border p-1">
                  <Button
                    size="xs"
                    variant={viewMode === "teacher" ? "default" : "ghost"}
                    onClick={() => setViewMode("teacher")}
                  >
                    My Teaching Schedule
                  </Button>
                  <Button
                    size="xs"
                    variant={viewMode === "section" ? "default" : "ghost"}
                    onClick={() => setViewMode("section")}
                  >
                    Class Timetable
                  </Button>
                </div>
              )}

              {isParent && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground">Ward:</span>
                  <SelectField
                    value={selectedChildId}
                    onChange={handleChildChange}
                    options={parentChildren.map((c) => ({
                      value: c.id,
                      label: `${c.firstName} ${c.lastName} (${data.sections.find((sec) => sec.id === c.classSectionId)?.name || "Section"})`,
                    }))}
                    className="w-56"
                  />
                </div>
              )}
            </div>

            {/* Filter Pickers */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Session Picker */}
              <SelectField
                value={selectedSessionId}
                onChange={setSelectedSessionId}
                options={data.sessions.map((s) => ({ value: s.id, label: s.name }))}
                className="w-36"
              />

              {/* Term Picker */}
              <SelectField
                value={selectedTermId}
                onChange={setSelectedTermId}
                options={data.terms
                  .filter((t) => !selectedSessionId || t.sessionId === selectedSessionId)
                  .map((t) => ({ value: t.id, label: t.name }))}
                className="w-32"
              />

              {/* Entity Picker depending on viewMode */}
              {viewMode === "section" && (
                <SelectField
                  value={selectedSectionId}
                  onChange={setSelectedSectionId}
                  options={data.sections.map((s) => ({ value: s.id, label: s.name }))}
                  className="w-48"
                />
              )}

              {viewMode === "teacher" && (
                <SelectField
                  value={selectedTeacherId}
                  onChange={setSelectedTeacherId}
                  options={data.teachers.map((t) => ({
                    value: t.id,
                    label: `${t.name} (${t.staffNo || "Staff"})`,
                  }))}
                  className="w-56"
                  disabled={isTeacher && !isAdmin}
                />
              )}

              {viewMode === "room" && (
                <SelectField
                  value={selectedRoom}
                  onChange={setSelectedRoom}
                  options={allRooms.map((r) => ({ value: r, label: r }))}
                  className="w-44"
                />
              )}
            </div>
          </div>

          {/* Timetable Weekly Matrix Grid */}
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b bg-muted/60 text-left font-medium">
                  <th className="w-28 p-2.5 text-muted-foreground">Period / Time</th>
                  {DAYS.map((day) => (
                    <th key={day} className="min-w-[150px] p-2.5 font-semibold text-foreground">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {PERIODS.map((p) => (
                  <tr key={p.period} className="hover:bg-muted/15">
                    <td className="bg-muted/30 p-2.5 font-mono font-medium text-muted-foreground">
                      <div className="font-semibold text-foreground">Period {p.period}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {p.start} – {p.end}
                      </div>
                    </td>
                    {DAYS.map((day) => {
                      const slot = displayedSlots.find(
                        (s) =>
                          s.dayOfWeek === day &&
                          (s.periodNumber === p.period || s.period === p.period),
                      );

                      if (!slot) {
                        return (
                          <td key={day} className="p-2 text-center text-muted-foreground/30">
                            <span className="text-[11px] italic">Free</span>
                          </td>
                        );
                      }

                      const subName =
                        slot.subjectName ||
                        data.subjects.find((sub) => sub.id === slot.subjectId)?.name ||
                        "Subject";
                      const subCode =
                        slot.subjectCode ||
                        data.subjects.find((sub) => sub.id === slot.subjectId)?.code ||
                        "";
                      const tchName =
                        slot.teacherName ||
                        data.teachers.find((t) => t.id === slot.teacherId)?.name ||
                        "Teacher";
                      const secName =
                        slot.sectionName ||
                        data.sections.find((s) => s.id === slot.classSectionId)?.name ||
                        "Class";
                      const roomName = slot.roomName || slot.room || "Room 101";

                      return (
                        <td key={day} className="p-1.5 align-top">
                          <div className="group relative rounded-md border border-primary/20 bg-primary/5 p-2 transition-all hover:border-primary/40 hover:bg-primary/10">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-foreground">{subName}</span>
                              {subCode && (
                                <span className="rounded bg-primary/10 px-1 py-0.2 text-[9px] font-mono text-primary font-bold">
                                  {subCode}
                                </span>
                              )}
                            </div>

                            <div className="mt-1 text-[11px] text-muted-foreground">
                              {viewMode === "section" ? tchName : secName}
                            </div>

                            <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground">
                              <span className="rounded bg-background/80 px-1.5 py-0.5 font-mono shadow-sm">
                                {roomName}
                              </span>

                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSlot(slot.id)}
                                  className="text-destructive opacity-0 transition-opacity group-hover:opacity-100 hover:scale-110"
                                  title="Delete period slot"
                                  aria-label="Delete slot"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {displayedSlots.length === 0 && (
            <EmptyState
              icon={<Calendar className="size-10" />}
              title="No periods scheduled"
              description={
                isAdmin
                  ? "Click 'Add Period Slot' above to schedule lessons for this view, or copy from a previous term."
                  : "No lessons are currently scheduled for the selected filters."
              }
            />
          )}
        </CardContent>
      </Card>

      {/* Add Slot Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Schedule Timetable Period Slot</DialogTitle>
            <DialogDescription>
              Assign subject, teacher, section, period, and room with live conflict prevention.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveSlot} className="space-y-4">
            {conflictWarning && (
              <Alert variant="destructive">
                <AlertTriangle className="size-4" />
                <AlertTitle>Scheduling Conflict Detected</AlertTitle>
                <AlertDescription className="text-xs">{conflictWarning}</AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Academic Session</Label>
                <SelectField
                  value={form.sessionId}
                  onChange={(v) => onFieldChange("sessionId", v)}
                  options={data.sessions.map((s) => ({ value: s.id, label: s.name }))}
                />
              </div>
              <div>
                <Label>Term</Label>
                <SelectField
                  value={form.termId}
                  onChange={(v) => onFieldChange("termId", v)}
                  options={data.terms
                    .filter((t) => !form.sessionId || t.sessionId === form.sessionId)
                    .map((t) => ({ value: t.id, label: t.name }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Class Section</Label>
                <SelectField
                  value={form.classSectionId}
                  onChange={(v) => onFieldChange("classSectionId", v)}
                  options={data.sections.map((s) => ({ value: s.id, label: s.name }))}
                />
              </div>
              <div>
                <Label>Subject</Label>
                <SelectField
                  value={form.subjectId}
                  onChange={(v) => onFieldChange("subjectId", v)}
                  options={data.subjects.map((s) => ({
                    value: s.id,
                    label: `${s.name} (${s.code})`,
                  }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Teacher</Label>
                <SelectField
                  value={form.teacherId}
                  onChange={(v) => onFieldChange("teacherId", v)}
                  options={data.teachers.map((t) => ({
                    value: t.id,
                    label: `${t.name} (${t.staffNo || "Staff"})`,
                  }))}
                />
              </div>
              <div>
                <Label>Day of Week</Label>
                <SelectField
                  value={form.dayOfWeek}
                  onChange={(v) => onFieldChange("dayOfWeek", v as DayOfWeek)}
                  options={DAYS.map((d) => ({ value: d, label: d }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Period</Label>
                <SelectField
                  value={String(form.period)}
                  onChange={(v) => onFieldChange("period", Number(v))}
                  options={PERIODS.map((p) => ({
                    value: String(p.period),
                    label: `Period ${p.period} (${p.start})`,
                  }))}
                />
              </div>
              <div>
                <Label htmlFor="stTime">Start Time</Label>
                <Input
                  id="stTime"
                  value={form.startTime}
                  onChange={(e) => onFieldChange("startTime", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="edTime">End Time</Label>
                <Input
                  id="edTime"
                  value={form.endTime}
                  onChange={(e) => onFieldChange("endTime", e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="roomInput">Room / Location</Label>
              <Input
                id="roomInput"
                placeholder="e.g. Room 101, Science Lab 1, Art Studio"
                value={form.room}
                onChange={(e) => onFieldChange("room", e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="notesInput">Notes / Instructions (Optional)</Label>
              <Input
                id="notesInput"
                placeholder="e.g. Practical session, Bring lab coats"
                value={form.notes}
                onChange={(e) => onFieldChange("notes", e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!!conflictWarning || isCheckingConflict}>
                {isCheckingConflict ? "Checking..." : "Schedule Slot"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Copy Schedule Dialog */}
      <Dialog open={copyDialogOpen} onOpenChange={setCopyDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Duplicate / Copy Schedule</DialogTitle>
            <DialogDescription>
              Copy timetable slots from a previous term to the current active term.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCopySchedule} className="space-y-4">
            <div className="space-y-3 rounded-md border bg-muted/20 p-3">
              <span className="text-xs font-semibold text-muted-foreground uppercase">Source</span>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Source Session</Label>
                  <SelectField
                    value={copyForm.sourceSessionId}
                    onChange={(v) => setCopyForm({ ...copyForm, sourceSessionId: v })}
                    options={data.sessions.map((s) => ({ value: s.id, label: s.name }))}
                  />
                </div>
                <div>
                  <Label>Source Term</Label>
                  <SelectField
                    value={copyForm.sourceTermId}
                    onChange={(v) => setCopyForm({ ...copyForm, sourceTermId: v })}
                    options={data.terms
                      .filter(
                        (t) =>
                          !copyForm.sourceSessionId || t.sessionId === copyForm.sourceSessionId,
                      )
                      .map((t) => ({ value: t.id, label: t.name }))}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-md border bg-muted/20 p-3">
              <span className="text-xs font-semibold text-muted-foreground uppercase">Target</span>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Target Session</Label>
                  <SelectField
                    value={copyForm.targetSessionId}
                    onChange={(v) => setCopyForm({ ...copyForm, targetSessionId: v })}
                    options={data.sessions.map((s) => ({ value: s.id, label: s.name }))}
                  />
                </div>
                <div>
                  <Label>Target Term</Label>
                  <SelectField
                    value={copyForm.targetTermId}
                    onChange={(v) => setCopyForm({ ...copyForm, targetTermId: v })}
                    options={data.terms
                      .filter(
                        (t) =>
                          !copyForm.targetSessionId || t.sessionId === copyForm.targetSessionId,
                      )
                      .map((t) => ({ value: t.id, label: t.name }))}
                  />
                </div>
              </div>
            </div>

            <div>
              <Label>Class Section Scope</Label>
              <SelectField
                value={copyForm.classSectionId}
                onChange={(v) => setCopyForm({ ...copyForm, classSectionId: v })}
                options={[
                  { value: "", label: "All Class Sections" },
                  ...data.sections.map((s) => ({ value: s.id, label: s.name })),
                ]}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCopyDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isCopying}>
                {isCopying ? "Copying..." : "Duplicate Timetable"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
