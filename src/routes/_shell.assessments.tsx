import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowDown, ArrowUp, Edit, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { assessmentService } from "@/services/assessmentService";
import { PageHeader } from "@/components/app/PageHeader";
import { DataTable } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import type { AssessmentComponent } from "@/types";

export const Route = createFileRoute("/_shell/assessments")({
  head: () => ({ meta: [{ title: "Assessment Schemes — GISS Portal" }] }),
  component: AssessmentSchemesPage,
});

function AssessmentSchemesPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole("administrator", "exam_officer");
  const [addingComponent, setAddingComponent] = useState(false);
  const [editingComponent, setEditingComponent] = useState<AssessmentComponent | null>(null);
  const [form, setForm] = useState({
    name: "",
    shortName: "",
    maxScore: 10,
    isExam: false,
  });
  const [busy, setBusy] = useState(false);

  const { data, loading, refresh } = useLiveData(() => {
    const scheme = assessmentService.activeScheme();
    const components = assessmentService.getComponents(scheme?.id);
    const total = assessmentService.totalFor(scheme?.id);
    return { scheme, components, total };
  });

  function openAdd() {
    setForm({
      name: "",
      shortName: "",
      maxScore: 10,
      isExam: false,
    });
    setAddingComponent(true);
  }

  function openEdit(c: AssessmentComponent) {
    setForm({
      name: c.name,
      shortName: c.shortName,
      maxScore: c.maxScore,
      isExam: c.isExam,
    });
    setEditingComponent(c);
  }

  async function handleSaveComponent() {
    if (!form.name.trim() || !form.shortName.trim() || !data?.scheme) return;
    setBusy(true);
    try {
      if (editingComponent) {
        await assessmentService.updateComponent(editingComponent.id, {
          name: form.name.trim(),
          shortName: form.shortName.trim(),
          maxScore: Number(form.maxScore) || 0,
          isExam: form.isExam,
        });
        toast.success("Component updated");
        setEditingComponent(null);
      } else {
        await assessmentService.addComponent({
          schemeId: data.scheme.id,
          name: form.name.trim(),
          shortName: form.shortName.trim(),
          maxScore: Number(form.maxScore) || 0,
          order: data.components.length + 1,
          isExam: form.isExam,
        });
        toast.success("Component added to assessment scheme");
        setAddingComponent(false);
      }
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save component");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this assessment component?")) return;
    try {
      await assessmentService.deleteComponent(id);
      toast.success("Component deleted");
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete component");
    }
  }

  async function handleReorder(id: string, dir: "up" | "down") {
    try {
      await assessmentService.reorder(id, dir);
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reorder component");
    }
  }

  const isExact100 = data?.total === 100;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assessment Schemes"
        description="Configure continuous assessments, term exams, and total marks distribution."
        actions={
          canEdit && (
            <Button onClick={openAdd}>
              <Plus className="mr-2 size-4" /> Add Component
            </Button>
          )
        }
      />

      {loading ? (
        <TableSkeleton />
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader className="border-b">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    {data?.scheme?.name ?? "Standard Assessment Scheme"}
                  </CardTitle>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {data?.scheme?.description ??
                      "Two CAs, an assignment and terminal examination."}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded px-3 py-1 text-sm font-bold border ${
                      isExact100
                        ? "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-200"
                        : "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-200"
                    }`}
                  >
                    Total Max Marks: {data?.total ?? 0} / 100
                  </span>
                </div>
              </div>
            </CardHeader>

            <DataTable
              rows={data?.components ?? []}
              rowKey={(r) => r.id}
              empty={<EmptyState title="No assessment components found" />}
              columns={[
                {
                  header: "Order",
                  cell: (r: AssessmentComponent) => (
                    <div className="flex items-center gap-1">
                      <span className="font-mono text-xs w-4">{r.order}</span>
                      {canEdit && (
                        <div className="flex flex-col">
                          <button
                            type="button"
                            onClick={() => handleReorder(r.id, "up")}
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <ArrowUp className="size-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReorder(r.id, "down")}
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <ArrowDown className="size-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  ),
                },
                {
                  header: "Component Name",
                  cell: (r) => (
                    <div>
                      <p className="font-medium text-foreground">{r.name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{r.shortName}</p>
                    </div>
                  ),
                },
                {
                  header: "Category",
                  cell: (r) => (
                    <span className="rounded bg-muted px-2 py-0.5 text-xs font-medium">
                      {r.isExam ? "Terminal Examination" : "Continuous Assessment (CA)"}
                    </span>
                  ),
                },
                {
                  header: "Maximum Score",
                  cell: (r) => (
                    <span className="font-mono font-bold text-sm">{r.maxScore} marks</span>
                  ),
                },
                ...(canEdit
                  ? [
                      {
                        header: "Actions",
                        cell: (r: AssessmentComponent) => (
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8"
                              onClick={() => openEdit(r)}
                            >
                              <Edit className="size-4" />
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
          </Card>
        </div>
      )}

      <Dialog
        open={addingComponent || !!editingComponent}
        onOpenChange={(o) => (!o ? (setAddingComponent(false), setEditingComponent(null)) : null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingComponent ? "Edit Component" : "Add Assessment Component"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="c-name">Component Name</Label>
              <Input
                id="c-name"
                placeholder="e.g. CA 1, Midterm Quiz, Examination"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="c-short">Short Label</Label>
                <Input
                  id="c-short"
                  placeholder="e.g. CA1, EXAM"
                  value={form.shortName}
                  onChange={(e) => setForm({ ...form, shortName: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="c-max">Maximum Marks</Label>
                <Input
                  id="c-max"
                  type="number"
                  value={form.maxScore}
                  onChange={(e) => setForm({ ...form, maxScore: Number(e.target.value) || 0 })}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="c-isexam"
                checked={form.isExam}
                onCheckedChange={(c) => setForm({ ...form, isExam: !!c })}
              />
              <Label htmlFor="c-isexam" className="cursor-pointer">
                Is Terminal Examination
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => (setAddingComponent(false), setEditingComponent(null))}
            >
              Cancel
            </Button>
            <Button onClick={handleSaveComponent} disabled={busy}>
              {busy ? "Saving..." : "Save Component"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
