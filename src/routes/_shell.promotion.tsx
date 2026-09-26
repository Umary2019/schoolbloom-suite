import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCheck,
  CheckCircle2,
  Download,
  GraduationCap,
  History,
  RotateCcw,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { promotionService } from "@/services/promotionService";
import { classService, sessionService, settingsService } from "@/services/schoolService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, SelectField, downloadCsv, fmtDate, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ID, PromotionAction, PromotionRecord } from "@/types";
import type { PromotionCandidate } from "@/repositories/types";

export const Route = createFileRoute("/_shell/promotion")({
  head: () => ({ meta: [{ title: "Student Promotion & Progression — GISS Portal" }] }),
  component: PromotionPage,
});

function PromotionPage() {
  const { hasRole } = useAuth();
  const canPromote = hasRole("administrator", "principal", "exam_officer");

  const [activeTab, setActiveTab] = useState<"batch" | "history">("batch");

  // Selection states
  const [fromSessionId, setFromSessionId] = useState<string>("");
  const [toSessionId, setToSessionId] = useState<string>("");
  const [fromSectionId, setFromSectionId] = useState<string>("");
  const [toSectionId, setToSectionId] = useState<string>("");
  const [evalTermId, setEvalTermId] = useState<string>("");

  // Candidates & row decisions
  const [candidates, setCandidates] = useState<PromotionCandidate[]>([]);
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [rowDecisions, setRowDecisions] = useState<
    Record<string, { action: PromotionAction; targetSectionId: string; remarks: string }>
  >({});
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<ID>>(new Set());

  // Batch confirmation modal
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [batchRemarks, setBatchRemarks] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Single promotion modal
  const [singleCandidate, setSingleCandidate] = useState<PromotionCandidate | null>(null);
  const [singleAction, setSingleAction] = useState<PromotionAction>("promoted");
  const [singleTargetSection, setSingleTargetSection] = useState("");
  const [singleRemarks, setSingleRemarks] = useState("");

  // History filtering
  const [historyStatusFilter, setHistoryStatusFilter] = useState<string>("");
  const [historySessionFilter, setHistorySessionFilter] = useState<string>("");

  useEffect(() => {
    void promotionService.syncFromSupabase();
  }, []);

  const { data, loading, refresh } = useLiveData(() => {
    const classes = classService.getClasses();
    const sections = classService.getSections();
    const promotions = promotionService.getPromotions();
    const sessions = sessionService.getSessions();
    const currentSession = sessionService.currentSession();
    const terms = sessionService.getTerms();
    const settings = settingsService.getSettings();
    return { classes, sections, promotions, sessions, currentSession, terms, settings };
  });

  // Initialize source session and sections when data arrives
  useEffect(() => {
    if (!data) return;
    if (!fromSessionId && data.currentSession) {
      setFromSessionId(data.currentSession.id);
    }
    if (!fromSectionId && data.sections.length > 0) {
      setFromSectionId(data.sections[0].id);
    }
  }, [data, fromSessionId, fromSectionId]);

  // Load candidate students whenever source section, session, or term changes
  useEffect(() => {
    if (!fromSectionId || !fromSessionId) return;
    let isCancelled = false;

    async function loadCandidates() {
      setCandidatesLoading(true);
      try {
        const passMark = data?.settings?.passMark ?? 50;
        const list = await promotionService.getCandidates({
          fromSectionId,
          fromSessionId,
          termId: evalTermId || undefined,
          passMark,
        });

        if (isCancelled) return;
        setCandidates(list);

        // Prepopulate row decisions
        const initialDecisions: Record<
          string,
          { action: PromotionAction; targetSectionId: string; remarks: string }
        > = {};
        list.forEach((c) => {
          initialDecisions[c.studentId] = {
            action: c.recommendedDecision,
            targetSectionId: toSectionId || c.currentSectionId,
            remarks: "",
          };
        });
        setRowDecisions(initialDecisions);
        setSelectedStudentIds(new Set());
      } catch (err) {
        if (!isCancelled) {
          toast.error(err instanceof Error ? err.message : "Failed to load candidate students");
        }
      } finally {
        if (!isCancelled) setCandidatesLoading(false);
      }
    }

    void loadCandidates();

    return () => {
      isCancelled = true;
    };
  }, [fromSectionId, fromSessionId, evalTermId, toSectionId, data?.settings?.passMark]);

  // Destination sections matching selection
  const destinationSectionOptions = useMemo(() => {
    if (!data) return [];
    return data.sections.map((s) => {
      const cls = data.classes.find((c) => c.id === s.classId);
      return {
        value: s.id,
        label: cls ? `${cls.name} — ${s.name}` : s.name,
      };
    });
  }, [data]);

  // Selection toggle
  function toggleAll() {
    if (selectedStudentIds.size === candidates.length) {
      setSelectedStudentIds(new Set());
    } else {
      setSelectedStudentIds(new Set(candidates.map((c) => c.studentId)));
    }
  }

  function toggleOne(id: ID) {
    const next = new Set(selectedStudentIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedStudentIds(next);
  }

  // Bulk action assignment for selected
  function applyActionToSelected(action: PromotionAction) {
    if (selectedStudentIds.size === 0) {
      toast.error("Please select students first");
      return;
    }
    setRowDecisions((prev) => {
      const updated = { ...prev };
      selectedStudentIds.forEach((id) => {
        const cur = updated[id] || { action, targetSectionId: toSectionId, remarks: "" };
        updated[id] = {
          ...cur,
          action,
          targetSectionId:
            action === "repeated" ? fromSectionId : cur.targetSectionId || toSectionId,
        };
      });
      return updated;
    });
    toast.success(`Marked ${selectedStudentIds.size} student(s) as ${action}`);
  }

  // Confirm and execute batch promotion
  async function handleExecuteBatch() {
    if (!fromSessionId || !toSessionId) {
      toast.error("Please select both source and destination academic sessions");
      return;
    }

    if (selectedStudentIds.size === 0) {
      toast.error("No students selected for promotion");
      return;
    }

    const selectedCandidates = candidates.filter((c) => selectedStudentIds.has(c.studentId));

    // Validate destination section for promoted / repeated
    for (const c of selectedCandidates) {
      const dec = rowDecisions[c.studentId];
      if (
        (dec.action === "promoted" || dec.action === "repeated") &&
        !dec.targetSectionId &&
        !toSectionId
      ) {
        toast.error(`Please assign a destination section for ${c.studentName}`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const recordsToProcess = selectedCandidates.map((c) => {
        const dec = rowDecisions[c.studentId];
        return {
          studentId: c.studentId,
          fromEnrollmentId: c.enrollmentId,
          fromSectionId: c.currentSectionId,
          toSectionId:
            dec.action === "repeated"
              ? c.currentSectionId
              : dec.action === "promoted"
                ? dec.targetSectionId || toSectionId
                : undefined,
          fromSessionId,
          toSessionId,
          averageScore: c.termResult?.averageScore ?? 0,
          action: dec.action,
          reason: dec.remarks.trim() || batchRemarks.trim() || undefined,
        };
      });

      const res = await promotionService.bulkPromote(recordsToProcess, "usr-admin");

      if (res.failed > 0) {
        toast.warning(
          `Processed ${res.successful} student(s) successfully, but ${res.failed} encountered issues.`,
        );
      } else {
        toast.success(`Successfully processed progression for ${res.successful} student(s).`);
      }

      setConfirmModalOpen(false);
      setBatchRemarks("");
      setSelectedStudentIds(new Set());
      refresh();

      // Reload candidates
      const passMark = data?.settings?.passMark ?? 50;
      const list = await promotionService.getCandidates({
        fromSectionId,
        fromSessionId,
        termId: evalTermId || undefined,
        passMark,
      });
      setCandidates(list);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Promotion batch processing failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  // Single candidate promotion
  function openSingleDialog(c: PromotionCandidate) {
    setSingleCandidate(c);
    const existing = rowDecisions[c.studentId];
    setSingleAction(existing?.action || c.recommendedDecision);
    setSingleTargetSection(
      existing?.targetSectionId ||
        (c.recommendedDecision === "repeated" ? fromSectionId : toSectionId),
    );
    setSingleRemarks(existing?.remarks || "");
  }

  async function handleSingleExecute(e: React.FormEvent) {
    e.preventDefault();
    if (!singleCandidate || !fromSessionId || !toSessionId) {
      toast.error("Please ensure source and destination sessions are selected");
      return;
    }

    if ((singleAction === "promoted" || singleAction === "repeated") && !singleTargetSection) {
      toast.error("Please select a target class section");
      return;
    }

    try {
      await promotionService.promoteStudent(
        singleCandidate.studentId,
        singleCandidate.currentSectionId,
        singleAction === "repeated" ? fromSectionId : singleTargetSection || undefined,
        fromSessionId,
        toSessionId,
        singleCandidate.termResult?.averageScore ?? 0,
        "usr-admin",
        singleRemarks.trim() || undefined,
        singleAction,
        singleCandidate.enrollmentId,
      );

      toast.success(`Progression recorded for ${singleCandidate.studentName}`);
      setSingleCandidate(null);
      refresh();

      // Refresh candidate row
      const passMark = data?.settings?.passMark ?? 50;
      const list = await promotionService.getCandidates({
        fromSectionId,
        fromSessionId,
        termId: evalTermId || undefined,
        passMark,
      });
      setCandidates(list);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Promotion failed");
    }
  }

  // Export history to CSV
  function exportHistoryCsv() {
    if (!data) return;
    const headers = [
      "Date",
      "Student ID",
      "From Session",
      "To Session",
      "Decision",
      "Average Score",
      "Remarks",
      "Approved By",
    ];

    const rows = filteredHistory.map((p) => [
      p.decisionDate,
      p.studentId,
      data.sessions.find((s) => s.id === p.fromSessionId)?.name ?? p.fromSessionId,
      data.sessions.find((s) => s.id === p.toSessionId)?.name ?? p.toSessionId,
      p.status.toUpperCase(),
      p.averageScore.toFixed(1),
      p.remarks ?? "",
      p.approvedBy,
    ]);

    downloadCsv("student-promotion-history.csv", toCsv(headers, rows));
    toast.success("Promotion history exported to CSV");
  }

  // Filtered history list
  const filteredHistory = useMemo(() => {
    if (!data) return [];
    return data.promotions.filter((p) => {
      const matchesStatus = !historyStatusFilter || p.status === historyStatusFilter;
      const matchesSession =
        !historySessionFilter ||
        p.fromSessionId === historySessionFilter ||
        p.toSessionId === historySessionFilter;
      return matchesStatus && matchesSession;
    });
  }, [data, historyStatusFilter, historySessionFilter]);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Student Promotion & Progression"
          description="Loading progression register…"
        />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  const selectedCount = selectedStudentIds.size;
  const unapprovedInSelection = candidates
    .filter((c) => selectedStudentIds.has(c.studentId))
    .filter((c) => !c.termResult?.isOfficial);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Promotion & Progression"
        description="Review student academic achievement from authoritative term results and process seamless progression into subsequent academic sessions."
        action={
          <div className="flex gap-2">
            {activeTab === "history" && (
              <Button variant="outline" size="sm" onClick={exportHistoryCsv}>
                <Download className="mr-1.5 size-4" /> Export CSV
              </Button>
            )}
          </div>
        }
      />

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "batch" | "history")}>
        <TabsList className="mb-4">
          <TabsTrigger value="batch" className="gap-2">
            <Users className="size-4" /> Batch Progression Review
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2">
            <History className="size-4" /> Progression History ({data.promotions.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: BATCH REVIEW & PROMOTION */}
        <TabsContent value="batch" className="space-y-6">
          {/* Controls Card */}
          <Card>
            <CardContent className="pt-6">
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                {/* 1. Source Session */}
                <div>
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">
                    Source Session
                  </Label>
                  <SelectField
                    value={fromSessionId}
                    onChange={setFromSessionId}
                    options={data.sessions.map((s) => ({
                      value: s.id,
                      label: `${s.name}${s.current ? " (Current)" : ""}`,
                    }))}
                    placeholder="Select session"
                  />
                </div>

                {/* 2. Source Class & Section */}
                <div>
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">
                    Current Section
                  </Label>
                  <SelectField
                    value={fromSectionId}
                    onChange={setFromSectionId}
                    options={data.sections.map((s) => {
                      const cls = data.classes.find((c) => c.id === s.classId);
                      return {
                        value: s.id,
                        label: cls ? `${cls.name} — ${s.name}` : s.name,
                      };
                    })}
                    placeholder="Select section"
                  />
                </div>

                {/* 3. Result Evaluation Term */}
                <div>
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">
                    Evaluation Term
                  </Label>
                  <SelectField
                    value={evalTermId}
                    onChange={setEvalTermId}
                    options={[
                      { value: "", label: "Latest Official Term" },
                      ...data.terms
                        .filter((t) => !fromSessionId || t.sessionId === fromSessionId)
                        .map((t) => ({ value: t.id, label: t.name })),
                    ]}
                    placeholder="Latest term"
                  />
                </div>

                {/* 4. Destination Session */}
                <div>
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">
                    Destination Session
                  </Label>
                  <SelectField
                    value={toSessionId}
                    onChange={setToSessionId}
                    options={data.sessions.map((s) => ({
                      value: s.id,
                      label: s.name,
                    }))}
                    placeholder="Select next session"
                  />
                </div>

                {/* 5. Default Destination Section */}
                <div>
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">
                    Default Target Section
                  </Label>
                  <SelectField
                    value={toSectionId}
                    onChange={setToSectionId}
                    options={destinationSectionOptions}
                    placeholder="Auto destination"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Bulk Action Toolbar */}
          {canPromote && candidates.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-3 text-sm">
              <div className="flex items-center gap-2">
                <Checkbox
                  checked={selectedCount === candidates.length && candidates.length > 0}
                  onCheckedChange={toggleAll}
                  aria-label="Select all students"
                />
                <span className="font-medium text-foreground">
                  {selectedCount} of {candidates.length} student(s) selected
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={selectedCount === 0}
                  onClick={() => applyActionToSelected("promoted")}
                >
                  <ArrowRight className="mr-1.5 size-3.5 text-emerald-600" /> Mark Promoted
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={selectedCount === 0}
                  onClick={() => applyActionToSelected("repeated")}
                >
                  <RotateCcw className="mr-1.5 size-3.5 text-amber-600" /> Mark Repeated
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={selectedCount === 0}
                  onClick={() => applyActionToSelected("graduated")}
                >
                  <GraduationCap className="mr-1.5 size-3.5 text-blue-600" /> Mark Graduated
                </Button>
                <Button
                  size="sm"
                  disabled={selectedCount === 0}
                  onClick={() => setConfirmModalOpen(true)}
                  className="bg-primary text-primary-foreground font-semibold"
                >
                  <CheckCheck className="mr-1.5 size-4" /> Process Selected ({selectedCount})
                </Button>
              </div>
            </div>
          )}

          {/* Candidates Table */}
          {candidatesLoading ? (
            <TableSkeleton rows={6} cols={6} />
          ) : candidates.length === 0 ? (
            <EmptyState
              title="No active enrollments found"
              description="No active students are currently enrolled in this class section for the selected academic session."
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border bg-card shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <Checkbox
                        checked={selectedCount === candidates.length}
                        onCheckedChange={toggleAll}
                        aria-label="Select all"
                      />
                    </th>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Admission No</th>
                    <th className="px-4 py-3">Academic Results</th>
                    <th className="px-4 py-3">Result Status</th>
                    <th className="px-4 py-3">Progression Decision</th>
                    <th className="px-4 py-3">Target Section</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {candidates.map((c) => {
                    const isSelected = selectedStudentIds.has(c.studentId);
                    const dec = rowDecisions[c.studentId] || {
                      action: c.recommendedDecision,
                      targetSectionId: toSectionId,
                      remarks: "",
                    };
                    const res = c.termResult;

                    return (
                      <tr
                        key={c.studentId}
                        className={isSelected ? "bg-primary/5" : "hover:bg-muted/30"}
                      >
                        <td className="px-4 py-3">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleOne(c.studentId)}
                            aria-label={`Select ${c.studentName}`}
                          />
                        </td>
                        <td className="px-4 py-3 font-medium text-foreground">
                          <div>{c.studentName}</div>
                          {c.existingDecision && (
                            <div className="text-xs text-muted-foreground">
                              Prev:{" "}
                              <span className="font-semibold uppercase">{c.existingDecision}</span>
                              {c.existingTargetSectionName
                                ? ` → ${c.existingTargetSectionName}`
                                : ""}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                          {c.admissionNo}
                        </td>
                        <td className="px-4 py-3">
                          {res ? (
                            <div>
                              <span className="font-semibold text-foreground">
                                {res.averageScore !== undefined
                                  ? `${res.averageScore.toFixed(1)}%`
                                  : "N/A"}
                              </span>{" "}
                              <span className="text-xs text-muted-foreground">
                                (Passed {res.subjectsPassed}/{res.subjectsTaken})
                              </span>
                              {res.overallPosition !== undefined && (
                                <div className="text-xs text-muted-foreground">
                                  Pos: {res.overallPosition}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">No term record</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {res ? (
                            res.isOfficial ? (
                              <Badge
                                variant="outline"
                                className="border-emerald-300 bg-emerald-50 text-emerald-800 text-[11px]"
                              >
                                <CheckCircle2 className="mr-1 size-3" /> {res.status}
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="border-amber-300 bg-amber-50 text-amber-800 text-[11px]"
                              >
                                <AlertTriangle className="mr-1 size-3" /> {res.status}
                              </Badge>
                            )
                          ) : (
                            <Badge variant="outline" className="text-[11px] text-muted-foreground">
                              PENDING
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={dec.action}
                            onChange={(e) => {
                              const val = e.target.value as PromotionAction;
                              setRowDecisions((prev) => ({
                                ...prev,
                                [c.studentId]: {
                                  ...dec,
                                  action: val,
                                  targetSectionId:
                                    val === "repeated"
                                      ? fromSectionId
                                      : dec.targetSectionId || toSectionId,
                                },
                              }));
                            }}
                            className="h-8 rounded border bg-background px-2 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                          >
                            <option value="promoted">PROMOTED</option>
                            <option value="repeated">REPEATED</option>
                            <option value="graduated">GRADUATED</option>
                            <option value="not_promoted">NOT PROMOTED</option>
                            <option value="withdrawn">WITHDRAWN</option>
                            <option value="transferred">TRANSFERRED</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          {dec.action === "promoted" || dec.action === "repeated" ? (
                            <select
                              value={dec.targetSectionId || toSectionId}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRowDecisions((prev) => ({
                                  ...prev,
                                  [c.studentId]: {
                                    ...dec,
                                    targetSectionId: val,
                                  },
                                }));
                              }}
                              className="h-8 max-w-[160px] rounded border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                            >
                              <option value="">Select section</option>
                              {destinationSectionOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs text-muted-foreground italic">N/A</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button size="sm" variant="ghost" onClick={() => openSingleDialog(c)}>
                            Review
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        {/* TAB 2: PROMOTION HISTORY */}
        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-wrap items-center gap-4">
                <div className="w-48">
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">
                    Filter By Session
                  </Label>
                  <SelectField
                    value={historySessionFilter}
                    onChange={setHistorySessionFilter}
                    options={[
                      { value: "", label: "All Sessions" },
                      ...data.sessions.map((s) => ({ value: s.id, label: s.name })),
                    ]}
                    placeholder="All sessions"
                  />
                </div>
                <div className="w-48">
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">
                    Filter By Decision
                  </Label>
                  <SelectField
                    value={historyStatusFilter}
                    onChange={setHistoryStatusFilter}
                    options={[
                      { value: "", label: "All Decisions" },
                      { value: "promoted", label: "Promoted" },
                      { value: "repeated", label: "Repeated" },
                      { value: "graduated", label: "Graduated" },
                      { value: "withdrawn", label: "Withdrawn" },
                      { value: "transferred", label: "Transferred" },
                      { value: "not_promoted", label: "Not Promoted" },
                    ]}
                    placeholder="All decisions"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {filteredHistory.length === 0 ? (
            <EmptyState
              title="No progression records found"
              description="No promotion records match the specified filters."
            />
          ) : (
            <DataTable
              rows={filteredHistory}
              rowKey={(p) => p.id}
              columns={[
                {
                  header: "Date",
                  cell: (p) => fmtDate(p.decisionDate),
                },
                {
                  header: "Student ID",
                  cell: (p) => (
                    <span className="font-mono text-xs text-muted-foreground">
                      {p.studentId.slice(0, 8)}…
                    </span>
                  ),
                },
                {
                  header: "From Session",
                  cell: (p) =>
                    data.sessions.find((s) => s.id === p.fromSessionId)?.name ?? p.fromSessionId,
                },
                {
                  header: "To Session",
                  cell: (p) =>
                    data.sessions.find((s) => s.id === p.toSessionId)?.name ?? p.toSessionId,
                },
                {
                  header: "Decision",
                  cell: (p) => <StatusBadge status={p.status} />,
                },
                {
                  header: "Average",
                  cell: (p) => (p.averageScore > 0 ? `${p.averageScore.toFixed(1)}%` : "—"),
                },
                {
                  header: "Remarks / Reason",
                  cell: (p) => (
                    <span className="truncate max-w-[200px] text-xs text-muted-foreground">
                      {p.remarks || "—"}
                    </span>
                  ),
                },
              ]}
            />
          )}
        </TabsContent>
      </Tabs>

      {/* CONFIRMATION BATCH MODAL */}
      <Dialog open={confirmModalOpen} onOpenChange={setConfirmModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Confirm Promotion Batch</DialogTitle>
            <DialogDescription>
              Please verify the academic progression summary before committing records to the
              database.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-sm">
            <div className="rounded-lg border bg-muted/40 p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Students Selected:</span>
                <span className="font-semibold text-foreground">{selectedCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Source Academic Session:</span>
                <span className="font-medium text-foreground">
                  {data.sessions.find((s) => s.id === fromSessionId)?.name ?? fromSessionId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Destination Session:</span>
                <span className="font-medium text-foreground">
                  {data.sessions.find((s) => s.id === toSessionId)?.name ?? toSessionId}
                </span>
              </div>
            </div>

            {unapprovedInSelection.length > 0 && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900 text-xs">
                <AlertTriangle className="size-4 shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <span className="font-semibold">Notice:</span> {unapprovedInSelection.length} of
                  the selected student(s) have unapproved, draft, or missing official term results.
                </div>
              </div>
            )}

            <div>
              <Label className="text-xs font-semibold uppercase text-muted-foreground">
                Batch Remarks (Optional)
              </Label>
              <Textarea
                value={batchRemarks}
                onChange={(e) => setBatchRemarks(e.target.value)}
                placeholder="e.g. End of 2025/2026 Academic Session promotion board decisions."
                rows={3}
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setConfirmModalOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button onClick={handleExecuteBatch} disabled={isSubmitting}>
              {isSubmitting ? "Processing…" : `Confirm & Promote (${selectedCount})`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* SINGLE CANDIDATE MODAL */}
      <Dialog open={!!singleCandidate} onOpenChange={(open) => !open && setSingleCandidate(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Evaluate Academic Progression</DialogTitle>
            <DialogDescription>
              {singleCandidate?.studentName} ({singleCandidate?.admissionNo})
            </DialogDescription>
          </DialogHeader>

          {singleCandidate && (
            <form onSubmit={handleSingleExecute} className="space-y-4 py-2">
              <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Current Section:</span>
                  <span className="font-medium">{singleCandidate.currentSectionName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Average Score:</span>
                  <span className="font-semibold">
                    {singleCandidate.termResult?.averageScore !== undefined
                      ? `${singleCandidate.termResult.averageScore.toFixed(1)}%`
                      : "N/A"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Result Status:</span>
                  <span className="font-medium">
                    {singleCandidate.termResult?.status || "PENDING"}
                  </span>
                </div>
              </div>

              <div>
                <Label>Progression Decision</Label>
                <select
                  value={singleAction}
                  onChange={(e) => setSingleAction(e.target.value as PromotionAction)}
                  className="mt-1 w-full rounded border bg-background px-3 py-2 text-sm"
                >
                  <option value="promoted">PROMOTED</option>
                  <option value="repeated">REPEATED</option>
                  <option value="graduated">GRADUATED</option>
                  <option value="not_promoted">NOT PROMOTED</option>
                  <option value="withdrawn">WITHDRAWN</option>
                  <option value="transferred">TRANSFERRED</option>
                </select>
              </div>

              {(singleAction === "promoted" || singleAction === "repeated") && (
                <div>
                  <Label>Destination Section</Label>
                  <SelectField
                    value={singleTargetSection}
                    onChange={setSingleTargetSection}
                    options={destinationSectionOptions}
                    placeholder="Select target section"
                  />
                </div>
              )}

              <div>
                <Label>Remarks / Reasons</Label>
                <Textarea
                  value={singleRemarks}
                  onChange={(e) => setSingleRemarks(e.target.value)}
                  placeholder="Enter specific reasons or board comments"
                  rows={2}
                />
              </div>

              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={() => setSingleCandidate(null)}>
                  Cancel
                </Button>
                <Button type="submit">Save Progression</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
