import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  Edit,
  Eye,
  FileCheck,
  FileText,
  Plus,
  Search,
  Send,
  UserCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { admissionsService } from "@/services/admissionsService";
import { classService, sessionService } from "@/services/schoolService";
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
import type { AdmissionApplication, AdmissionApplicationStatus, ID } from "@/types";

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
  targetClassId: "",
  academicSessionId: "",
  academicTermId: "",
  guardianName: "",
  guardianPhone: "",
  guardianEmail: "",
  guardianRelationship: "Father" as "Father" | "Mother" | "Uncle" | "Aunt" | "Guardian",
  guardianAddress: "",
  previousSchool: "",
  entranceScore: 70,
  submitImmediately: true,
};

function AdmissionsPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("administrator", "principal");

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [sessionFilter, setSessionFilter] = useState("");
  const [termFilter, setTermFilter] = useState("");

  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(blankForm);

  const [editing, setEditing] = useState<AdmissionApplication | null>(null);
  const [editForm, setEditForm] = useState(blankForm);

  const [viewing, setViewing] = useState<AdmissionApplication | null>(null);

  const [reviewing, setReviewing] = useState<AdmissionApplication | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  const [enrolling, setEnrolling] = useState<AdmissionApplication | null>(null);
  const [enrollingSectionId, setEnrollingSectionId] = useState("");
  const [enrollingAdmissionNumber, setEnrollingAdmissionNumber] = useState("");

  useEffect(() => {
    void admissionsService.syncFromSupabase();
  }, []);

  const { data, loading, refresh } = useLiveData(() => {
    const applications = admissionsService.getApplications();
    const classes = classService.getClasses();
    const sections = classService.getSections();
    const sessions = sessionService.getSessions();
    const terms = sessionService.getTerms();
    return { applications, classes, sections, sessions, terms };
  });

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.applications.filter((a) => {
      const name =
        `${a.applicantFirstName} ${a.applicantLastName} ${a.applicationNo} ${a.guardianName} ${a.guardianPhone}`.toLowerCase();
      const matchesQ = !q || name.includes(q.toLowerCase());
      const matchesStatus = !statusFilter || a.status === statusFilter;
      const matchesClass = !classFilter || a.targetClassId === classFilter;
      const matchesSession = !sessionFilter || a.academicSessionId === sessionFilter;
      const matchesTerm = !termFilter || a.academicTermId === termFilter;
      return matchesQ && matchesStatus && matchesClass && matchesSession && matchesTerm;
    });
  }, [data, q, statusFilter, classFilter, sessionFilter, termFilter]);

  const stats = useMemo(() => {
    if (!data)
      return {
        total: 0,
        draft: 0,
        pending: 0,
        underReview: 0,
        approved: 0,
        rejected: 0,
        enrolled: 0,
      };
    const all = data.applications;
    return {
      total: all.length,
      draft: all.filter((a) => a.status === "draft").length,
      pending: all.filter((a) => a.status === "pending").length,
      underReview: all.filter((a) => a.status === "under_review").length,
      approved: all.filter((a) => a.status === "approved").length,
      rejected: all.filter((a) => a.status === "rejected").length,
      enrolled: all.filter((a) => a.status === "enrolled").length,
    };
  }, [data]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.applicantFirstName.trim() || !form.applicantLastName.trim()) {
      toast.error("Please enter applicant's full name");
      return;
    }
    if (!form.guardianName.trim() || !form.guardianPhone.trim()) {
      toast.error("Guardian contact details are required");
      return;
    }
    if (!form.dateOfBirth) {
      toast.error("Date of birth is required");
      return;
    }

    try {
      const status: AdmissionApplicationStatus = form.submitImmediately ? "pending" : "draft";
      await admissionsService.createApplication({
        applicantFirstName: form.applicantFirstName.trim(),
        applicantLastName: form.applicantLastName.trim(),
        applicantOtherName: form.applicantOtherName.trim() || undefined,
        gender: form.gender,
        dateOfBirth: form.dateOfBirth,
        targetClassId: (form.targetClassId || data?.classes[0]?.id || "") as ID,
        academicSessionId: form.academicSessionId || undefined,
        academicTermId: form.academicTermId || undefined,
        guardianName: form.guardianName.trim(),
        guardianPhone: form.guardianPhone.trim(),
        guardianEmail: form.guardianEmail.trim() || "",
        guardianRelationship: form.guardianRelationship,
        guardianAddress: form.guardianAddress.trim() || undefined,
        previousSchool: form.previousSchool.trim() || undefined,
        entranceScore: Number(form.entranceScore) || undefined,
        status,
      });

      toast.success(
        form.submitImmediately
          ? "Admission application submitted successfully"
          : "Admission draft saved successfully",
      );
      setCreating(false);
      setForm(blankForm);
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Application submission failed");
    }
  }

  function openEdit(app: AdmissionApplication) {
    setEditing(app);
    setEditForm({
      applicantFirstName: app.applicantFirstName,
      applicantLastName: app.applicantLastName,
      applicantOtherName: app.applicantOtherName || "",
      gender: app.gender,
      dateOfBirth: app.dateOfBirth,
      targetClassId: app.targetClassId,
      academicSessionId: app.academicSessionId || "",
      academicTermId: app.academicTermId || "",
      guardianName: app.guardianName,
      guardianPhone: app.guardianPhone,
      guardianEmail: app.guardianEmail,
      guardianRelationship: app.guardianRelationship,
      guardianAddress: app.guardianAddress || "",
      previousSchool: app.previousSchool || "",
      entranceScore: app.entranceScore ?? 70,
      submitImmediately: app.status !== "draft",
    });
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;

    try {
      await admissionsService.updateApplication(editing.id, {
        applicantFirstName: editForm.applicantFirstName.trim(),
        applicantLastName: editForm.applicantLastName.trim(),
        applicantOtherName: editForm.applicantOtherName.trim() || undefined,
        gender: editForm.gender,
        dateOfBirth: editForm.dateOfBirth,
        targetClassId: editForm.targetClassId as ID,
        academicSessionId: editForm.academicSessionId || undefined,
        academicTermId: editForm.academicTermId || undefined,
        guardianName: editForm.guardianName.trim(),
        guardianPhone: editForm.guardianPhone.trim(),
        guardianEmail: editForm.guardianEmail.trim() || "",
        guardianRelationship: editForm.guardianRelationship,
        guardianAddress: editForm.guardianAddress.trim() || undefined,
        previousSchool: editForm.previousSchool.trim() || undefined,
        entranceScore: Number(editForm.entranceScore) || undefined,
      });

      toast.success("Application updated successfully");
      setEditing(null);
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Application update failed");
    }
  }

  async function handleSubmitDraft(app: AdmissionApplication) {
    try {
      await admissionsService.submitApplication(app.id);
      toast.success(`Application ${app.applicationNo} submitted for review`);
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Submission failed");
    }
  }

  async function handleReview(status: "approved" | "rejected" | "under_review") {
    if (!reviewing) return;
    try {
      await admissionsService.decideApplication(
        reviewing.id,
        status,
        reviewNotes.trim() || undefined,
        status === "rejected" ? rejectionReason.trim() || "Criteria not met" : undefined,
      );
      toast.success(`Application marked as ${status.replace("_", " ")}`);
      setReviewing(null);
      setReviewNotes("");
      setRejectionReason("");
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Review update failed");
    }
  }

  async function handleEnroll(e: React.FormEvent) {
    e.preventDefault();
    if (!enrolling || !enrollingSectionId) {
      toast.error("Please select a class section for enrollment");
      return;
    }
    try {
      await admissionsService.enrollApplicant(enrolling.id, enrollingSectionId, {
        admissionNumber: enrollingAdmissionNumber.trim() || undefined,
        academicSessionId: enrolling.academicSessionId,
        academicTermId: enrolling.academicTermId,
      });
      toast.success(
        `${enrolling.applicantFirstName} ${enrolling.applicantLastName} enrolled successfully`,
      );
      setEnrolling(null);
      setEnrollingSectionId("");
      setEnrollingAdmissionNumber("");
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
      "Date of Birth",
      "Target Class",
      "Session",
      "Guardian Name",
      "Guardian Phone",
      "Entrance Score",
      "Status",
      "Applied Date",
      "Decision Date",
    ];
    const rows = filtered.map((a) => [
      a.applicationNo,
      `${a.applicantFirstName} ${a.applicantLastName}`,
      a.gender,
      a.dateOfBirth,
      data.classes.find((c) => c.id === a.targetClassId)?.name ?? a.targetClassId,
      data.sessions.find((s) => s.id === a.academicSessionId)?.name ?? "Current",
      a.guardianName,
      a.guardianPhone,
      a.entranceScore !== undefined ? `${a.entranceScore}%` : "",
      a.status,
      a.appliedDate,
      a.decisionDate ?? "",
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
              <Button
                size="sm"
                onClick={() => {
                  setForm({
                    ...blankForm,
                    targetClassId: data.classes[0]?.id || "",
                    academicSessionId: sessionService.currentSession()?.id || "",
                    academicTermId: sessionService.currentTerm()?.id || "",
                  });
                  setCreating(true);
                }}
              >
                <Plus className="mr-1.5 size-4" /> New Application
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard
          label="Total Applications"
          value={stats.total}
          icon={<FileText className="size-4" />}
        />
        <StatCard label="Submitted / Pending" value={stats.pending} />
        <StatCard
          label="Under Review"
          value={stats.underReview}
          icon={<Clock className="size-4" />}
        />
        <StatCard
          label="Approved Admitted"
          value={stats.approved}
          icon={<FileCheck className="size-4" />}
        />
        <StatCard
          label="Enrolled Students"
          value={stats.enrolled}
          icon={<UserCheck className="size-4" />}
        />
        <StatCard label="Rejected" value={stats.rejected} icon={<XCircle className="size-4" />} />
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative sm:col-span-2 lg:col-span-1">
              <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Search name, app no, guardian…"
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
                { value: "draft", label: "Draft" },
                { value: "pending", label: "Submitted / Pending" },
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
            <SelectField
              value={sessionFilter}
              onChange={setSessionFilter}
              allLabel="All Sessions"
              options={data.sessions.map((s) => ({ value: s.id, label: s.name }))}
            />
            <SelectField
              value={termFilter}
              onChange={setTermFilter}
              allLabel="All Terms"
              options={data.terms.map((t) => ({ value: t.id, label: t.name }))}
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
                  <div>
                    <span className="font-medium">
                      {data.classes.find((c) => c.id === r.targetClassId)?.name ?? r.targetClassId}
                    </span>
                    {r.academicSessionId ? (
                      <div className="text-xs text-muted-foreground">
                        {data.sessions.find((s) => s.id === r.academicSessionId)?.name}
                      </div>
                    ) : null}
                  </div>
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
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => setViewing(r)}
                      title="View details"
                    >
                      <Eye className="size-3.5" />
                    </Button>

                    {canManage && r.status === "draft" ? (
                      <>
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => handleSubmitDraft(r)}
                          title="Submit application"
                        >
                          <Send className="mr-1 size-3" /> Submit
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          onClick={() => openEdit(r)}
                          title="Edit application"
                        >
                          <Edit className="size-3.5" />
                        </Button>
                      </>
                    ) : null}

                    {canManage && (r.status === "pending" || r.status === "under_review") ? (
                      <>
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setReviewing(r);
                            setReviewNotes(r.reviewNotes ?? "");
                            setRejectionReason(r.rejectionReason ?? "");
                          }}
                        >
                          Review
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          onClick={() => openEdit(r)}
                          title="Edit application"
                        >
                          <Edit className="size-3.5" />
                        </Button>
                      </>
                    ) : null}

                    {canManage && r.status === "approved" ? (
                      <Button
                        size="xs"
                        className="bg-primary text-primary-foreground"
                        onClick={() => {
                          setEnrolling(r);
                          const matchingSections = data.sections.filter(
                            (s) => s.classId === r.targetClassId,
                          );
                          setEnrollingSectionId(matchingSections[0]?.id ?? "");
                          setEnrollingAdmissionNumber("");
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

      {/* View Application Details Dialog */}
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2">
              <DialogTitle>Application Details: {viewing?.applicationNo}</DialogTitle>
              {viewing ? <StatusBadge status={viewing.status} /> : null}
            </div>
            <DialogDescription>
              Complete prospective candidate record and admission status history.
            </DialogDescription>
          </DialogHeader>
          {viewing ? (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4 rounded-lg bg-muted/40 p-3">
                <div>
                  <div className="text-xs text-muted-foreground">Candidate Full Name</div>
                  <div className="font-semibold text-foreground">
                    {viewing.applicantFirstName} {viewing.applicantLastName}{" "}
                    {viewing.applicantOtherName || ""}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Gender & Date of Birth</div>
                  <div>
                    {viewing.gender} • {fmtDate(viewing.dateOfBirth)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Target Class</div>
                  <div className="font-medium">
                    {data.classes.find((c) => c.id === viewing.targetClassId)?.name ??
                      viewing.targetClassId}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Session & Term</div>
                  <div>
                    {data.sessions.find((s) => s.id === viewing.academicSessionId)?.name ||
                      "Current"}{" "}
                    {viewing.academicTermId
                      ? `• ${data.terms.find((t) => t.id === viewing.academicTermId)?.name}`
                      : ""}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Previous School</div>
                  <div>{viewing.previousSchool || "None recorded"}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Entrance Examination Score</div>
                  <div className="font-semibold">
                    {viewing.entranceScore !== undefined
                      ? `${viewing.entranceScore}%`
                      : "Not evaluated"}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border p-3">
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Guardian & Contact Information
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-muted-foreground">Name:</span> {viewing.guardianName} (
                    {viewing.guardianRelationship})
                  </div>
                  <div>
                    <span className="text-muted-foreground">Phone:</span> {viewing.guardianPhone}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Email:</span>{" "}
                    {viewing.guardianEmail || "—"}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Residential Address:</span>{" "}
                    {viewing.guardianAddress || "—"}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border p-3">
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Admissions History & Decision Records
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-muted-foreground">Application Date:</span>{" "}
                    {fmtDate(viewing.appliedDate)}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Decision Date:</span>{" "}
                    {viewing.decisionDate ? fmtDate(viewing.decisionDate) : "Pending"}
                  </div>
                  {viewing.reviewNotes ? (
                    <div className="col-span-2">
                      <span className="text-muted-foreground">Reviewer Remarks:</span>{" "}
                      {viewing.reviewNotes}
                    </div>
                  ) : null}
                  {viewing.rejectionReason ? (
                    <div className="col-span-2 text-red-600">
                      <span className="font-medium">Rejection Reason:</span>{" "}
                      {viewing.rejectionReason}
                    </div>
                  ) : null}
                  {viewing.enrolledStudentId ? (
                    <div className="col-span-2 text-emerald-600">
                      <span className="font-medium">Enrolled Student ID:</span>{" "}
                      {viewing.enrolledStudentId}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewing(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
                <Label htmlFor="dob">Date of Birth *</Label>
                <Input
                  id="dob"
                  type="date"
                  required
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                />
              </div>
              <div>
                <Label>Target Class *</Label>
                <SelectField
                  value={form.targetClassId}
                  onChange={(v) => setForm({ ...form, targetClassId: v })}
                  options={data.classes.map((c) => ({ value: c.id, label: c.name }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Admission Session</Label>
                <SelectField
                  value={form.academicSessionId}
                  onChange={(v) => setForm({ ...form, academicSessionId: v })}
                  options={data.sessions.map((s) => ({ value: s.id, label: s.name }))}
                />
              </div>
              <div>
                <Label>Admission Term</Label>
                <SelectField
                  value={form.academicTermId}
                  onChange={(v) => setForm({ ...form, academicTermId: v })}
                  options={data.terms.map((t) => ({ value: t.id, label: t.name }))}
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
              <div className="mt-3">
                <Label htmlFor="gaddr">Residential Address</Label>
                <Input
                  id="gaddr"
                  placeholder="Street / City"
                  value={form.guardianAddress}
                  onChange={(e) => setForm({ ...form, guardianAddress: e.target.value })}
                />
              </div>
            </div>

            <DialogFooter className="flex items-center justify-between sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={(e) => {
                  setForm({ ...form, submitImmediately: false });
                  void handleCreate(e);
                }}
              >
                Save as Draft
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" onClick={() => setCreating(false)}>
                  Cancel
                </Button>
                <Button type="submit" onClick={() => setForm({ ...form, submitImmediately: true })}>
                  Submit Application
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Application Dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit Application: {editing?.applicationNo}</DialogTitle>
            <DialogDescription>Modify application details and candidate records.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEdit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ed-afn">First Name *</Label>
                <Input
                  id="ed-afn"
                  required
                  value={editForm.applicantFirstName}
                  onChange={(e) => setEditForm({ ...editForm, applicantFirstName: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="ed-aln">Last Name *</Label>
                <Input
                  id="ed-aln"
                  required
                  value={editForm.applicantLastName}
                  onChange={(e) => setEditForm({ ...editForm, applicantLastName: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Gender</Label>
                <SelectField
                  value={editForm.gender}
                  onChange={(v) => setEditForm({ ...editForm, gender: v as "Male" | "Female" })}
                  options={[
                    { value: "Male", label: "Male" },
                    { value: "Female", label: "Female" },
                  ]}
                />
              </div>
              <div>
                <Label htmlFor="ed-dob">Date of Birth *</Label>
                <Input
                  id="ed-dob"
                  type="date"
                  required
                  value={editForm.dateOfBirth}
                  onChange={(e) => setEditForm({ ...editForm, dateOfBirth: e.target.value })}
                />
              </div>
              <div>
                <Label>Target Class *</Label>
                <SelectField
                  value={editForm.targetClassId}
                  onChange={(v) => setEditForm({ ...editForm, targetClassId: v })}
                  options={data.classes.map((c) => ({ value: c.id, label: c.name }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ed-prev">Previous School</Label>
                <Input
                  id="ed-prev"
                  value={editForm.previousSchool}
                  onChange={(e) => setEditForm({ ...editForm, previousSchool: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="ed-score">Entrance Score (%)</Label>
                <Input
                  id="ed-score"
                  type="number"
                  min="0"
                  max="100"
                  value={editForm.entranceScore}
                  onChange={(e) =>
                    setEditForm({ ...editForm, entranceScore: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <div className="border-t pt-3">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Guardian Details
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="ed-gname">Guardian Name *</Label>
                  <Input
                    id="ed-gname"
                    required
                    value={editForm.guardianName}
                    onChange={(e) => setEditForm({ ...editForm, guardianName: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="ed-gphone">Guardian Phone *</Label>
                  <Input
                    id="ed-gphone"
                    required
                    value={editForm.guardianPhone}
                    onChange={(e) => setEditForm({ ...editForm, guardianPhone: e.target.value })}
                  />
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="ed-gemail">Guardian Email</Label>
                  <Input
                    id="ed-gemail"
                    type="email"
                    value={editForm.guardianEmail}
                    onChange={(e) => setEditForm({ ...editForm, guardianEmail: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Relationship</Label>
                  <SelectField
                    value={editForm.guardianRelationship}
                    onChange={(v) =>
                      setEditForm({
                        ...editForm,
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
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit">Save Changes</Button>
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

              <div>
                <Label htmlFor="rejReason" className="text-red-600">
                  Rejection Reason (required only if rejecting)
                </Label>
                <Input
                  id="rejReason"
                  placeholder="e.g. Failed entrance cutoff score"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div className="flex flex-wrap justify-between gap-2 border-t pt-4">
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    if (!rejectionReason.trim()) {
                      toast.error("Please enter a rejection reason");
                      return;
                    }
                    void handleReview("rejected");
                  }}
                >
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
              the guardian atomically in the database.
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
                <Label>Select Enrolling Section *</Label>
                <SelectField
                  value={enrollingSectionId}
                  onChange={setEnrollingSectionId}
                  options={data.sections
                    .filter((s) => s.classId === enrolling.targetClassId)
                    .map((s) => ({ value: s.id, label: `${s.name} (Arm ${s.arm})` }))}
                />
              </div>

              <div>
                <Label htmlFor="adm-no">Custom Admission Number (Optional)</Label>
                <Input
                  id="adm-no"
                  placeholder="Leave empty for auto-generated (e.g. GISS/2026/1001)"
                  value={enrollingAdmissionNumber}
                  onChange={(e) => setEnrollingAdmissionNumber(e.target.value)}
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
