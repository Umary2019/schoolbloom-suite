import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Briefcase, Download, Plus, Search, Trash2, UserCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { staffService } from "@/services/staffService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, SelectField, downloadCsv, fmtDate, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { StaffMember } from "@/types";

export const Route = createFileRoute("/_shell/staff")({
  head: () => ({ meta: [{ title: "Staff Directory — GISS Portal" }] }),
  component: StaffPage,
});

const blankStaff = {
  name: "",
  gender: "Male" as "Male" | "Female",
  department: "Administration" as StaffMember["department"],
  jobTitle: "",
  phone: "+234 ",
  email: "",
  qualification: "B.Sc",
  employmentType: "Full-Time" as StaffMember["employmentType"],
  status: "active" as StaffMember["status"],
};

function StaffPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("administrator", "principal");

  const [q, setQ] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(blankStaff);

  const { data, loading, refresh } = useLiveData(() => {
    const staff = staffService.getStaff();
    return { staff };
  });

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.staff.filter((s) => {
      const text = `${s.name} ${s.jobTitle} ${s.staffNo} ${s.email} ${s.department}`.toLowerCase();
      const matchQ = !q || text.includes(q.toLowerCase());
      const matchDept = !deptFilter || s.department === deptFilter;
      return matchQ && matchDept;
    });
  }, [data, q, deptFilter]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.jobTitle.trim()) {
      toast.error("Staff name and job title are required");
      return;
    }

    const count = data!.staff.length + 1;
    staffService.createStaff({
      ...form,
      staffNo: `GISS-STF-${String(count).padStart(3, "0")}`,
      employedOn: new Date().toISOString().slice(0, 10),
    });

    toast.success("Staff profile created successfully");
    setDialogOpen(false);
    setForm(blankStaff);
    refresh();
  }

  function handleDelete(id: string) {
    staffService.deleteStaff(id);
    toast.success("Staff member removed");
    refresh();
  }

  function exportCsv() {
    if (!data) return;
    const headers = [
      "Staff No",
      "Name",
      "Gender",
      "Department",
      "Job Title",
      "Phone",
      "Email",
      "Qualification",
      "Employment",
      "Status",
    ];
    const rows = filtered.map((s) => [
      s.staffNo,
      s.name,
      s.gender,
      s.department,
      s.jobTitle,
      s.phone,
      s.email,
      s.qualification,
      s.employmentType,
      s.status,
    ]);
    downloadCsv("staff-directory.csv", toCsv(headers, rows));
    toast.success("Staff directory exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Staff Directory" description="Loading staff registry…" />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff Directory"
        description="Comprehensive directory of teaching and non-teaching staff, departments, qualifications, and appointments."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 size-4" /> Export CSV
            </Button>
            {canManage ? (
              <Button size="sm" onClick={() => setDialogOpen(true)}>
                <Plus className="mr-1.5 size-4" /> Add Staff Member
              </Button>
            ) : null}
          </div>
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Search staff by name, title, department, or staff number…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-9"
              />
            </div>
            <SelectField
              value={deptFilter}
              onChange={setDeptFilter}
              allLabel="All Departments"
              options={[
                { value: "Academic", label: "Academic" },
                { value: "Administration", label: "Administration" },
                { value: "Bursary / Accounts", label: "Bursary / Accounts" },
                { value: "Library", label: "Library" },
                { value: "Health Services", label: "Health Services" },
                { value: "Works & Transport", label: "Works & Transport" },
                { value: "Security", label: "Security" },
              ]}
            />
          </div>

          <DataTable
            rows={filtered}
            rowKey={(s) => s.id}
            empty={
              <EmptyState
                icon={<Users className="size-10" />}
                title="No staff members match"
                description="Adjust filters or register new personnel."
              />
            }
            columns={[
              {
                header: "Staff No",
                cell: (s) => <span className="font-mono text-xs font-semibold">{s.staffNo}</span>,
              },
              {
                header: "Name & Gender",
                cell: (s) => (
                  <div>
                    <div className="font-semibold text-foreground">{s.name}</div>
                    <div className="text-xs text-muted-foreground">{s.gender}</div>
                  </div>
                ),
              },
              {
                header: "Department",
                cell: (s) => (
                  <span className="rounded bg-muted px-2 py-0.5 text-xs font-medium">
                    {s.department}
                  </span>
                ),
              },
              {
                header: "Job Title",
                cell: (s) => <span className="font-medium text-foreground">{s.jobTitle}</span>,
              },
              {
                header: "Contact Info",
                cell: (s) => (
                  <div className="text-xs">
                    <div>{s.phone}</div>
                    <div className="text-muted-foreground">{s.email}</div>
                  </div>
                ),
              },
              {
                header: "Qualification",
                cell: (s) => <span className="text-xs">{s.qualification}</span>,
              },
              {
                header: "Status",
                cell: (s) => <StatusBadge status={s.status} />,
              },
              {
                header: "Action",
                cell: (s) =>
                  canManage ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDelete(s.id)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  ) : null,
              },
            ]}
          />
        </CardContent>
      </Card>

      {/* Add Staff Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Register New Staff Member</DialogTitle>
            <DialogDescription>
              Enter employment role, department assignment, and qualifications.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="sName">Full Name *</Label>
                <Input
                  id="sName"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <Label>Gender</Label>
                <SelectField
                  value={form.gender}
                  onChange={(v) => setForm({ ...form, gender: v as "Male" | "Female" })}
                  options={[
                    { value: "Male", label: "Male" },
                    { value: "Female", label: "Female" },
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Department</Label>
                <SelectField
                  value={form.department}
                  onChange={(v) => setForm({ ...form, department: v as StaffMember["department"] })}
                  options={[
                    { value: "Academic", label: "Academic" },
                    { value: "Administration", label: "Administration" },
                    { value: "Bursary / Accounts", label: "Bursary / Accounts" },
                    { value: "Library", label: "Library" },
                    { value: "Health Services", label: "Health Services" },
                    { value: "Works & Transport", label: "Works & Transport" },
                    { value: "Security", label: "Security" },
                  ]}
                />
              </div>
              <div>
                <Label htmlFor="jTitle">Job Title *</Label>
                <Input
                  id="jTitle"
                  required
                  placeholder="e.g. Bursar, Laboratory Assistant"
                  value={form.jobTitle}
                  onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="sPhone">Phone Number *</Label>
                <Input
                  id="sPhone"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="sEmail">Email Address</Label>
                <Input
                  id="sEmail"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="sQual">Educational Qualification</Label>
                <Input
                  id="sQual"
                  placeholder="e.g. B.Sc Accounting, HND, NCE"
                  value={form.qualification}
                  onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                />
              </div>
              <div>
                <Label>Employment Type</Label>
                <SelectField
                  value={form.employmentType}
                  onChange={(v) =>
                    setForm({ ...form, employmentType: v as StaffMember["employmentType"] })
                  }
                  options={[
                    { value: "Full-Time", label: "Full-Time" },
                    { value: "Part-Time", label: "Part-Time" },
                    { value: "Contract", label: "Contract" },
                  ]}
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Register Personnel</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
