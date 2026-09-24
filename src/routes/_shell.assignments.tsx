import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import {
  teacherService,
  subjectService,
  classService,
  sessionService,
} from "@/services/schoolService";
import { auditService } from "@/services/auditService";
import { PageHeader } from "@/components/app/PageHeader";
import { DataTable, downloadCsv, SelectField, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_shell/assignments")({
  head: () => ({ meta: [{ title: "Teacher Assignments — GISS Portal" }] }),
  component: AssignmentsPage,
});

function AssignmentsPage() {
  const { user, hasRole } = useAuth();
  const canEdit = hasRole("administrator");
  const [filterTeacher, setFilterTeacher] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterTerm, setFilterTerm] = useState("");
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    teacherId: "",
    subjectId: "",
    classSectionId: "",
    termId: "",
  });

  const { data, loading, refresh } = useLiveData(() => {
    const assignments = teacherService.getAssignments();
    const teachers = teacherService.getTeachers();
    const subjects = subjectService.getSubjects();
    const sections = classService.getSections();
    const terms = sessionService.getTerms();
    const currentTerm = sessionService.currentTerm();

    const enriched = assignments.map((a) => {
      const teacher = teachers.find((t) => t.id === a.teacherId);
      const subject = subjects.find((s) => s.id === a.subjectId);
      const section = sections.find((s) => s.id === a.classSectionId);
      const term = terms.find((t) => t.id === a.termId);

      return {
        ...a,
        teacherName: teacher?.name ?? "Unknown Teacher",
        staffNo: teacher?.staffNo ?? "—",
        subjectName: subject?.name ?? "Unknown Subject",
        subjectCode: subject?.code ?? "—",
        sectionName: section?.name ?? "Unknown Section",
        termName: term?.name ?? "Unknown Term",
      };
    });

    return {
      assignments: enriched,
      teachers,
      subjects,
      sections,
      terms,
      currentTermId: currentTerm?.id,
    };
  });

  const rows = useMemo(() => {
    if (!data?.assignments) return [];
    return data.assignments.filter((a) => {
      const matchT = !filterTeacher || a.teacherId === filterTeacher;
      const matchC = !filterClass || a.classSectionId === filterClass;
      const matchS = !filterSubject || a.subjectId === filterSubject;
      const matchTerm = !filterTerm || a.termId === filterTerm;
      return matchT && matchC && matchS && matchTerm;
    });
  }, [data, filterTeacher, filterClass, filterSubject, filterTerm]);

  function openCreateDialog() {
    setForm({
      teacherId: data?.teachers[0]?.id || "",
      subjectId: data?.subjects[0]?.id || "",
      classSectionId: data?.sections[0]?.id || "",
      termId: data?.currentTermId || data?.terms[0]?.id || "",
    });
    setCreating(true);
  }

  async function handleAssign() {
    if (!form.teacherId || !form.subjectId || !form.classSectionId || !form.termId) {
      toast.error("All assignment fields are required.");
      return;
    }
    setBusy(true);
    try {
      await teacherService.assign(form);
      const tch = data?.teachers.find((t) => t.id === form.teacherId);
      const sub = data?.subjects.find((s) => s.id === form.subjectId);
      const sec = data?.sections.find((s) => s.id === form.classSectionId);
      auditService.record({
        userId: user!.id,
        userName: user!.name,
        action: "Teacher Assignment Created",
        entity: "TeacherAssignment",
        description: `Assigned ${tch?.name} to teach ${sub?.name} for ${sec?.name}`,
      });
      toast.success("Teacher assigned successfully");
      setCreating(false);
      refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleUnassign(id: string) {
    if (!confirm("Remove this teacher assignment?")) return;
    await teacherService.unassign(id);
    auditService.record({
      userId: user!.id,
      userName: user!.name,
      action: "Teacher Assignment Removed",
      entity: "TeacherAssignment",
      description: `Removed teacher assignment (${id})`,
    });
    toast.success("Assignment removed");
    refresh();
  }

  function exportData() {
    const headers = ["Teacher", "Staff No", "Subject", "Class Section", "Term"];
    const csvRows = rows.map((r) => [
      r.teacherName,
      r.staffNo,
      r.subjectName,
      r.sectionName,
      r.termName,
    ]);
    downloadCsv("teacher_assignments.csv", toCsv(headers, csvRows));
    toast.success("Assignments exported to CSV");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Assignments"
        description="Allocate subject teachers to class arms per academic term."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={exportData} disabled={!rows.length}>
              <Download className="mr-2 size-4" /> Export CSV
            </Button>
            {canEdit && (
              <Button onClick={openCreateDialog}>
                <Plus className="mr-2 size-4" /> New Assignment
              </Button>
            )}
          </div>
        }
      />

      <Card className="gap-0 py-0">
        <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-4">
          <SelectField
            value={filterTeacher}
            onChange={setFilterTeacher}
            allLabel="All teachers"
            options={(data?.teachers ?? []).map((t) => ({ value: t.id, label: t.name }))}
          />
          <SelectField
            value={filterClass}
            onChange={setFilterClass}
            allLabel="All classes"
            options={(data?.sections ?? []).map((s) => ({ value: s.id, label: s.name }))}
          />
          <SelectField
            value={filterSubject}
            onChange={setFilterSubject}
            allLabel="All subjects"
            options={(data?.subjects ?? []).map((s) => ({
              value: s.id,
              label: `${s.name} (${s.code})`,
            }))}
          />
          <SelectField
            value={filterTerm}
            onChange={setFilterTerm}
            allLabel="All terms"
            options={(data?.terms ?? []).map((t) => ({ value: t.id, label: t.name }))}
          />
        </div>

        {loading ? (
          <TableSkeleton />
        ) : (
          <DataTable
            rows={rows}
            rowKey={(r) => r.id}
            empty={
              <EmptyState
                title="No assignments found"
                description="Adjust your filters or add a new assignment."
              />
            }
            columns={[
              {
                header: "Teacher",
                cell: (r) => (
                  <div>
                    <p className="font-medium text-foreground">{r.teacherName}</p>
                    <p className="text-xs text-muted-foreground">{r.staffNo}</p>
                  </div>
                ),
              },
              {
                header: "Subject",
                cell: (r) => (
                  <div>
                    <p className="font-medium">{r.subjectName}</p>
                    <p className="text-xs text-muted-foreground font-mono">{r.subjectCode}</p>
                  </div>
                ),
              },
              {
                header: "Class Arm",
                cell: (r) => <span className="font-semibold text-sm">{r.sectionName}</span>,
              },
              {
                header: "Academic Term",
                cell: (r) => (
                  <span className="rounded bg-muted px-2 py-0.5 text-xs font-medium">
                    {r.termName}
                  </span>
                ),
              },
              ...(canEdit
                ? [
                    {
                      header: "Action",
                      cell: (r: (typeof rows)[number]) => (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 text-destructive hover:bg-destructive/10"
                          onClick={() => handleUnassign(r.id)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        )}
      </Card>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Subject Teacher</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label>Teacher</Label>
              <SelectField
                value={form.teacherId}
                onChange={(v) => setForm({ ...form, teacherId: v })}
                options={(data?.teachers ?? []).map((t) => ({
                  value: t.id,
                  label: `${t.name} (${t.staffNo})`,
                }))}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Subject</Label>
              <SelectField
                value={form.subjectId}
                onChange={(v) => setForm({ ...form, subjectId: v })}
                options={(data?.subjects ?? []).map((s) => ({
                  value: s.id,
                  label: `${s.name} (${s.code})`,
                }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Class Arm</Label>
                <SelectField
                  value={form.classSectionId}
                  onChange={(v) => setForm({ ...form, classSectionId: v })}
                  options={(data?.sections ?? []).map((s) => ({ value: s.id, label: s.name }))}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Term</Label>
                <SelectField
                  value={form.termId}
                  onChange={(v) => setForm({ ...form, termId: v })}
                  options={(data?.terms ?? []).map((t) => ({ value: t.id, label: t.name }))}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreating(false)}>
              Cancel
            </Button>
            <Button onClick={handleAssign} disabled={busy}>
              {busy ? "Assigning..." : "Confirm Assignment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
