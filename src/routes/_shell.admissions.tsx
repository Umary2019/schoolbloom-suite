import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { CheckCircle2, Download, FileText, Plus, Search, UserCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { admissionsService } from "@/services/admissionsService";
import { classService } from "@/services/schoolService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatCard } from "@/components/app/StatCard";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, SelectField, downloadCsv, fmtDate, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AdmissionApplication } from "@/types";

export const Route = createFileRoute("/_shell/admissions")({
  head: () => ({ meta: [{ title: "Admissions & Applications — GISS Portal" }] }),
  component: AdmissionsPage,
});

const blankForm = {
  applicantFirstName: "",
  applicantLastName: "",
  applicantOtherName: "",
  gender: "Male" as "Male" | "Female",
  dateOfBirth: "",
  targetClassId: "cls-jss1",
  guardianName: "",
  guardianPhone: "",
  guardianEmail: "",
  guardianRelationship: "Father" as "Father" | "Mother" | "Uncle" | "Aunt" | "Guardian",
  guardianAddress: "",
  previousSchool: "",
  entranceScore: 70,
};

function AdmissionsPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("administrator", "principal");

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");

  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(blankForm);

  const [reviewing, setReviewing] = useState<AdmissionApplication | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");

  const [enrolling, setEnrolling] = useState<AdmissionApplication | null>(null);
  const [enrollingSectionId, setEnrollingSectionId] = useState("");

  const { data, loading, refresh } = useLiveData(() => {
    const applications = admissionsService.getApplications();
    const classes = classService.getClasses();
    const sections = classService.getSections();
    return { applications, classes, sections };
  });

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.applications.filter((a) => {
      const name =
        `${a.applicantFirstName} ${a.applicantLastName} ${a.applicationNo}`.toLowerCase();
      const matchesQ = !q || name.includes(q.toLowerCase());
      const matchesStatus = !statusFilter || a.status === statusFilter;
      const matchesClass = !classFilter || a.targetClassId === classFilter;
      return matchesQ && matchesStatus && matchesClass;
    });
  }, [data, q, statusFilter, classFilter]);

  const stats = useMemo(() => {
    if (!data) return { total: 0, pending: 0, approved: 0, enrolled: 0, rejected: 0 };
    const all = data.applications;
    return {
      total: all.length,
      pending: all.filter((a) => a.status === "pending" || a.status === "under_review").length,
      approved: all.filter((a) => a.status === "approved").length,
      enrolled: all.filter((a) => a.status === "enrolled").length,
      rejected: all.filter((a) => a.status === "rejected").length,
    };
  }, [data]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.applicantFirstName.trim() || !form.applicantLastName.trim()) {
      toast.error("Please enter applicant's full name");
      return;
    }
    if (!form.guardianName.trim() || !form.guardianPhone.trim()) {
      toast.error("Guardian contact details are required");
      return;
    }

    admissionsService.createApplication({
      ...form,
      entranceScore: Number(form.entranceScore) || 0,
    });
    toast.success("Admission application registered successfully");
    setCreating(false);
    setForm(blankForm);
    refresh();
  }

  function handleReview(status: "approved" | "rejected" | "under_review") {
    if (!reviewing) return;
    admissionsService.decideApplication(reviewing.id, status, reviewNotes.trim() || undefined);
    toast.success(`Application marked as ${status}`);
    setReviewing(null);
    setReviewNotes("");
    refresh();
  }

  function handleEnroll(e: React.FormEvent) {
    e.preventDefault();
    if (!enrolling || !enrollingSectionId) {
      toast.error("Please select a class section for enrollment");
      return;
    }
    try {
      admissionsService.enrollApplicant(enrolling.id, enrollingSectionId);
      toast.success(
        `${enrolling.applicantFirstName} ${enrolling.applicantLastName} enrolled successfully`,
      );
      setEnrolling(null);
      setEnrollingSectionId("");
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Enrollment failed");
    }
  }

  function exportCsv() {
    if (!data) return;
    const headers = [
      "Application No",
      "Applicant Name",
      "Gender",
      "Target Class",
      "Guardian Name",
      "Guardian Phone",
      "Entrance Score",
      "Status",
      "Applied Date",
    ];
    const rows = filtered.map((a) => [
      a.applicationNo,
      `${a.applicantFirstName} ${a.applicantLastName}`,
      a.gender,
      data.classes.find((c) => c.id === a.targetClassId)?.name ?? a.targetClassId,
      a.guardianName,
      a.guardianPhone,
      a.entranceScore ?? "",
      a.status,
      a.appliedDate,
    ]);
    downloadCsv("admissions-applications.csv", toCsv(headers, rows));
    toast.success("Applications exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Admissions & Applications" description="Loading admissions register…" />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admissions & Applications"
        description="Manage prospective student applications, entrance evaluation, admissions review, and class enrollment."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 size-4" /> Export CSV
            </Button>
            {canManage ? (
              <Button size="sm" onClick={() => setCreating(true)}>
                <Plus className="mr-1.5 size-4" /> New Application
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard
          label="Total Applications"
          value={stats.total}
          icon={<FileText className="size-4" />}
        />
        <StatCard label="Under Review / Pending" value={stats.pending} />
        <StatCard label="Approved Admitted" value={stats.approved} />
        <StatCard label="Enrolled Students" value={stats.enrolled} />
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Search applicant name or app number…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-9"
              />
            </div>
            <SelectField
              value={statusFilter}
              onChange={setStatusFilter}
              allLabel="All Application Statuses"
              options={[
                { value: "pending", label: "Pending" },
                { value: "under_review", label: "Under Review" },
                { value: "approved", label: "Approved" },
                { value: "enrolled", label: "Enrolled" },
                { value: "rejected", label: "Rejected" },
              ]}
            />
            <SelectField
              value={classFilter}
              onChange={setClassFilter}
              allLabel="All Target Classes"
              options={data.classes.map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>

          <DataTable
            rows={filtered}
            rowKey={(r) => r.id}
            empty={
              <EmptyState
                icon={<FileText className="size-10" />}
                title="No applications found"
                description="Try modifying search keywords or status filters."
              />
            }
            columns={[
              {
                header: "App No",
                cell: (r) => (
                  <span className="font-mono text-xs font-semibold">{r.applicationNo}</span>
                ),
              },
              {
                header: "Applicant",
                cell: (r) => (
                  <div>
                    <div className="font-medium text-foreground">
                      {r.applicantFirstName} {r.applicantLastName}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {r.gender} • DOB: {fmtDate(r.dateOfBirth)}
                    </div>
                  </div>
                ),
              },
              {
                header: "Target Class",
                cell: (r) => (
                  <span className="font-medium">
                    {data.classes.find((c) => c.id === r.targetClassId)?.name ?? r.targetClassId}
                  </span>
                ),
              },
              {
                header: "Guardian",
                cell: (r) => (
                  <div className="text-xs">
                    <div>
                      {r.guardianName} ({r.guardianRelationship})
                    </div>
                    <div className="text-muted-foreground">{r.guardianPhone}</div>
                  </div>
                ),
              },
              {
                header: "Entrance Score",
                cell: (r) =>
                  r.entranceScore !== undefined ? (
                    <span className="font-semibold text-foreground">{r.entranceScore}%</span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  ),
              },
              {
                header: "Status",
                cell: (r) => <StatusBadge status={r.status} />,
              },
              {
                header: "Applied",
                cell: (r) => (
                  <span className="text-xs text-muted-foreground">{fmtDate(r.appliedDate)}</span>
                ),
              },
              {
                header: "Actions",
                cell: (r) => (
                  <div className="flex items-center gap-1.5">
                    {canManage && (r.status === "pending" || r.status === "under_review") ? (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          setReviewing(r);
                          setReviewNotes(r.reviewNotes ?? "");
                        }}
                      >
                        Review
                      </Button>
                    ) : null}
                    {canManage && r.status === "approved" ? (
                      <Button
                        size="xs"
                        className="bg-primary text-primary-foreground"
                        onClick={() => {
                          setEnrolling(r);
                          const initialSec =
                            data.sections.find((s) => s.classId === r.targetClassId)?.id ?? "";
                          setEnrollingSectionId(initialSec);
                        }}
                      >
                        <UserCheck className="mr-1 size-3" /> Enroll
                      </Button>
                    ) : null}
                  </div>
                ),
              },
            ]}
          />
        </CardContent>
      </Card>

      {/* New Application Dialog */}
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Register New Admission Application</DialogTitle>
            <DialogDescription>
              Enter the candidate information and guardian contact details.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="afn">First Name *</Label>
                <Input
                  id="afn"
                  required
                  value={form.applicantFirstName}
                  onChange={(e) => setForm({ ...form, applicantFirstName: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="aln">Last Name *</Label>
                <Input
                  id="aln"
                  required
                  value={form.applicantLastName}
                  onChange={(e) => setForm({ ...form, applicantLastName: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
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
              <div>
                <Label htmlFor="dob">Date of Birth</Label>
                <Input
                  id="dob"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                />
              </div>
              <div>
                <Label>Target Class</Label>
                <SelectField
                  value={form.targetClassId}
                  onChange={(v) => setForm({ ...form, targetClassId: v })}
                  options={data.classes.map((c) => ({ value: c.id, label: c.name }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="prev">Previous School</Label>
                <Input
                  id="prev"
                  placeholder="e.g. Model Primary School"
                  value={form.previousSchool}
                  onChange={(e) => setForm({ ...form, previousSchool: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="score">Entrance Exam Score (%)</Label>
                <Input
                  id="score"
                  type="number"
                  min="0"
                  max="100"
                  value={form.entranceScore}
                  onChange={(e) => setForm({ ...form, entranceScore: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="border-t pt-3">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Guardian Details
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="gname">Guardian Name *</Label>
                  <Input
                    id="gname"
                    required
                    value={form.guardianName}
                    onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="gphone">Guardian Phone *</Label>
                  <Input
                    id="gphone"
                    required
                    placeholder="+234 …"
                    value={form.guardianPhone}
                    onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                  />
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="gemail">Guardian Email</Label>
                  <Input
                    id="gemail"
                    type="email"
                    value={form.guardianEmail}
                    onChange={(e) => setForm({ ...form, guardianEmail: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Relationship</Label>
                  <SelectField
                    value={form.guardianRelationship}
                    onChange={(v) =>
                      setForm({
                        ...form,
                        guardianRelationship: v as
                          "Father" | "Mother" | "Uncle" | "Aunt" | "Guardian",
                      })
                    }
                    options={[
                      { value: "Father", label: "Father" },
                      { value: "Mother", label: "Mother" },
                      { value: "Uncle", label: "Uncle" },
                      { value: "Aunt", label: "Aunt" },
                      { value: "Guardian", label: "Guardian" },
                    ]}
                  />
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreating(false)}>
                Cancel
              </Button>
              <Button type="submit">Submit Application</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Review Dialog */}
      <Dialog open={!!reviewing} onOpenChange={(o) => !o && setReviewing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review Application: {reviewing?.applicationNo}</DialogTitle>
            <DialogDescription>
              Evaluate candidate entrance evaluation and determine admission decision.
            </DialogDescription>
          </DialogHeader>
          {reviewing ? (
            <div className="space-y-4">
              <div className="rounded-md bg-muted/50 p-3 text-sm">
                <div className="font-semibold text-foreground">
                  {reviewing.applicantFirstName} {reviewing.applicantLastName}
                </div>
                <div className="text-xs text-muted-foreground">
                  Target: {data.classes.find((c) => c.id === reviewing.targetClassId)?.name} •
                  Score: {reviewing.entranceScore ?? "N/A"}%
                </div>
                {reviewing.previousSchool ? (
                  <div className="mt-1 text-xs text-muted-foreground">
                    Previous School: {reviewing.previousSchool}
                  </div>
                ) : null}
              </div>

              <div>
                <Label htmlFor="revNotes">Evaluation & Review Remarks</Label>
                <Textarea
                  id="revNotes"
                  placeholder="Enter remarks or interview notes…"
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div className="flex flex-wrap justify-between gap-2 border-t pt-4">
                <Button variant="destructive" size="sm" onClick={() => handleReview("rejected")}>
                  <XCircle className="mr-1.5 size-4" /> Reject
                </Button>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => handleReview("under_review")}>
                    Keep Under Review
                  </Button>
                  <Button
                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                    size="sm"
                    onClick={() => handleReview("approved")}
                  >
                    <CheckCircle2 className="mr-1.5 size-4" /> Approve Admission
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Enroll Dialog */}
      <Dialog open={!!enrolling} onOpenChange={(o) => !o && setEnrolling(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enroll Student into Class Section</DialogTitle>
            <DialogDescription>
              Enrolling creates the permanent Student record, assigns an admission number, and links
              the guardian.
            </DialogDescription>
          </DialogHeader>
          {enrolling ? (
            <form onSubmit={handleEnroll} className="space-y-4">
              <div className="rounded-md bg-muted/40 p-3 text-sm">
                <div className="font-semibold text-foreground">
                  {enrolling.applicantFirstName} {enrolling.applicantLastName}
                </div>
                <div className="text-xs text-muted-foreground">
                  Application: {enrolling.applicationNo} • Target:{" "}
                  {data.classes.find((c) => c.id === enrolling.targetClassId)?.name}
                </div>
              </div>

              <div>
                <Label>Select Enrolling Section</Label>
                <SelectField
                  value={enrollingSectionId}
                  onChange={setEnrollingSectionId}
                  options={data.sections
                    .filter((s) => s.classId === enrolling.targetClassId)
                    .map((s) => ({ value: s.id, label: `${s.name} (Arm ${s.arm})` }))}
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEnrolling(null)}>
                  Cancel
                </Button>
                <Button type="submit">Complete Enrollment</Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
