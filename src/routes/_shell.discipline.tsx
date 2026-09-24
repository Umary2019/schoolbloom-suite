import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Download, Plus, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { operationsService } from "@/services/operationsService";
import { studentService } from "@/services/studentService";
import { teacherService } from "@/services/schoolService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, SelectField, downloadCsv, fmtDate, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { DisciplineRecord } from "@/types";

export const Route = createFileRoute("/_shell/discipline")({
  head: () => ({ meta: [{ title: "Student Discipline Records — GISS Portal" }] }),
  component: DisciplinePage,
});

const blankDiscipline = {
  studentId: "",
  incidentDate: new Date().toISOString().slice(0, 10),
  infraction: "",
  category: "minor" as DisciplineRecord["category"],
  actionTaken: "",
  reportedByTeacherId: "tch-1",
  status: "open" as DisciplineRecord["status"],
  parentNotified: true,
  notes: "",
};

function DisciplinePage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("administrator", "principal", "form_master", "teacher");

  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(blankDiscipline);

  const { data, loading, refresh } = useLiveData(() => {
    const records = operationsService.getDisciplineRecords();
    const students = studentService.getStudents();
    const teachers = teacherService.getTeachers();
    return { records, students, teachers };
  });

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.records.filter((r) => {
      const matchCat = !categoryFilter || r.category === categoryFilter;
      const matchStat = !statusFilter || r.status === statusFilter;
      return matchCat && matchStat;
    });
  }, [data, categoryFilter, statusFilter]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.studentId) {
      toast.error("Please select a student");
      return;
    }
    if (!form.infraction.trim() || !form.actionTaken.trim()) {
      toast.error("Infraction and action taken are required");
      return;
    }

    operationsService.createDisciplineRecord(form);
    toast.success("Discipline incident logged");
    setDialogOpen(false);
    setForm(blankDiscipline);
    refresh();
  }

  function handleResolve(id: string) {
    operationsService.updateDisciplineRecord(id, { status: "resolved" });
    toast.success("Discipline record marked as resolved");
    refresh();
  }

  function exportCsv() {
    if (!data) return;
    const headers = [
      "Date",
      "Student",
      "Category",
      "Infraction",
      "Action Taken",
      "Status",
      "Parent Notified",
    ];
    const rows = filtered.map((r) => {
      const st = data.students.find((s) => s.id === r.studentId);
      return [
        r.incidentDate,
        st ? `${st.firstName} ${st.lastName} (${st.admissionNo})` : r.studentId,
        r.category,
        r.infraction,
        r.actionTaken,
        r.status,
        r.parentNotified ? "Yes" : "No",
      ];
    });
    downloadCsv("discipline-records.csv", toCsv(headers, rows));
    toast.success("Discipline records exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Student Discipline" description="Loading records…" />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Discipline & Conduct"
        description="Log student behavioral infractions, disciplinary actions taken, and parental notifications."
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
                    ...blankDiscipline,
                    studentId: data.students[0]?.id ?? "",
                    reportedByTeacherId: data.teachers[0]?.id ?? "tch-1",
                  });
                  setDialogOpen(true);
                }}
              >
                <Plus className="mr-1.5 size-4" /> Log Infraction
              </Button>
            ) : null}
          </div>
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <SelectField
              value={categoryFilter}
              onChange={setCategoryFilter}
              allLabel="All Infraction Severities"
              options={[
                { value: "minor", label: "Minor" },
                { value: "moderate", label: "Moderate" },
                { value: "severe", label: "Severe" },
              ]}
            />
            <SelectField
              value={statusFilter}
              onChange={setStatusFilter}
              allLabel="All Resolution Statuses"
              options={[
                { value: "open", label: "Open / Pending" },
                { value: "resolved", label: "Resolved" },
                { value: "appealed", label: "Appealed" },
              ]}
            />
            <div className="flex items-center text-xs text-muted-foreground">
              Total Logged Incidents: {filtered.length}
            </div>
          </div>

          <DataTable
            rows={filtered}
            rowKey={(r) => r.id}
            empty={
              <EmptyState
                icon={<ShieldAlert className="size-10" />}
                title="No disciplinary incidents found"
                description="All students currently exhibit clean conduct records."
              />
            }
            columns={[
              {
                header: "Date",
                cell: (r) => <span className="font-mono text-xs">{fmtDate(r.incidentDate)}</span>,
              },
              {
                header: "Student",
                cell: (r) => {
                  const st = data.students.find((s) => s.id === r.studentId);
                  return st ? (
                    <div>
                      <div className="font-medium text-foreground">
                        {st.firstName} {st.lastName}
                      </div>
                      <div className="text-[11px] text-muted-foreground">{st.admissionNo}</div>
                    </div>
                  ) : (
                    r.studentId
                  );
                },
              },
              {
                header: "Severity",
                cell: (r) => (
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-semibold capitalize ${
                      r.category === "severe"
                        ? "bg-destructive/15 text-destructive"
                        : r.category === "moderate"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-blue-100 text-blue-800"
                    }`}
                  >
                    {r.category}
                  </span>
                ),
              },
              {
                header: "Infraction & Action Taken",
                cell: (r) => (
                  <div className="space-y-1">
                    <div className="font-medium text-foreground">{r.infraction}</div>
                    <div className="text-xs text-muted-foreground">Action: {r.actionTaken}</div>
                  </div>
                ),
              },
              {
                header: "Guardian",
                cell: (r) =>
                  r.parentNotified ? (
                    <span className="text-xs font-medium text-emerald-700">✓ Notified</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Pending</span>
                  ),
              },
              {
                header: "Status",
                cell: (r) => <StatusBadge status={r.status} />,
              },
              {
                header: "Action",
                cell: (r) =>
                  canManage && r.status === "open" ? (
                    <Button size="xs" variant="outline" onClick={() => handleResolve(r.id)}>
                      <CheckCircle2 className="mr-1 size-3 text-emerald-600" /> Resolve
                    </Button>
                  ) : null,
              },
            ]}
          />
        </CardContent>
      </Card>

      {/* Log Infraction Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Log Disciplinary Infraction</DialogTitle>
            <DialogDescription>
              Record student misconduct, severity level, punitive action, and guardian contact
              status.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Student</Label>
                <SelectField
                  value={form.studentId}
                  onChange={(v) => setForm({ ...form, studentId: v })}
                  options={data.students.map((s) => ({
                    value: s.id,
                    label: `${s.firstName} ${s.lastName} (${s.admissionNo})`,
                  }))}
                />
              </div>
              <div>
                <Label htmlFor="incDate">Incident Date</Label>
                <Input
                  id="incDate"
                  type="date"
                  value={form.incidentDate}
                  onChange={(e) => setForm({ ...form, incidentDate: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Severity Category</Label>
                <SelectField
                  value={form.category}
                  onChange={(v) =>
                    setForm({ ...form, category: v as DisciplineRecord["category"] })
                  }
                  options={[
                    { value: "minor", label: "Minor (Late, Uniform)" },
                    { value: "moderate", label: "Moderate (Truancy, Disturbance)" },
                    { value: "severe", label: "Severe (Bullying, Theft, Altercation)" },
                  ]}
                />
              </div>
              <div>
                <Label>Reported By</Label>
                <SelectField
                  value={form.reportedByTeacherId}
                  onChange={(v) => setForm({ ...form, reportedByTeacherId: v })}
                  options={data.teachers.map((t) => ({ value: t.id, label: t.name }))}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="infr">Specific Infraction Description *</Label>
              <Input
                id="infr"
                required
                placeholder="e.g. Unexcused absence from Morning Assembly"
                value={form.infraction}
                onChange={(e) => setForm({ ...form, infraction: e.target.value })}
              />
            </div>

            <div>
              <Label htmlFor="act">Action Taken *</Label>
              <Input
                id="act"
                required
                placeholder="e.g. Detention 1 hour, apology letter, suspension"
                value={form.actionTaken}
                onChange={(e) => setForm({ ...form, actionTaken: e.target.value })}
              />
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="parentNot"
                checked={form.parentNotified}
                onCheckedChange={(c) => setForm({ ...form, parentNotified: Boolean(c) })}
              />
              <Label htmlFor="parentNot" className="text-xs cursor-pointer">
                Parent / Guardian has been formally contacted
              </Label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Log Infraction</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
