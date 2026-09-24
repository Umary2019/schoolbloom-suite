import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, School, Users, GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { classService, teacherService } from "@/services/schoolService";
import { studentService } from "@/services/studentService";
import { attendanceService } from "@/services/attendanceService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatCard } from "@/components/app/StatCard";
import { DataTable, SelectField } from "@/components/app/kit";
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

export const Route = createFileRoute("/_shell/classes/")({
  head: () => ({ meta: [{ title: "Classes & Arms — GISS Portal" }] }),
  component: ClassesPage,
});

function ClassesPage() {
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const canEdit = hasRole("administrator");
  const [creatingArm, setCreatingArm] = useState(false);
  const [form, setForm] = useState({
    classId: "",
    name: "",
    arm: "",
    capacity: 40,
    formMasterId: "",
  });
  const [busy, setBusy] = useState(false);

  const { data, loading, refresh } = useLiveData(() => {
    const classes = classService.getClasses();
    const sections = classService.getSections();
    const teachers = teacherService.getTeachers();
    const students = studentService.getStudents();

    const sectionsWithMeta = sections.map((sec) => {
      const klass = classes.find((c) => c.id === sec.classId);
      const enrolled = students.filter(
        (s) => s.classSectionId === sec.id && s.status === "active",
      ).length;
      const formMaster = teachers.find((t) => t.id === sec.formMasterId);
      const att = attendanceService.getSectionAttendance(sec.id);

      return {
        ...sec,
        className: klass?.name ?? "—",
        level: klass?.level ?? "JSS",
        enrolled,
        formMasterName: formMaster?.name ?? "Not assigned",
        attendancePercentage: att.percentage,
      };
    });

    return { classes, sections: sectionsWithMeta, teachers };
  });

  async function handleCreateArm() {
    if (!form.classId || !form.name.trim() || !form.arm.trim()) {
      toast.error("Please fill in all required fields.");
      return;
    }
    setBusy(true);
    try {
      await classService.createSection({
        classId: form.classId,
        name: form.name.trim(),
        arm: form.arm.trim(),
        capacity: Number(form.capacity) || 40,
        formMasterId: form.formMasterId || undefined,
      });
      toast.success("Class arm created");
      setCreatingArm(false);
      refresh();
    } finally {
      setBusy(false);
    }
  }

  const totalStudents = data?.sections.reduce((acc, s) => acc + s.enrolled, 0) ?? 0;
  const totalCapacity = data?.sections.reduce((acc, s) => acc + s.capacity, 0) ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Classes & Arms"
        description="Academic class arms, form masters, and capacity overview."
        actions={
          canEdit && (
            <Button onClick={() => setCreatingArm(true)}>
              <Plus className="mr-2 size-4" /> Add Class Arm
            </Button>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Class Levels" value={data?.classes.length ?? 0} icon={School} />
        <StatCard
          label="Total Class Arms"
          value={data?.sections.length ?? 0}
          icon={GraduationCap}
        />
        <StatCard
          label="Enrolled Students"
          value={totalStudents}
          hint={`Capacity: ${totalCapacity}`}
          icon={Users}
        />
        <StatCard
          label="Average Utilization"
          value={totalCapacity > 0 ? `${Math.round((totalStudents / totalCapacity) * 100)}%` : "0%"}
          icon={Users}
        />
      </div>

      <Card className="gap-0 py-0">
        <CardHeader className="border-b px-4 py-3">
          <CardTitle className="text-base">All Class Arms</CardTitle>
        </CardHeader>
        {loading ? (
          <TableSkeleton />
        ) : (
          <DataTable
            rows={data?.sections ?? []}
            rowKey={(r) => r.id}
            onRowClick={(r) => navigate({ to: "/classes/$classId", params: { classId: r.id } })}
            empty={<EmptyState title="No class arms found" />}
            columns={[
              {
                header: "Class Arm",
                cell: (r) => (
                  <div>
                    <p className="font-semibold text-foreground">{r.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.className} · Level: {r.level}
                    </p>
                  </div>
                ),
              },
              { header: "Arm", cell: (r) => <span className="font-mono text-xs">{r.arm}</span> },
              {
                header: "Form Master",
                cell: (r) => <span className="text-sm">{r.formMasterName}</span>,
              },
              {
                header: "Enrollment",
                cell: (r) => (
                  <span className="text-sm">
                    <span className="font-semibold">{r.enrolled}</span> / {r.capacity}
                  </span>
                ),
              },
              {
                header: "Attendance",
                cell: (r) => (
                  <span className="rounded bg-muted px-2 py-0.5 text-xs font-semibold">
                    {r.attendancePercentage}%
                  </span>
                ),
              },
              {
                header: "Action",
                cell: (r) => (
                  <Button asChild variant="outline" size="sm">
                    <Link to="/classes/$classId" params={{ classId: r.id }}>
                      View Details
                    </Link>
                  </Button>
                ),
              },
            ]}
          />
        )}
      </Card>

      <Dialog open={creatingArm} onOpenChange={setCreatingArm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Class Arm</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label>Class Level</Label>
              <SelectField
                value={form.classId}
                onChange={(v) => {
                  const sel = data?.classes.find((c) => c.id === v);
                  setForm((f) => ({
                    ...f,
                    classId: v,
                    name: sel ? `${sel.name}${f.arm}` : f.name,
                  }));
                }}
                options={(data?.classes ?? []).map((c) => ({
                  value: c.id,
                  label: `${c.name} (${c.level})`,
                }))}
                placeholder="Select Level..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="arm-code">Arm / Code</Label>
                <Input
                  id="arm-code"
                  placeholder="e.g. A, B, Science"
                  value={form.arm}
                  onChange={(e) => {
                    const armVal = e.target.value;
                    const sel = data?.classes.find((c) => c.id === form.classId);
                    setForm((f) => ({
                      ...f,
                      arm: armVal,
                      name: sel ? `${sel.name}${armVal}` : f.name,
                    }));
                  }}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="arm-name">Full Arm Name</Label>
                <Input
                  id="arm-name"
                  placeholder="e.g. JSS 1A"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="arm-cap">Capacity</Label>
                <Input
                  id="arm-cap"
                  type="number"
                  value={form.capacity}
                  onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Form Master</Label>
                <SelectField
                  value={form.formMasterId}
                  onChange={(v) => setForm({ ...form, formMasterId: v })}
                  options={(data?.teachers ?? []).map((t) => ({ value: t.id, label: t.name }))}
                  allLabel="No Form Master"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreatingArm(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateArm} disabled={busy}>
              {busy ? "Saving..." : "Create Arm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
