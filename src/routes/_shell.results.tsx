import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Check, Download, FileText, Lock, Play, Printer, RefreshCw, Unlock } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { resultService } from "@/services/resultService";
import { sessionService, classService, subjectService } from "@/services/schoolService";
import { studentService } from "@/services/studentService";
import { auditService } from "@/services/auditService";
import { sectionsFor, sectionOptions } from "@/lib/scope";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { ConfirmDialog, DataTable, downloadCsv, SelectField, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ordinal } from "@/lib/engine";
import type { ResultStatus, TermResult } from "@/types";

export const Route = createFileRoute("/_shell/results")({
  head: () => ({ meta: [{ title: "Results Management — GISS Portal" }] }),
  validateSearch: (search: Record<string, unknown>) => ({
    classSectionId: (search["classSectionId"] as string) || "",
  }),
  component: ResultsPage,
});

function ResultsPage() {
  const { classSectionId } = Route.useSearch();
  const { user, hasRole } = useAuth();
  const canManage = hasRole("administrator", "exam_officer", "principal");
  const [selectedSection, setSelectedSection] = useState(classSectionId || "");
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [confirmLock, setConfirmLock] = useState(false);
  const [reopenPrompt, setReopenPrompt] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data, loading, refresh } = useLiveData(() => {
    const sections = sectionsFor(user);
    const term = sessionService.currentTerm();
    const activeSection = selectedSection || sections[0]?.id || "";
    const results =
      activeSection && term ? resultService.getClassResults(activeSection, term.id) : [];
    const students = studentService.getStudents();
    const subjects = activeSection ? subjectService.getForSection(activeSection) : [];

    const decoratedResults = results.map((r) => {
      const student = students.find((s) => s.id === r.studentId);
      return {
        ...r,
        studentName: student?.fullName ?? r.studentId,
        admissionNo: student?.admissionNo ?? "—",
      };
    });

    return {
      sections,
      term,
      results: decoratedResults,
      activeSection,
      subjects,
    };
  }, [user?.id, selectedSection]);

  useEffect(() => {
    if (data?.activeSection && !selectedSection) {
      setSelectedSection(data.activeSection);
    }
  }, [data?.activeSection, selectedSection]);

  const currentStatus: ResultStatus | "uncalculated" = data?.results.length
    ? data.results[0].status
    : "uncalculated";

  async function handleCalculate() {
    if (!data?.activeSection || !data.term) return;
    setBusy(true);
    try {
      await resultService.calculateResults(data.activeSection, data.term.id);
      auditService.record({
        userId: user!.id,
        userName: user!.name,
        action: "Results Calculated",
        entity: "TermResult",
        description: `Calculated results for ${data.activeSection} (${data.term.name})`,
      });
      toast.success("Results and positions calculated successfully");
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Calculation failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleApprove() {
    if (!data?.activeSection || !data.term) return;
    setBusy(true);
    try {
      await resultService.setClassStatus(data.activeSection, data.term.id, "approved");
      auditService.record({
        userId: user!.id,
        userName: user!.name,
        action: "Results Approved",
        entity: "TermResult",
        description: `Approved term results for class section ${data.activeSection}`,
      });
      toast.success("Class results approved");
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to approve results");
    } finally {
      setBusy(false);
    }
  }

  async function handlePublish() {
    if (!data?.activeSection || !data.term) return;
    setBusy(true);
    try {
      await resultService.setClassStatus(data.activeSection, data.term.id, "published");
      auditService.record({
        userId: user!.id,
        userName: user!.name,
        action: "Results Published",
        entity: "TermResult",
        description: `Published results for class section ${data.activeSection} to parents and students`,
      });
      toast.success("Results published to Parent and Student portals");
      setConfirmPublish(false);
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to publish results");
    } finally {
      setBusy(false);
    }
  }

  async function handleLock() {
    if (!data?.activeSection || !data.term) return;
    setBusy(true);
    try {
      await resultService.setClassStatus(data.activeSection, data.term.id, "locked");
      auditService.record({
        userId: user!.id,
        userName: user!.name,
        action: "Results Locked",
        entity: "TermResult",
        description: `Locked results for class section ${data.activeSection}. Edits disabled.`,
      });
      toast.success("Class results locked against further changes");
      setConfirmLock(false);
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to lock results");
    } finally {
      setBusy(false);
    }
  }

  async function handleReopen(reason: string) {
    if (!data?.activeSection || !data.term) return;
    setBusy(true);
    try {
      await resultService.setClassStatus(data.activeSection, data.term.id, "reopened", reason);
      auditService.record({
        userId: user!.id,
        userName: user!.name,
        action: "Results Reopened",
        entity: "TermResult",
        description: `Reopened results for ${data.activeSection} for revision`,
        reason,
      });
      toast.success("Results reopened for editing");
      setReopenPrompt(false);
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to reopen results");
    } finally {
      setBusy(false);
    }
  }

  function exportClassResultSheet() {
    if (!data?.results || !data.subjects) return;
    const subjectHeaders = data.subjects.map((s) => s.code);
    const headers = [
      "Position",
      "Student",
      "Admission No",
      ...subjectHeaders,
      "Total",
      "Average",
      "Attendance %",
      "Status",
    ];
    const rows = data.results.map((r) => {
      const subjectScores = data.subjects.map((sub) => {
        const sr = r.subjects.find((x) => x.subjectId === sub.id);
        return sr ? (sr.incomplete ? "INC" : sr.total) : "—";
      });
      return [
        ordinal(r.position),
        r.studentName,
        r.admissionNo,
        ...subjectScores,
        r.totalScore,
        `${r.average.toFixed(1)}%`,
        `${r.attendancePercentage}%`,
        r.status,
      ];
    });
    downloadCsv("class_result_sheet.csv", toCsv(headers, rows));
    toast.success("Exported Class Result Sheet to CSV");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Results Management"
        description="Term examination results calculation, ranking, approval, and publication."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={exportClassResultSheet}
              disabled={!data?.results.length}
            >
              <Download className="mr-1.5 size-4" /> Export Sheet
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              disabled={!data?.results.length}
            >
              <Printer className="mr-1.5 size-4" /> Print Sheet
            </Button>

            {canManage && (
              <>
                <Button size="sm" onClick={handleCalculate} disabled={busy}>
                  <Play className="mr-1.5 size-4" /> Calculate Results
                </Button>

                {(currentStatus === "calculated" ||
                  currentStatus === "under_review" ||
                  currentStatus === "reopened") && (
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={handleApprove}
                    disabled={busy}
                  >
                    <Check className="mr-1.5 size-4" /> Approve Results
                  </Button>
                )}

                {currentStatus === "approved" && (
                  <Button size="sm" onClick={() => setConfirmPublish(true)} disabled={busy}>
                    Publish Results
                  </Button>
                )}

                {currentStatus === "published" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirmLock(true)}
                    disabled={busy}
                  >
                    <Lock className="mr-1.5 size-4" /> Lock Results
                  </Button>
                )}

                {(currentStatus === "locked" || currentStatus === "published") && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive hover:bg-destructive/10"
                    onClick={() => setReopenPrompt(true)}
                  >
                    <Unlock className="mr-1.5 size-4" /> Reopen Results
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="w-56">
              <label className="text-xs font-medium text-muted-foreground">Class Arm</label>
              <SelectField
                value={selectedSection}
                onChange={setSelectedSection}
                options={sectionOptions(data?.sections ?? [])}
              />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Current Term</p>
              <p className="font-semibold text-sm mt-1">{data?.term?.name ?? "First Term"}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">Class Results Status:</span>
            <StatusBadge status={currentStatus} />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <TableSkeleton />
      ) : !data || data.results.length === 0 ? (
        <EmptyState
          title="Results have not been calculated yet"
          description="Click 'Calculate Results' above to aggregate subject scores, compute positions, and generate student results."
          action={
            canManage ? (
              <Button onClick={handleCalculate} disabled={busy}>
                <Play className="mr-1.5 size-4" /> Calculate Results Now
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="gap-0 py-0">
          <CardHeader className="border-b px-4 py-3 flex flex-row items-center justify-between">
            <CardTitle className="text-base">Class Result Sheet</CardTitle>
            <span className="text-xs text-muted-foreground">{data.results.length} Students</span>
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-3 text-center">Pos</th>
                  <th className="px-3 py-3">Student</th>
                  <th className="px-3 py-3">Admission No</th>
                  {data?.subjects.map((sub) => (
                    <th key={sub.id} className="px-2 py-3 text-center font-mono" title={sub.name}>
                      {sub.code}
                    </th>
                  ))}
                  <th className="px-3 py-3 text-center">Total</th>
                  <th className="px-3 py-3 text-center">Average</th>
                  <th className="px-3 py-3 text-center">P/F</th>
                  <th className="px-3 py-3 text-center">Status</th>
                  <th className="px-3 py-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((r) => (
                  <tr key={r.id} className="border-b last:border-0 hover:bg-muted/20">
                    <td className="px-3 py-2.5 text-center font-bold">{ordinal(r.position)}</td>
                    <td className="px-3 py-2.5 font-medium whitespace-nowrap">{r.studentName}</td>
                    <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap">
                      {r.admissionNo}
                    </td>
                    {data.subjects.map((sub) => {
                      const sr = r.subjects.find((x) => x.subjectId === sub.id);
                      return (
                        <td key={sub.id} className="px-2 py-2.5 text-center font-mono text-xs">
                          {sr ? (
                            sr.incomplete ? (
                              <span
                                className="text-amber-600 font-semibold"
                                title="Incomplete score"
                              >
                                INC
                              </span>
                            ) : (
                              <span>{sr.total}</span>
                            )
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2.5 text-center font-mono font-bold">{r.totalScore}</td>
                    <td className="px-3 py-2.5 text-center font-mono font-bold text-xs">
                      {r.average.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5 text-center text-xs">
                      <span className="text-emerald-700 font-semibold">{r.passed}</span> /{" "}
                      <span className="text-red-700 font-semibold">{r.failed}</span>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <Button asChild size="sm" variant="ghost">
                        <Link to="/report-cards/$studentId" params={{ studentId: r.studentId }}>
                          <FileText className="size-3.5" />
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        open={confirmPublish}
        onOpenChange={setConfirmPublish}
        title="Publish Class Results"
        description="Publishing results makes them immediately visible to students and parents on their respective portals. Are you sure you want to proceed?"
        confirmLabel="Publish Results"
        onConfirm={handlePublish}
      />

      <ConfirmDialog
        open={confirmLock}
        onOpenChange={setConfirmLock}
        title="Lock Class Results"
        description="Locking results will freeze all scores and prevent any modifications unless reopened by an administrator."
        confirmLabel="Lock Results"
        onConfirm={handleLock}
      />

      <ConfirmDialog
        open={reopenPrompt}
        onOpenChange={setReopenPrompt}
        title="Reopen Results for Revision"
        description="Provide a justification reason. This action will be audited and recorded."
        confirmLabel="Reopen Results"
        requireReason
        destructive
        onConfirm={handleReopen}
      />
    </div>
  );
}
