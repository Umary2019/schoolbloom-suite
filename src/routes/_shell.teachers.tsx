import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BookOpen, Download, Mail, Phone, Plus, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { teacherService, subjectService, classService } from "@/services/schoolService";
import { auditService } from "@/services/auditService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, downloadCsv, SelectField, toCsv } from "@/components/app/kit";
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
import type { Gender, Teacher } from "@/types";

export const Route = createFileRoute("/_shell/teachers")({
  head: () => ({ meta: [{ title: "Teachers — GISS Portal" }] }),
  component: TeachersPage,
});

const blankTeacher = {
  name: "",
  gender: "Male" as Gender,
  qualification: "",
  phone: "",
  email: "",
  status: "active" as Teacher["status"],
  employedOn: new Date().toISOString().slice(0, 10),
};

interface EnrichedTeacher extends Teacher {
  subjectsCount: number;
  classesCount: number;
  subjectsList: string;
  sectionsList: string;
}

function TeachersPage() {
  const { user, hasRole } = useAuth();
  const canEdit = hasRole("administrator");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("active");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [viewing, setViewing] = useState<EnrichedTeacher | null>(null);
  const [form, setForm] = useState(blankTeacher);
  const [busy, setBusy] = useState(false);

  const { data, loading, refresh } = useLiveData(() => {
    const teachers = teacherService.getTeachers();
    const assignments = teacherService.getAssignments();
    const subjects = subjectService.getSubjects();
    const sections = classService.getSections();

    const enriched = teachers.map((t) => {
      const myAsg = assignments.filter((a) => a.teacherId === t.id);
      const mySubjects = [
        ...new Set(
          myAsg.map((a) => subjects.find((s) => s.id === a.subjectId)?.name).filter(Boolean),
        ),
      ];
      const mySections = [
        ...new Set(
          myAsg.map((a) => sections.find((s) => s.id === a.classSectionId)?.name).filter(Boolean),
        ),
      ];
      return {
        ...t,
        subjectsCount: mySubjects.length,
        classesCount: mySections.length,
        subjectsList: mySubjects.join(", ") || "None",
        sectionsList: mySections.join(", ") || "None",
      };
    });

    return enriched;
  });

  const rows = useMemo(() => {
    if (!data) return [];
    const term = q.trim().toLowerCase();
    return data.filter((t) => {
      const matchQ =
        !term ||
        t.name.toLowerCase().includes(term) ||
        t.staffNo.toLowerCase().includes(term) ||
        t.qualification.toLowerCase().includes(term) ||
        t.email.toLowerCase().includes(term);
      const matchStatus = !status || t.status === status;
      return matchQ && matchStatus;
    });
  }, [data, q, status]);

  function openCreate() {
    setForm(blankTeacher);
    setCreating(true);
  }

  function openEdit(t: Teacher) {
    setForm({
      name: t.name,
      gender: t.gender,
      qualification: t.qualification,
      phone: t.phone,
      email: t.email,
      status: t.status,
      employedOn: t.employedOn,
    });
    setEditing(t);
  }

  async function handleSave() {
    if (!form.name.trim() || !form.phone.trim() || !form.email.trim()) {
      toast.error("Name, phone, and email are required.");
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await teacherService.updateTeacher(editing.id, form);
        auditService.record({
          userId: user?.id || "sys",
          userName: user?.name || "User",
          action: "Teacher Updated",
          entity: "Teacher",
          description: `Updated teacher profile for ${form.name}`,
        });
        toast.success("Teacher profile updated");
        setEditing(null);
      } else {
        await teacherService.createTeacher(form);
        auditService.record({
          userId: user?.id || "sys",
          userName: user?.name || "User",
          action: "Teacher Created",
          entity: "Teacher",
          description: `Created teacher profile for ${form.name}`,
        });
        toast.success("Teacher registered");
        setCreating(false);
      }
      refresh();
    } finally {
      setBusy(false);
    }
  }

  function exportData() {
    const headers = [
      "Staff No",
      "Name",
      "Gender",
      "Qualification",
      "Phone",
      "Email",
      "Assigned Subjects",
      "Assigned Classes",
      "Status",
    ];
    const csvRows = rows.map((t) => [
      t.staffNo,
      t.name,
      t.gender,
      t.qualification,
      t.phone,
      t.email,
      t.subjectsList,
      t.sectionsList,
      t.status,
    ]);
    downloadCsv("teachers.csv", toCsv(headers, csvRows));
    toast.success("Exported teachers to CSV");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teachers"
        description={`${rows.length} academic staff members registered.`}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={exportData} disabled={!rows.length}>
              <Download className="mr-2 size-4" /> Export CSV
            </Button>
            {canEdit && (
              <Button onClick={openCreate}>
                <Plus className="mr-2 size-4" /> Add Teacher
              </Button>
            )}
          </div>
        }
      />

      <Card className="gap-0 py-0">
        <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Search by name, staff ID, qualification, or email..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <SelectField
            value={status}
            onChange={setStatus}
            allLabel="All statuses"
            options={[
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ]}
          />
        </div>

        {loading ? (
          <TableSkeleton />
        ) : (
          <DataTable
            rows={rows}
            rowKey={(r) => r.id}
            onRowClick={(r) => setViewing(r)}
            empty={<EmptyState title="No teachers found" />}
            columns={[
              {
                header: "Teacher",
                cell: (r) => (
                  <div>
                    <p className="font-medium text-foreground">{r.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.staffNo} · {r.qualification}
                    </p>
                  </div>
                ),
              },
              {
                header: "Phone",
                cell: (r) => <span className="font-mono text-xs">{r.phone}</span>,
              },
              {
                header: "Email",
                cell: (r) => <span className="text-xs text-muted-foreground">{r.email}</span>,
              },
              {
                header: "Assignments",
                cell: (r) => (
                  <div>
                    <p className="text-xs font-semibold">{r.subjectsCount} subjects</p>
                    <p className="text-xs text-muted-foreground">{r.classesCount} class arms</p>
                  </div>
                ),
              },
              { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
              ...(canEdit
                ? [
                    {
                      header: "Actions",
                      cell: (r: (typeof rows)[number]) => (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEdit(r);
                          }}
                        >
                          Edit
                        </Button>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        )}
      </Card>

      {/* View Teacher Details Modal */}
      <Dialog open={!!viewing} onOpenChange={(o) => (!o ? setViewing(null) : null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Teacher Profile</DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="space-y-3 py-2 text-sm">
              <div className="flex items-center gap-3 border-b pb-3">
                <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary font-bold text-lg">
                  {viewing.name[0]}
                </span>
                <div>
                  <p className="text-base font-semibold">{viewing.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {viewing.staffNo} · {viewing.gender}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-xs text-muted-foreground">Qualification</p>
                  <p className="font-medium">{viewing.qualification}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Date Employed</p>
                  <p className="font-medium">{viewing.employedOn}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-xs text-muted-foreground">Phone</p>
                  <p className="font-medium font-mono text-xs">{viewing.phone}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Email</p>
                  <p className="font-medium text-xs truncate">{viewing.email}</p>
                </div>
              </div>
              <div className="border-t pt-2 space-y-1">
                <p className="text-xs font-semibold text-muted-foreground">Teaching Subjects</p>
                <p className="text-xs bg-muted/60 p-2 rounded">{viewing.subjectsList}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold text-muted-foreground">Assigned Class Arms</p>
                <p className="text-xs bg-muted/60 p-2 rounded">{viewing.sectionsList}</p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewing(null)}>
              Close
            </Button>
            {canEdit && viewing && (
              <Button
                onClick={() => {
                  const t = viewing;
                  setViewing(null);
                  openEdit(t);
                }}
              >
                Edit Profile
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create / Edit Modal */}
      <Dialog
        open={creating || !!editing}
        onOpenChange={(o) => (!o ? (setCreating(false), setEditing(null)) : null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Teacher Profile" : "Register Teacher"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="t-name">Full Name</Label>
              <Input
                id="t-name"
                placeholder="e.g. Mal. Musa Ibrahim"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Gender</Label>
                <SelectField
                  value={form.gender}
                  onChange={(v) => setForm({ ...form, gender: v as Gender })}
                  options={[
                    { value: "Male", label: "Male" },
                    { value: "Female", label: "Female" },
                  ]}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="t-qual">Qualification</Label>
                <Input
                  id="t-qual"
                  placeholder="e.g. B.Sc. Ed. Maths"
                  value={form.qualification}
                  onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="t-phone">Phone Number</Label>
                <Input
                  id="t-phone"
                  placeholder="+234 80..."
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="t-email">Email Address</Label>
                <Input
                  id="t-email"
                  type="email"
                  placeholder="teacher@gombeintl.edu.ng"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="t-emp">Date Employed</Label>
                <Input
                  id="t-emp"
                  type="date"
                  value={form.employedOn}
                  onChange={(e) => setForm({ ...form, employedOn: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Status</Label>
                <SelectField
                  value={form.status}
                  onChange={(v) => setForm({ ...form, status: v as Teacher["status"] })}
                  options={[
                    { value: "active", label: "Active" },
                    { value: "inactive", label: "Inactive" },
                  ]}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => (setCreating(false), setEditing(null))}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={busy}>
              {busy ? "Saving..." : "Save Teacher"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
