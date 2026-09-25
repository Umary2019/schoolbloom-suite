import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { StudentEnrollmentHistoryItem } from "@/repositories/types";
import {
  ArrowLeft,
  Calendar,
  Edit,
  FileText,
  GraduationCap,
  Phone,
  UserCheck,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { studentService } from "@/services/studentService";
import { attendanceService } from "@/services/attendanceService";
import { resultService } from "@/services/resultService";
import { reportCardService } from "@/services/reportCardService";
import { sessionService } from "@/services/schoolService";
import { auditService } from "@/services/auditService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { StatCard } from "@/components/app/StatCard";
import { ConfirmDialog, DataTable, fmtDate, InfoRow } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { StudentFormDialog } from "@/components/app/StudentFormDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ordinal } from "@/lib/engine";

export const Route = createFileRoute("/_shell/students/$studentId")({
  head: () => ({ meta: [{ title: "Student Profile — GISS Portal" }] }),
  component: StudentDetailPage,
});

function StudentDetailPage() {
  const { studentId } = Route.useParams();
  const { user, hasRole } = useAuth();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmReactivate, setConfirmReactivate] = useState(false);
  const [enrollments, setEnrollments] = useState<StudentEnrollmentHistoryItem[]>([]);
  const canEdit = hasRole("administrator");

  useEffect(() => {
    studentService
      .getEnrollmentHistory(studentId)
      .then(setEnrollments)
      .catch(() => {});
  }, [studentId]);

  const { data, loading, refresh } = useLiveData(() => {
    const student = studentService.getStudent(studentId);
    if (!student) return null;
    const term = sessionService.currentTerm();
    const attendance = attendanceService.getStudentAttendance(studentId);
    const results = resultService.getStudentResults(studentId);
    const reportCards = reportCardService.list({ studentId });
    return { student, term, attendance, results, reportCards };
  }, [studentId]);

  if (loading) return <TableSkeleton />;
  if (!data?.student) {
    return (
      <EmptyState
        title="Student not found"
        description="This student record does not exist or may have been deleted."
        action={
          <Button asChild variant="outline">
            <Link to="/students">Back to students</Link>
          </Button>
        }
      />
    );
  }

  const { student, attendance, results, reportCards } = data;

  async function handleArchive(reason: string) {
    await studentService.setStatus(student.id, "withdrawn");
    auditService.record({
      userId: user!.id,
      userName: user!.name,
      action: "Student Withdrawn",
      entity: "Student",
      description: `Withdrew ${student.fullName} (${student.admissionNo})`,
      reason,
    });
    toast.success("Student withdrawn/archived");
    refresh();
  }

  async function handleReactivate() {
    await studentService.setStatus(student.id, "active");
    auditService.record({
      userId: user!.id,
      userName: user!.name,
      action: "Student Reactivated",
      entity: "Student",
      description: `Reactivated ${student.fullName} (${student.admissionNo})`,
    });
    toast.success("Student reactivated");
    refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/students">
            <ArrowLeft className="mr-1 size-4" /> All Students
          </Link>
        </Button>
      </div>

      <PageHeader
        title={student.fullName}
        description={`Admission No: ${student.admissionNo} · Class: ${student.sectionName}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={student.status} />
            {canEdit && (
              <>
                <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                  <Edit className="mr-1.5 size-4" /> Edit Profile
                </Button>
                {student.status === "active" ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:bg-destructive/10"
                    onClick={() => setConfirmArchive(true)}
                  >
                    <UserX className="mr-1.5 size-4" /> Archive / Withdraw
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400"
                    onClick={() => setConfirmReactivate(true)}
                  >
                    <UserCheck className="mr-1.5 size-4" /> Reactivate
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Overall Attendance" value={`${attendance.percentage}%`} icon={Calendar} />
        <StatCard label="Days Present" value={attendance.present} icon={UserCheck} />
        <StatCard label="Days Absent" value={attendance.absent} icon={UserX} />
        <StatCard label="Registered Results" value={results.length} icon={GraduationCap} />
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full grid-cols-5 max-w-2xl">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="results">Results</TabsTrigger>
          <TabsTrigger value="reportCards">Report Cards</TabsTrigger>
          <TabsTrigger value="guardian">Guardian</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Personal & Academic Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                <InfoRow label="Admission Number" value={student.admissionNo} />
                <InfoRow label="Full Name" value={student.fullName} />
                <InfoRow label="Other Name" value={student.otherName || "—"} />
                <InfoRow label="Gender" value={student.gender} />
                <InfoRow label="Date of Birth" value={fmtDate(student.dateOfBirth)} />
                <InfoRow label="Admission Date" value={fmtDate(student.admissionDate)} />
                <InfoRow label="Current Class" value={student.sectionName} />
                <InfoRow label="Home Address" value={student.address || "—"} />
                <InfoRow label="Status" value={<StatusBadge status={student.status} />} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Guardian & Contact</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                <InfoRow label="Primary Guardian" value={student.guardian?.name || "—"} />
                <InfoRow label="Relationship" value={student.guardian?.relationship || "—"} />
                <InfoRow label="Phone Number" value={student.guardian?.phone || "—"} />
                <InfoRow label="Email Address" value={student.guardian?.email || "—"} />
                <InfoRow label="Occupation" value={student.guardian?.occupation || "—"} />
                <InfoRow
                  label="Notification Preference"
                  value={student.guardian?.notificationPreference || "—"}
                />
                <InfoRow label="Guardian Address" value={student.guardian?.address || "—"} />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Academic & Enrollment History</CardTitle>
            </CardHeader>
            <CardContent>
              {enrollments.length === 0 ? (
                <EmptyState title="No historical enrollment records found" />
              ) : (
                <DataTable
                  rows={enrollments}
                  rowKey={(r) => r.id}
                  columns={[
                    { header: "Academic Session", cell: (r) => r.sessionName },
                    { header: "Class", cell: (r) => r.className },
                    { header: "Section / Arm", cell: (r) => r.sectionName },
                    { header: "Enrolled On", cell: (r) => fmtDate(r.startDate) },
                    {
                      header: "Completed On",
                      cell: (r) => (r.endDate ? fmtDate(r.endDate) : "Current"),
                    },
                    {
                      header: "Status",
                      // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      cell: (r) => <StatusBadge status={r.status.toLowerCase() as any} />,
                    },
                  ]}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Daily Attendance History</CardTitle>
            </CardHeader>
            <CardContent>
              {attendance.records.length === 0 ? (
                <EmptyState title="No attendance recorded yet" />
              ) : (
                <DataTable
                  rows={attendance.records}
                  rowKey={(r) => r.id}
                  pageSize={8}
                  columns={[
                    { header: "Date", cell: (r) => fmtDate(r.date) },
                    { header: "Mode", cell: (r) => <span className="capitalize">{r.mode}</span> },
                    { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
                    { header: "Note", cell: (r) => r.note || "—" },
                  ]}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="results" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Terminal Academic Performance</CardTitle>
            </CardHeader>
            <CardContent>
              {results.length === 0 ? (
                <EmptyState title="No calculated results available for this student" />
              ) : (
                <div className="space-y-6">
                  {results.map((res) => {
                    const termObj = sessionService.getTerm(res.termId);
                    return (
                      <div key={res.id} className="rounded-lg border p-4 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                          <div>
                            <p className="font-semibold">{termObj?.name ?? "Term Result"}</p>
                            <p className="text-xs text-muted-foreground">
                              Average: {res.average.toFixed(1)}% · Position: {ordinal(res.position)}{" "}
                              · Attendance: {res.attendancePercentage}%
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge status={res.status} />
                            <Button asChild size="sm" variant="outline">
                              <Link
                                to="/report-cards/$studentId"
                                params={{ studentId: student.id }}
                              >
                                <FileText className="mr-1.5 size-3.5" /> View Report Card
                              </Link>
                            </Button>
                          </div>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b bg-muted/40 text-xs text-muted-foreground uppercase">
                                <th className="px-3 py-2 text-left">Subject</th>
                                <th className="px-3 py-2 text-right">CA</th>
                                <th className="px-3 py-2 text-right">Exam</th>
                                <th className="px-3 py-2 text-right">Total</th>
                                <th className="px-3 py-2 text-center">Grade</th>
                                <th className="px-3 py-2 text-center">Position</th>
                                <th className="px-3 py-2 text-left">Remark</th>
                              </tr>
                            </thead>
                            <tbody>
                              {res.subjects.map((sub) => {
                                const subjectObj = studentService.getStudents() // grab from db safely
                                  ? undefined
                                  : undefined;
                                return (
                                  <tr key={sub.subjectId} className="border-b last:border-0">
                                    <td className="px-3 py-2 font-medium">
                                      {sub.subjectId.replace("sub-", "").toUpperCase()}
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono">
                                      {sub.caTotal}
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono">
                                      {sub.examScore}
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono font-semibold">
                                      {sub.total}
                                    </td>
                                    <td className="px-3 py-2 text-center font-semibold">
                                      {sub.grade}
                                    </td>
                                    <td className="px-3 py-2 text-center">
                                      {ordinal(sub.position)}
                                    </td>
                                    <td className="px-3 py-2 text-xs">{sub.remark}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        {res.formMasterComment && (
                          <div className="rounded bg-muted/50 p-2.5 text-xs text-muted-foreground">
                            <span className="font-semibold text-foreground">
                              Form Master Comment:{" "}
                            </span>
                            {res.formMasterComment}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reportCards" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Generated Report Cards</CardTitle>
            </CardHeader>
            <CardContent>
              {reportCards.length === 0 ? (
                <EmptyState
                  title="No report cards generated yet"
                  description="Report cards can be generated once term results are calculated and approved."
                />
              ) : (
                <DataTable
                  rows={reportCards}
                  rowKey={(r) => r.id}
                  columns={[
                    {
                      header: "Term",
                      cell: (r) => sessionService.getTerm(r.termId)?.name ?? "Current Term",
                    },
                    { header: "Generated On", cell: (r) => fmtDate(r.generatedAt) },
                    { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
                    {
                      header: "Action",
                      cell: () => (
                        <Button asChild size="sm" variant="outline">
                          <Link to="/report-cards/$studentId" params={{ studentId: student.id }}>
                            View Report Card
                          </Link>
                        </Button>
                      ),
                    },
                  ]}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="guardian" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Guardian Profile</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {student.guardian ? (
                <>
                  <InfoRow label="Guardian Name" value={student.guardian.name} />
                  <InfoRow label="Relationship" value={student.guardian.relationship} />
                  <InfoRow
                    label="Phone Number"
                    value={
                      <a
                        href={`tel:${student.guardian.phone}`}
                        className="flex items-center gap-1 text-primary hover:underline"
                      >
                        <Phone className="size-3.5" /> {student.guardian.phone}
                      </a>
                    }
                  />
                  <InfoRow label="Email Address" value={student.guardian.email} />
                  <InfoRow label="Occupation" value={student.guardian.occupation || "—"} />
                  <InfoRow label="Address" value={student.guardian.address || "—"} />
                  <InfoRow
                    label="Notification Preference"
                    value={student.guardian.notificationPreference}
                  />
                </>
              ) : (
                <EmptyState title="No guardian assigned" />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {canEdit && (
        <>
          <StudentFormDialog
            open={editing}
            onOpenChange={setEditing}
            student={student}
            onSaved={() => refresh()}
          />
          <ConfirmDialog
            open={confirmArchive}
            onOpenChange={setConfirmArchive}
            title="Archive / Withdraw Student"
            description="Are you sure you want to withdraw this student? Their records will be preserved for history."
            confirmLabel="Withdraw Student"
            destructive
            requireReason
            onConfirm={handleArchive}
          />
          <ConfirmDialog
            open={confirmReactivate}
            onOpenChange={setConfirmReactivate}
            title="Reactivate Student"
            description="Reactivating this student will restore them to active enrollment."
            confirmLabel="Reactivate"
            onConfirm={handleReactivate}
          />
        </>
      )}
    </div>
  );
}
