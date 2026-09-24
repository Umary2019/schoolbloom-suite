import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BookOpen, Check, Download, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import {
  subjectService,
  classService,
  teacherService,
  sessionService,
} from "@/services/schoolService";
import { scoreService } from "@/services/scoreService";
import { PageHeader } from "@/components/app/PageHeader";
import { DataTable, downloadCsv, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import type { Subject } from "@/types";

export const Route = createFileRoute("/_shell/subjects")({
  head: () => ({ meta: [{ title: "Subjects — GISS Portal" }] }),
  component: SubjectsPage,
});

const blankSubject = {
  code: "",
  name: "",
  compulsory: true,
  countsToOverall: true,
  countsToPosition: true,
  classIds: [] as string[],
};

function SubjectsPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole("administrator");
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [form, setForm] = useState(blankSubject);
  const [busy, setBusy] = useState(false);

  const { data, loading, refresh } = useLiveData(() => {
    const subjects = subjectService.getSubjects();
    const classes = classService.getClasses();
    const teachers = teacherService.getTeachers();
    const assignments = teacherService.getAssignments();
    const term = sessionService.currentTerm();
    const submissions = term ? scoreService.getSubmissions({ termId: term.id }) : [];

    const enriched = subjects.map((sub) => {
      const assignedTeachers = teachers.filter((t) =>
        assignments.some((a) => a.subjectId === sub.id && a.teacherId === t.id),
      );
      const subSubs = submissions.filter((s) => s.subjectId === sub.id);
      const submitted = subSubs.filter((s) =>
        ["submitted", "verified", "locked", "published"].includes(s.status),
      ).length;
      const progress = subSubs.length > 0 ? Math.round((submitted / subSubs.length) * 100) : 0;

      return {
        ...sub,
        classesCount: sub.classIds.length,
        teacherNames: assignedTeachers.map((t) => t.name).join(", ") || "None",
        submissionCount: subSubs.length,
        progress,
      };
    });

    return { subjects: enriched, classes };
  });

  const rows = useMemo(() => {
    if (!data?.subjects) return [];
    const term = q.trim().toLowerCase();
    if (!term) return data.subjects;
    return data.subjects.filter(
      (s) =>
        s.name.toLowerCase().includes(term) ||
        s.code.toLowerCase().includes(term) ||
        s.teacherNames.toLowerCase().includes(term),
    );
  }, [data, q]);

  function openCreate() {
    setForm({
      code: "",
      name: "",
      compulsory: true,
      countsToOverall: true,
      countsToPosition: true,
      classIds: data?.classes.map((c) => c.id) || [],
    });
    setCreating(true);
  }

  function openEdit(s: Subject) {
    setForm({
      code: s.code,
      name: s.name,
      compulsory: s.compulsory,
      countsToOverall: s.countsToOverall,
      countsToPosition: s.countsToPosition,
      classIds: [...s.classIds],
    });
    setEditing(s);
  }

  async function handleSave() {
    if (!form.code.trim() || !form.name.trim()) {
      toast.error("Subject code and name are required.");
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await subjectService.updateSubject(editing.id, form);
        toast.success("Subject updated");
        setEditing(null);
      } else {
        await subjectService.createSubject(form);
        toast.success("Subject created");
        setCreating(false);
      }
      refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this subject?")) return;
    await subjectService.deleteSubject(id);
    toast.success("Subject deleted");
    refresh();
  }

  function exportData() {
    const headers = [
      "Code",
      "Name",
      "Compulsory",
      "Counts to Overall",
      "Counts to Position",
      "Teachers",
    ];
    const csvRows = rows.map((s) => [
      s.code,
      s.name,
      s.compulsory ? "Yes" : "No",
      s.countsToOverall ? "Yes" : "No",
      s.countsToPosition ? "Yes" : "No",
      s.teacherNames,
    ]);
    downloadCsv("subjects.csv", toCsv(headers, csvRows));
    toast.success("Subjects exported to CSV");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subjects"
        description="Curriculum subjects, grading relevance, and teacher allocations."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={exportData} disabled={!rows.length}>
              <Download className="mr-2 size-4" /> Export CSV
            </Button>
            {canEdit && (
              <Button onClick={openCreate}>
                <Plus className="mr-2 size-4" /> Add Subject
              </Button>
            )}
          </div>
        }
      />

      <Card className="gap-0 py-0">
        <div className="border-b p-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Search subject code, name, or teacher..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <TableSkeleton />
        ) : (
          <DataTable
            rows={rows}
            rowKey={(r) => r.id}
            empty={<EmptyState title="No subjects found" />}
            columns={[
              {
                header: "Code",
                cell: (r) => <span className="font-mono font-semibold text-sm">{r.code}</span>,
              },
              {
                header: "Subject Name",
                cell: (r) => (
                  <div>
                    <p className="font-medium text-foreground">{r.name}</p>
                    <p className="text-xs text-muted-foreground">Teachers: {r.teacherNames}</p>
                  </div>
                ),
              },
              {
                header: "Type",
                cell: (r) => (
                  <span className="rounded bg-muted px-2 py-0.5 text-xs font-medium">
                    {r.compulsory ? "Compulsory" : "Elective"}
                  </span>
                ),
              },
              {
                header: "Counts to Total",
                cell: (r) =>
                  r.countsToOverall ? (
                    <span className="flex items-center text-xs text-emerald-600 font-medium">
                      <Check className="mr-1 size-3.5" /> Yes
                    </span>
                  ) : (
                    <span className="flex items-center text-xs text-muted-foreground">
                      <X className="mr-1 size-3.5" /> No
                    </span>
                  ),
              },
              {
                header: "Submission Progress",
                cell: (r) => (
                  <div className="w-32 space-y-1">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>{r.progress}%</span>
                      <span>{r.submissionCount} classes</span>
                    </div>
                    <Progress value={r.progress} className="h-1.5" />
                  </div>
                ),
              },
              ...(canEdit
                ? [
                    {
                      header: "Actions",
                      cell: (r: (typeof rows)[number]) => (
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(r)}>
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 text-destructive hover:bg-destructive/10"
                            onClick={() => handleDelete(r.id)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        )}
      </Card>

      <Dialog
        open={creating || !!editing}
        onOpenChange={(o) => (!o ? (setCreating(false), setEditing(null)) : null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Subject" : "Add Subject"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid grid-cols-3 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="s-code">Code</Label>
                <Input
                  id="s-code"
                  placeholder="e.g. MTH"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                />
              </div>
              <div className="col-span-2 grid gap-1.5">
                <Label htmlFor="s-name">Subject Name</Label>
                <Input
                  id="s-name"
                  placeholder="e.g. Mathematics"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="s-comp"
                  checked={form.compulsory}
                  onCheckedChange={(c) => setForm({ ...form, compulsory: !!c })}
                />
                <Label htmlFor="s-comp" className="cursor-pointer">
                  Compulsory subject
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="s-overall"
                  checked={form.countsToOverall}
                  onCheckedChange={(c) => setForm({ ...form, countsToOverall: !!c })}
                />
                <Label htmlFor="s-overall" className="cursor-pointer">
                  Counts toward overall student total
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="s-pos"
                  checked={form.countsToPosition}
                  onCheckedChange={(c) => setForm({ ...form, countsToPosition: !!c })}
                />
                <Label htmlFor="s-pos" className="cursor-pointer">
                  Compute subject rankings and positions
                </Label>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Offered to Classes</Label>
              <div className="grid grid-cols-2 gap-2 border rounded-md p-3">
                {data?.classes.map((cls) => {
                  const checked = form.classIds.includes(cls.id);
                  return (
                    <div key={cls.id} className="flex items-center gap-2">
                      <Checkbox
                        id={`cls-${cls.id}`}
                        checked={checked}
                        onCheckedChange={(c) => {
                          const updated = c
                            ? [...form.classIds, cls.id]
                            : form.classIds.filter((id) => id !== cls.id);
                          setForm({ ...form, classIds: updated });
                        }}
                      />
                      <Label htmlFor={`cls-${cls.id}`} className="cursor-pointer text-xs">
                        {cls.name}
                      </Label>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => (setCreating(false), setEditing(null))}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={busy}>
              {busy ? "Saving..." : "Save Subject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
