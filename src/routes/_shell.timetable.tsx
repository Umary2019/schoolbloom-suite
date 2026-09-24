import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AlertTriangle, Calendar, Clock, Download, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { timetableService } from "@/services/timetableService";
import { classService, subjectService, teacherService } from "@/services/schoolService";
import { PageHeader } from "@/components/app/PageHeader";
import { SelectField, downloadCsv, toCsv } from "@/components/app/kit";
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
import type { DayOfWeek, TimetableSlot } from "@/types";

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
  { period: 5, start: "11:45", end: "12:30" },
  { period: 6, start: "12:30", end: "13:15" },
];

const blankSlot = {
  classSectionId: "sec-jss1a",
  subjectId: "sub-mth",
  teacherId: "tch-1",
  dayOfWeek: "Monday" as DayOfWeek,
  period: 1,
  startTime: "08:00",
  endTime: "08:45",
  room: "Room 101",
};

function TimetablePage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("administrator", "principal");

  const [viewMode, setViewMode] = useState<"section" | "teacher" | "room">("section");
  const [selectedSectionId, setSelectedSectionId] = useState("sec-jss1a");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [selectedRoom, setSelectedRoom] = useState("");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(blankSlot);
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);

  const { data, loading, refresh } = useLiveData(() => {
    const slots = timetableService.getSlots();
    const sections = classService.getSections();
    const subjects = subjectService.getSubjects();
    const teachers = teacherService.getTeachers();
    return { slots, sections, subjects, teachers };
  });

  // Extract unique rooms
  const allRooms = useMemo(() => {
    if (!data) return [];
    return Array.from(new Set(data.slots.map((s) => s.room).filter(Boolean))).sort();
  }, [data]);

  // Filter slots by active view mode
  const displayedSlots = useMemo(() => {
    if (!data) return [];
    return data.slots.filter((s) => {
      if (viewMode === "section") return s.classSectionId === selectedSectionId;
      if (viewMode === "teacher") return !selectedTeacherId || s.teacherId === selectedTeacherId;
      if (viewMode === "room") return !selectedRoom || s.room === selectedRoom;
      return true;
    });
  }, [data, viewMode, selectedSectionId, selectedTeacherId, selectedRoom]);

  // Real-time conflict check on form changes
  function onFieldChange<K extends keyof typeof blankSlot>(field: K, val: (typeof blankSlot)[K]) {
    const next = { ...form, [field]: val };
    if (field === "period") {
      const pInfo = PERIODS.find((p) => p.period === val);
      if (pInfo) {
        next.startTime = pInfo.start;
        next.endTime = pInfo.end;
      }
    }
    setForm(next);

    const conflicts = timetableService.findConflicts(next);
    if (conflicts.length > 0) {
      setConflictWarning(conflicts.map((c) => c.message).join(" "));
    } else {
      setConflictWarning(null);
    }
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const result = timetableService.createSlot(form);
    if (!result.success) {
      toast.error(result.error ?? "Failed to save timetable slot.");
      return;
    }
    toast.success("Timetable slot scheduled successfully");
    setDialogOpen(false);
    setForm(blankSlot);
    setConflictWarning(null);
    refresh();
  }

  function handleDelete(id: string) {
    timetableService.deleteSlot(id);
    toast.success("Timetable slot removed");
    refresh();
  }

  function exportCsv() {
    if (!data) return;
    const headers = ["Day", "Period", "Time", "Class Section", "Subject", "Teacher", "Room"];
    const rows = displayedSlots.map((s) => [
      s.dayOfWeek,
      `Period ${s.period}`,
      `${s.startTime} - ${s.endTime}`,
      data.sections.find((sec) => sec.id === s.classSectionId)?.name ?? s.classSectionId,
      data.subjects.find((sub) => sub.id === s.subjectId)?.name ?? s.subjectId,
      data.teachers.find((t) => t.id === s.teacherId)?.name ?? s.teacherId,
      s.room,
    ]);
    downloadCsv("school-timetable.csv", toCsv(headers, rows));
    toast.success("Timetable exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Timetable Management" description="Loading timetable grid…" />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timetable Management"
        description="Master class, teacher, and room schedules with automated collision detection."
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
                    ...blankSlot,
                    classSectionId: selectedSectionId || "sec-jss1a",
                    teacherId: data.teachers[0]?.id || "tch-1",
                  });
                  setConflictWarning(null);
                  setDialogOpen(true);
                }}
              >
                <Plus className="mr-1.5 size-4" /> Add Period Slot
              </Button>
            ) : null}
          </div>
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                View Schedule By:
              </span>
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
            </div>

            <div className="flex items-center gap-2">
              {viewMode === "section" ? (
                <SelectField
                  value={selectedSectionId}
                  onChange={setSelectedSectionId}
                  options={data.sections.map((s) => ({ value: s.id, label: s.name }))}
                  className="w-52"
                />
              ) : viewMode === "teacher" ? (
                <SelectField
                  value={selectedTeacherId}
                  onChange={setSelectedTeacherId}
                  options={data.teachers.map((t) => ({ value: t.id, label: t.name }))}
                  className="w-56"
                />
              ) : (
                <SelectField
                  value={selectedRoom}
                  onChange={setSelectedRoom}
                  options={allRooms.map((r) => ({ value: r, label: r }))}
                  className="w-52"
                />
              )}
            </div>
          </div>

          {/* Timetable Grid */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b bg-muted/60 text-left font-medium">
                  <th className="w-24 p-2 text-muted-foreground">Period / Time</th>
                  {DAYS.map((day) => (
                    <th key={day} className="min-w-[140px] p-2 font-semibold text-foreground">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {PERIODS.map((p) => (
                  <tr key={p.period} className="hover:bg-muted/20">
                    <td className="bg-muted/30 p-2 font-mono font-medium text-muted-foreground">
                      <div>Period {p.period}</div>
                      <div className="text-[10px]">
                        {p.start}–{p.end}
                      </div>
                    </td>
                    {DAYS.map((day) => {
                      const slot = displayedSlots.find(
                        (s) => s.dayOfWeek === day && s.period === p.period,
                      );
                      if (!slot) {
                        return (
                          <td key={day} className="p-2 text-muted-foreground/40">
                            —
                          </td>
                        );
                      }
                      const subName = data.subjects.find((sub) => sub.id === slot.subjectId)?.name;
                      const tchName = data.teachers.find((t) => t.id === slot.teacherId)?.name;
                      const secName = data.sections.find((s) => s.id === slot.classSectionId)?.name;

                      return (
                        <td key={day} className="p-1.5 align-top">
                          <div className="group relative rounded-md border border-primary/20 bg-primary/5 p-2 transition-colors hover:border-primary/40 hover:bg-primary/10">
                            <div className="font-semibold text-foreground">{subName}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {viewMode === "section" ? tchName : secName}
                            </div>
                            <div className="mt-1 flex items-center justify-between text-[10px] text-muted-foreground">
                              <span className="rounded bg-muted px-1 py-0.5 font-mono">
                                {slot.room}
                              </span>
                              {canManage ? (
                                <button
                                  type="button"
                                  onClick={() => handleDelete(slot.id)}
                                  className="text-destructive opacity-0 transition-opacity group-hover:opacity-100 hover:underline"
                                  aria-label="Remove slot"
                                >
                                  <Trash2 className="size-3" />
                                </button>
                              ) : null}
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

          {displayedSlots.length === 0 ? (
            <EmptyState
              icon={<Calendar className="size-10" />}
              title="No periods scheduled"
              description="Click 'Add Period Slot' above to schedule lessons for this view."
            />
          ) : null}
        </CardContent>
      </Card>

      {/* Add Slot Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Schedule Timetable Period Slot</DialogTitle>
            <DialogDescription>
              Assign subject, teacher, day, and room. The system will prevent scheduling collisions.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            {conflictWarning ? (
              <Alert variant="destructive">
                <AlertTriangle className="size-4" />
                <AlertTitle>Scheduling Conflict Detected</AlertTitle>
                <AlertDescription className="text-xs">{conflictWarning}</AlertDescription>
              </Alert>
            ) : null}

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
                  options={data.subjects.map((s) => ({ value: s.id, label: s.name }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Teacher</Label>
                <SelectField
                  value={form.teacherId}
                  onChange={(v) => onFieldChange("teacherId", v)}
                  options={data.teachers.map((t) => ({ value: t.id, label: t.name }))}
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
              <Label htmlFor="room">Room / Laboratory</Label>
              <Input
                id="room"
                placeholder="e.g. Room 101, Science Lab 1"
                value={form.room}
                onChange={(e) => onFieldChange("room", e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!!conflictWarning}>
                Schedule Slot
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
