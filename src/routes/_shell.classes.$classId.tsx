import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, BookOpen, Calendar, Edit, FileText, GraduationCap, Users } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import {
  classService,
  subjectService,
  teacherService,
  sessionService,
} from "@/services/schoolService";
import { studentService } from "@/services/studentService";
import { attendanceService } from "@/services/attendanceService";
import { resultService } from "@/services/resultService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatCard } from "@/components/app/StatCard";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, InfoRow, SelectField } from "@/components/app/kit";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ordinal } from "@/lib/engine";

export const Route = createFileRoute("/_shell/classes/$classId")({
  head: () => ({ meta: [{ title: "Class Details — GISS Portal" }] }),
  component: ClassDetailPage,
});

function ClassDetailPage() {
  const { classId } = Route.useParams();
  const { hasRole } = useAuth();
  const canEdit = hasRole("administrator");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data, loading, refresh } = useLiveData(() => {
    const section = classService.getSection(classId);
    if (!section) return null;
    const classes = classService.getClasses();
    const klass = classes.find((c) => c.id === section.classId);
    const teachers = teacherService.getTeachers();
    const formMaster = teachers.find((t) => t.id === section.formMasterId);
    const students = studentService.getBySection(classId);
    const subjects = subjectService.getForSection(classId);
    const term = sessionService.currentTerm();
    const assignments = teacherService.getAssignments({ sectionId: classId, termId: term?.id });
    const attendance = attendanceService.getSectionAttendance(classId);
    const results = term ? resultService.getClassResults(classId, term.id) : [];

    const subjectsWithTeachers = subjects.map((sub) => {
      const asg = assignments.find((a) => a.subjectId === sub.id);
      const tch = teachers.find((t) => t.id === asg?.teacherId);
      return {
        ...sub,
        teacherName: tch?.name ?? "Unassigned",
        teacherId: tch?.id,
      };
    });

    return {
      section,
      klass,
      teachers,
      formMaster,
      students,
      subjects: subjectsWithTeachers,
      attendance,
      results,
      term,
    };
  }, [classId]);

  const [form, setForm] = useState({
    name: "",
    arm: "",
    capacity: 40,
    formMasterId: "",
  });

  function openEditDialog() {
    if (!data?.section) return;
    setForm({
      name: data.section.name,
      arm: data.section.arm,
      capacity: data.section.capacity,
      formMasterId: data.section.formMasterId ?? "",
    });
    setEditing(true);
  }

  async function handleSave() {
    if (!data?.section) return;
    setBusy(true);
    try {
      await classService.updateSection(data.section.id, {
        name: form.name.trim(),
        arm: form.arm.trim(),
        capacity: Number(form.capacity) || 40,
        formMasterId: form.formMasterId || undefined,
      });
      toast.success("Class details updated");
      setEditing(false);
      refresh();
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <TableSkeleton />;
  if (!data?.section) {
    return (
      <EmptyState
        title="Class not found"
        description="The requested class arm does not exist."
        action={
          <Button asChild variant="outline">
            <Link to="/classes">Back to classes</Link>
          </Button>
        }
      />
    );
  }

  const { section, klass, formMaster, students, subjects, attendance, results, term } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/classes">
            <ArrowLeft className="mr-1 size-4" /> All Classes
          </Link>
        </Button>
      </div>

      <PageHeader
        title={section.name}
        description={`${klass?.name ?? "Class"} (Level: ${klass?.level ?? "JSS"}) · Arm: ${section.arm}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline">
              <Link to="/results" search={{ classSectionId: section.id }}>
                <FileText className="mr-1.5 size-4" /> Class Results Sheet
              </Link>
            </Button>
            {canEdit && (
              <Button onClick={openEditDialog}>
                <Edit className="mr-1.5 size-4" /> Edit Class
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Enrolled Students"
          value={students.length}
          hint={`Capacity: ${section.capacity}`}
          icon={Users}
        />
        <StatCard
          label="Form Master"
          value={formMaster?.name ?? "Unassigned"}
          icon={GraduationCap}
        />
        <StatCard label="Subjects Offered" value={subjects.length} icon={BookOpen} />
        <StatCard label="Average Attendance" value={`${attendance.percentage}%`} icon={Calendar} />
      </div>

      <Tabs defaultValue="students" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4 max-w-xl">
          <TabsTrigger value="students">Students ({students.length})</TabsTrigger>
          <TabsTrigger value="subjects">Subjects ({subjects.length})</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="results">Results ({results.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="students" className="space-y-4">
          <Card className="gap-0 py-0">
            <CardHeader className="border-b px-4 py-3">
              <CardTitle className="text-base">Enrolled Students</CardTitle>
            </CardHeader>
            <DataTable
              rows={students}
              rowKey={(r) => r.id}
              empty={<EmptyState title="No active students enrolled in this class." />}
              columns={[
                {
                  header: "Student",
                  cell: (r) => (
                    <Link
                      to="/students/$studentId"
                      params={{ studentId: r.id }}
                      className="font-medium text-foreground hover:text-primary hover:underline"
                    >
                      {r.fullName}
                    </Link>
                  ),
                },
                { header: "Admission No", cell: (r) => r.admissionNo },
                { header: "Gender", cell: (r) => r.gender },
                { header: "Guardian", cell: (r) => r.guardian?.name ?? "—" },
                {
                  header: "Guardian Phone",
                  cell: (r) => (
                    <span className="font-mono text-xs">{r.guardian?.phone ?? "—"}</span>
                  ),
                },
                { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
              ]}
            />
          </Card>
        </TabsContent>

        <TabsContent value="subjects" className="space-y-4">
          <Card className="gap-0 py-0">
            <CardHeader className="border-b px-4 py-3">
              <CardTitle className="text-base">Subjects & Assigned Teachers</CardTitle>
            </CardHeader>
            <DataTable
              rows={subjects}
              rowKey={(r) => r.id}
              empty={<EmptyState title="No subjects assigned for this arm." />}
              columns={[
                {
                  header: "Subject",
                  cell: (r) => (
                    <div>
                      <p className="font-medium text-foreground">{r.name}</p>
                      <p className="text-xs text-muted-foreground">{r.code}</p>
                    </div>
                  ),
                },
                {
                  header: "Assigned Teacher",
                  cell: (r) => <span className="font-medium">{r.teacherName}</span>,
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
                  header: "Counts to Position",
                  cell: (r) => (r.countsToPosition ? "Yes" : "No"),
                },
              ]}
            />
          </Card>
        </TabsContent>

        <TabsContent value="attendance" className="space-y-4">
          <Card className="gap-0 py-0">
            <CardHeader className="border-b px-4 py-3">
              <CardTitle className="text-base">Recent Attendance History</CardTitle>
            </CardHeader>
            <DataTable
              rows={attendance.days}
              rowKey={(r) => r.date}
              empty={<EmptyState title="No attendance recorded for this class yet." />}
              columns={[
                { header: "Date", cell: (r) => r.date },
                {
                  header: "Present",
                  cell: (r) => <span className="text-emerald-600 font-semibold">{r.present}</span>,
                },
                {
                  header: "Absent",
                  cell: (r) => <span className="text-red-600 font-semibold">{r.absent}</span>,
                },
                {
                  header: "Late",
                  cell: (r) => <span className="text-amber-600 font-semibold">{r.late}</span>,
                },
                { header: "Total Marked", cell: (r) => r.total },
                {
                  header: "Rate",
                  cell: (r) => <span className="font-semibold">{r.percentage}%</span>,
                },
              ]}
            />
          </Card>
        </TabsContent>

        <TabsContent value="results" className="space-y-4">
          <Card className="gap-0 py-0">
            <CardHeader className="border-b px-4 py-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base">
                Term Results ({term?.name ?? "Current Term"})
              </CardTitle>
              <Button asChild size="sm">
                <Link to="/results" search={{ classSectionId: section.id }}>
                  View Full Results Sheet
                </Link>
              </Button>
            </CardHeader>
            <DataTable
              rows={results}
              rowKey={(r) => r.id}
              empty={<EmptyState title="Results have not been calculated for this class yet." />}
              columns={[
                {
                  header: "Position",
                  cell: (r) => <span className="font-bold">{ordinal(r.position)}</span>,
                },
                {
                  header: "Student",
                  cell: (r) => {
                    const st = students.find((s) => s.id === r.studentId);
                    return <span className="font-medium">{st?.fullName ?? r.studentId}</span>;
                  },
                },
                {
                  header: "Total Score",
                  cell: (r) => <span className="font-semibold font-mono">{r.totalScore}</span>,
                },
                {
                  header: "Average",
                  cell: (r) => <span className="font-mono">{r.average.toFixed(1)}%</span>,
                },
                { header: "Passed / Failed", cell: (r) => `${r.passed} / ${r.failed}` },
                { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
              ]}
            />
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Class Arm</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="c-name">Class Name</Label>
                <Input
                  id="c-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="c-arm">Arm</Label>
                <Input
                  id="c-arm"
                  value={form.arm}
                  onChange={(e) => setForm({ ...form, arm: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="c-cap">Capacity</Label>
                <Input
                  id="c-cap"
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
            <Button variant="outline" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={busy}>
              {busy ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
