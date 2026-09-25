import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Check, CheckCircle2, Eye, FileText, Search, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { scoreService } from "@/services/scoreService";
import { sessionService } from "@/services/schoolService";
import { auditService } from "@/services/auditService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { ConfirmDialog, DataTable, fmtDate, SelectField } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import type { ScoreSubmission } from "@/types";

export const Route = createFileRoute("/_shell/score-review")({
  head: () => ({ meta: [{ title: "Score Review — GISS Portal" }] }),
  component: ScoreReviewPage,
});

function ScoreReviewPage() {
  const { user, hasRole } = useAuth();
  const canReview = hasRole("administrator", "exam_officer", "principal");
  const [filterStatus, setFilterStatus] = useState("");
  const [rejecting, setRejecting] = useState<ScoreSubmission | null>(null);
  const [viewingSheet, setViewingSheet] = useState<ReturnType<
    typeof scoreService.getScores
  > | null>(null);

  const { data, loading, refresh } = useLiveData(() => {
    const term = sessionService.currentTerm();
    const submissions = scoreService.getSubmissions({ termId: term?.id });
    const summaries = submissions.map((s) => scoreService.getSubmissionSummary(s));
    return { summaries, term };
  });

  const rows = (data?.summaries ?? []).filter((s) => {
    if (!filterStatus) return true;
    return s.submission.status === filterStatus;
  });

  async function handleVerify(sub: ScoreSubmission) {
    try {
      await scoreService.setStatus(sub.id, "verified");
      auditService.record({
        userId: user!.id,
        userName: user!.name,
        action: "Scores Verified",
        entity: "ScoreSubmission",
        description: `Verified scores for submission ${sub.id}`,
      });
      toast.success("Score submission verified");
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to verify scores");
    }
  }

  async function handleReject(reason: string) {
    if (!rejecting) return;
    try {
      await scoreService.setStatus(rejecting.id, "rejected", reason);
      auditService.record({
        userId: user!.id,
        userName: user!.name,
        action: "Scores Rejected",
        entity: "ScoreSubmission",
        description: `Rejected scores for submission ${rejecting.id}`,
        reason,
      });
      toast.success("Score submission rejected and returned to teacher");
      setRejecting(null);
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reject scores");
    }
  }

  function openPreview(sub: ScoreSubmission) {
    const sheet = scoreService.getScores({
      classSectionId: sub.classSectionId,
      subjectId: sub.subjectId,
      termId: sub.termId,
    });
    setViewingSheet(sheet);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Score Review"
        description="Verify and approve subject teacher score submissions before term results calculation."
      />

      <Card className="gap-0 py-0">
        <div className="border-b p-4 flex flex-wrap items-center gap-3">
          <div className="w-56">
            <SelectField
              value={filterStatus}
              onChange={setFilterStatus}
              allLabel="All Submission Statuses"
              options={[
                { value: "submitted", label: "Submitted" },
                { value: "verified", label: "Verified" },
                { value: "draft", label: "Draft" },
                { value: "rejected", label: "Rejected" },
              ]}
            />
          </div>
        </div>

        {loading ? (
          <TableSkeleton />
        ) : (
          <DataTable
            rows={rows}
            rowKey={(r) => r.submission.id}
            empty={<EmptyState title="No score sheets match the current filter" />}
            columns={[
              {
                header: "Class & Subject",
                cell: (r) => (
                  <div>
                    <p className="font-semibold text-foreground">{r.subject?.name}</p>
                    <p className="text-xs text-muted-foreground">{r.section?.name}</p>
                  </div>
                ),
              },
              {
                header: "Teacher",
                cell: (r) => (
                  <div>
                    <p className="text-sm font-medium">{r.teacher?.name ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">{r.teacher?.staffNo}</p>
                  </div>
                ),
              },
              {
                header: "Completion",
                cell: (r) => (
                  <div className="w-28 space-y-1">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>{r.completion}%</span>
                      <span>{r.studentCount} students</span>
                    </div>
                    <Progress value={r.completion} className="h-1.5" />
                  </div>
                ),
              },
              {
                header: "Status",
                cell: (r) => <StatusBadge status={r.submission.status} />,
              },
              {
                header: "Submitted At",
                cell: (r) => (
                  <span className="text-xs text-muted-foreground">
                    {r.submission.submittedAt ? fmtDate(r.submission.submittedAt) : "Not submitted"}
                  </span>
                ),
              },
              {
                header: "Actions",
                cell: (r) => (
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openPreview(r.submission)}>
                      <Eye className="mr-1 size-3.5" /> View
                    </Button>
                    {canReview && r.submission.status === "submitted" && (
                      <>
                        <Button
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 text-xs"
                          onClick={() => handleVerify(r.submission)}
                        >
                          <Check className="mr-1 size-3.5" /> Verify
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-destructive hover:bg-destructive/10 h-8 text-xs"
                          onClick={() => setRejecting(r.submission)}
                        >
                          Reject
                        </Button>
                      </>
                    )}
                  </div>
                ),
              },
            ]}
          />
        )}
      </Card>

      {/* Reject with required reason dialog */}
      <ConfirmDialog
        open={!!rejecting}
        onOpenChange={(o) => (!o ? setRejecting(null) : null)}
        title="Reject Score Sheet"
        description="Provide a clear reason for the subject teacher explaining what corrections are needed."
        confirmLabel="Reject Submission"
        destructive
        requireReason
        onConfirm={handleReject}
      />

      {/* Sheet Preview Dialog */}
      <Dialog open={!!viewingSheet} onOpenChange={(o) => (!o ? setViewingSheet(null) : null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Score Sheet Preview</DialogTitle>
          </DialogHeader>
          {viewingSheet && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b pb-2 text-sm">
                <span>Total Roster: {viewingSheet.rows.length} students</span>
                <StatusBadge status={viewingSheet.status} />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b bg-muted/40 text-left text-muted-foreground uppercase">
                      <th className="p-2">#</th>
                      <th className="p-2">Student</th>
                      <th className="p-2">Admission No</th>
                      <th className="p-2 text-center">Total</th>
                      <th className="p-2 text-center">Grade</th>
                      <th className="p-2 text-center">State</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewingSheet.rows.map((row, idx) => (
                      <tr key={row.studentId} className="border-b last:border-0">
                        <td className="p-2 text-muted-foreground">{idx + 1}</td>
                        <td className="p-2 font-medium">{row.name}</td>
                        <td className="p-2 font-mono">{row.admissionNo}</td>
                        <td className="p-2 text-center font-bold font-mono">{row.total}</td>
                        <td className="p-2 text-center font-bold">{row.grade}</td>
                        <td className="p-2 text-center">
                          {row.incomplete ? (
                            <span className="text-amber-600 font-medium">Incomplete</span>
                          ) : (
                            <span className="text-emerald-600 font-medium">Complete</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewingSheet(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
