import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Lock, Save, Send, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { scoreService } from "@/services/scoreService";
import { assessmentService } from "@/services/assessmentService";
import { subjectService, sessionService } from "@/services/schoolService";
import { auditService } from "@/services/auditService";
import { sectionsFor, sectionOptions, subjectIdsFor } from "@/lib/scope";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { SelectField } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { validateScore } from "@/lib/engine";
import type { ID } from "@/types";

export const Route = createFileRoute("/_shell/scores")({
  head: () => ({ meta: [{ title: "Score Entry — GISS Portal" }] }),
  component: ScoreEntryPage,
});

interface EditableRow {
  studentId: ID;
  name: string;
  admissionNo: string;
  values: Record<ID, number | null>;
  errors: Record<ID, string | null>;
  total: number;
  grade: string;
  incomplete: boolean;
}

function ScoreEntryPage() {
  const { user } = useAuth();
  const [selectedSection, setSelectedSection] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<EditableRow[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data, loading, refresh } = useLiveData(() => {
    const sections = sectionsFor(user);
    const term = sessionService.currentTerm();
    const activeSection = selectedSection || sections[0]?.id || "";
    const allowedSubjectIds = subjectIdsFor(user, activeSection);
    const sectionSubjects = activeSection
      ? subjectService
          .getForSection(activeSection)
          .filter((s) => allowedSubjectIds.length === 0 || allowedSubjectIds.includes(s.id))
      : [];
    const components = assessmentService.getComponents();
    const activeSubject = selectedSubject || sectionSubjects[0]?.id || "";

    const sheet =
      activeSection && activeSubject && term
        ? scoreService.getScores({
            classSectionId: activeSection,
            subjectId: activeSubject,
            termId: term.id,
          })
        : null;

    return {
      sections,
      subjects: sectionSubjects,
      term,
      components,
      sheet,
      activeSection,
      activeSubject,
    };
  }, [user?.id, selectedSection, selectedSubject]);

  // Keep selection synchronized
  useEffect(() => {
    if (data?.activeSection && selectedSection !== data.activeSection) {
      setSelectedSection(data.activeSection);
    }
    if (data?.activeSubject && selectedSubject !== data.activeSubject) {
      setSelectedSubject(data.activeSubject);
    }
  }, [data?.activeSection, data?.activeSubject, selectedSection, selectedSubject]);

  // Initialize sheet rows into local editable state
  useEffect(() => {
    if (!data?.sheet || !data.components) return;
    const initialRows: EditableRow[] = data.sheet.rows.map((r) => {
      const errs: Record<ID, string | null> = {};
      data.components.forEach((c) => {
        errs[c.id] = validateScore(r.values[c.id], c);
      });
      return {
        ...r,
        errors: errs,
      };
    });
    setRows(initialRows);
    setIsDirty(false);
  }, [data?.sheet, data?.components]);

  function handleScoreChange(studentId: ID, componentId: ID, rawVal: string) {
    if (!data?.components) return;
    const comp = data.components.find((c) => c.id === componentId);
    if (!comp) return;

    let numVal: number | null = null;
    if (rawVal.trim() !== "") {
      numVal = Number(rawVal);
    }

    const err = validateScore(numVal, comp);

    setRows((prev) =>
      prev.map((row) => {
        if (row.studentId !== studentId) return row;
        const newValues = { ...row.values, [componentId]: numVal };
        const newErrors = { ...row.errors, [componentId]: err };

        // Recalculate student total & grade on the fly
        let total = 0;
        let incomplete = false;
        data.components.forEach((c) => {
          const v = newValues[c.id];
          if (v === null || v === undefined || Number.isNaN(v)) {
            incomplete = true;
          } else {
            total += v;
          }
        });

        // Simple default grading
        let grade = "-";
        if (!incomplete) {
          if (total >= 70) grade = "A";
          else if (total >= 60) grade = "B";
          else if (total >= 50) grade = "C";
          else if (total >= 45) grade = "D";
          else if (total >= 40) grade = "E";
          else grade = "F";
        }

        return {
          ...row,
          values: newValues,
          errors: newErrors,
          total,
          grade,
          incomplete,
        };
      }),
    );
    setIsDirty(true);
  }

  const hasAnyErrors = useMemo(() => {
    return rows.some((r) => Object.values(r.errors).some((e) => e !== null));
  }, [rows]);

  const isComplete = useMemo(() => {
    return (
      rows.length > 0 && rows.every((r) => !r.incomplete && !Object.values(r.errors).some(Boolean))
    );
  }, [rows]);

  const isLocked = useMemo(() => {
    const s = data?.sheet?.status;
    return s === "verified" || s === "locked" || s === "published";
  }, [data?.sheet?.status]);

  async function handleSaveDraft() {
    if (!data?.sheet || !data.term || !user) return;
    if (hasAnyErrors) {
      toast.error("Please fix invalid score values before saving.");
      return;
    }
    setBusy(true);
    try {
      await scoreService.saveScores(
        {
          classSectionId: data.sheet.classSectionId,
          subjectId: data.sheet.subjectId,
          termId: data.term.id,
          teacherId: user.linkedId || user.id,
        },
        rows.map((r) => ({ studentId: r.studentId, values: r.values })),
      );
      toast.success("Scores draft saved successfully");
      setIsDirty(false);
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save draft");
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit() {
    if (!data?.sheet || !data.term || !user) return;
    if (hasAnyErrors) {
      toast.error("Please fix score validation errors before submitting.");
      return;
    }
    if (!isComplete) {
      toast.error("Every student must have all assessment scores entered before submitting.");
      return;
    }

    setBusy(true);
    try {
      // Save latest entries first
      await scoreService.saveScores(
        {
          classSectionId: data.sheet.classSectionId,
          subjectId: data.sheet.subjectId,
          termId: data.term.id,
          teacherId: user.linkedId || user.id,
        },
        rows.map((r) => ({ studentId: r.studentId, values: r.values })),
      );

      await scoreService.submitScores({
        classSectionId: data.sheet.classSectionId,
        subjectId: data.sheet.subjectId,
        termId: data.term.id,
      });

      auditService.record({
        userId: user.id,
        userName: user.name,
        action: "Scores Submitted",
        entity: "ScoreSubmission",
        description: `Submitted scores for ${data.sheet.classSectionId} (${data.sheet.subjectId})`,
      });

      toast.success("Score sheet submitted to Examination Officer for verification");
      setIsDirty(false);
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Submission failed");
    } finally {
      setBusy(false);
    }
  }

  const filteredRows = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter(
      (r) => r.name.toLowerCase().includes(term) || r.admissionNo.toLowerCase().includes(term),
    );
  }, [rows, q]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Score Entry"
        description="Spreadsheet continuous assessment and examination marks entry."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {data?.sheet && <StatusBadge status={data.sheet.status} />}
            {!isLocked && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSaveDraft}
                  disabled={busy || !isDirty}
                >
                  <Save className="mr-1.5 size-4" /> Save Draft
                </Button>
                <Button
                  size="sm"
                  onClick={handleSubmit}
                  disabled={busy || hasAnyErrors || !isComplete}
                >
                  <Send className="mr-1.5 size-4" /> Submit Sheet
                </Button>
              </>
            )}
          </div>
        }
      />

      {data?.sheet?.submission?.status === "rejected" && data.sheet.submission.rejectionReason && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200 flex items-start gap-2">
          <AlertCircle className="size-5 shrink-0 text-red-600 mt-0.5" />
          <div>
            <p className="font-semibold">Score Sheet Rejected for Revision</p>
            <p className="mt-1">{data.sheet.submission.rejectionReason}</p>
          </div>
        </div>
      )}

      {isLocked && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200 flex items-center gap-2">
          <Lock className="size-5 text-amber-700 shrink-0" />
          <span>This score sheet has been verified/locked. Further edits are disabled.</span>
        </div>
      )}

      {loading ? (
        <TableSkeleton />
      ) : (
        <>
          <Card>
            <CardContent className="grid gap-3 pt-6 sm:grid-cols-2 lg:grid-cols-4">
              <div className="grid gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Class Arm</label>
                <SelectField
                  value={selectedSection}
                  onChange={(v) => {
                    setSelectedSection(v);
                    setSelectedSubject("");
                  }}
                  options={sectionOptions(data?.sections ?? [])}
                />
              </div>
              <div className="grid gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Subject</label>
                <SelectField
                  value={selectedSubject}
                  onChange={setSelectedSubject}
                  options={(data?.subjects ?? []).map((s) => ({
                    value: s.id,
                    label: `${s.name} (${s.code})`,
                  }))}
                />
              </div>
              <div className="grid gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Academic Term</label>
                <Input
                  value={data?.term?.name ?? "Current Term"}
                  disabled
                  className="bg-muted/50"
                />
              </div>
              <div className="grid gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Filter Students</label>
                <Input
                  placeholder="Filter student list..."
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="gap-0 py-0">
            {rows.length === 0 ? (
              <EmptyState
                title="No students found"
                description="Select an assigned class arm and subject above to enter scores."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">Student</th>
                      <th className="px-4 py-3">Admission No</th>
                      {data?.components.map((c) => (
                        <th key={c.id} className="px-3 py-3 text-center">
                          {c.shortName}{" "}
                          <span className="text-[10px] text-muted-foreground">({c.maxScore})</span>
                        </th>
                      ))}
                      <th className="px-3 py-3 text-center">Total (100)</th>
                      <th className="px-3 py-3 text-center">Grade</th>
                      <th className="px-3 py-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map((row, idx) => (
                      <tr key={row.studentId} className="border-b last:border-0 hover:bg-muted/20">
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">{idx + 1}</td>
                        <td className="px-4 py-2.5 font-medium whitespace-nowrap">{row.name}</td>
                        <td className="px-4 py-2.5 font-mono text-xs whitespace-nowrap">
                          {row.admissionNo}
                        </td>
                        {data?.components.map((c) => {
                          const val = row.values[c.id];
                          const err = row.errors[c.id];
                          return (
                            <td key={c.id} className="px-2 py-2 text-center">
                              <div className="inline-block relative">
                                <Input
                                  type="number"
                                  min={0}
                                  max={c.maxScore}
                                  disabled={isLocked}
                                  value={val === null || val === undefined ? "" : val}
                                  onChange={(e) =>
                                    handleScoreChange(row.studentId, c.id, e.target.value)
                                  }
                                  className={`w-16 h-8 text-center font-mono font-semibold text-xs ${
                                    err
                                      ? "border-destructive bg-destructive/10 text-destructive"
                                      : ""
                                  }`}
                                />
                                {err && (
                                  <div
                                    title={err}
                                    className="absolute -top-1.5 -right-1.5 size-3.5 rounded-full bg-destructive text-white flex items-center justify-center text-[9px] font-bold cursor-help"
                                  >
                                    !
                                  </div>
                                )}
                              </div>
                            </td>
                          );
                        })}
                        <td className="px-3 py-2 text-center font-mono font-bold text-sm">
                          {row.total}
                        </td>
                        <td className="px-3 py-2 text-center font-bold">
                          <span
                            className={`rounded px-2 py-0.5 text-xs ${
                              row.grade === "A"
                                ? "bg-emerald-100 text-emerald-800"
                                : row.grade === "F"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-muted text-foreground"
                            }`}
                          >
                            {row.grade}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center">
                          {row.incomplete ? (
                            <span className="text-[11px] text-amber-600 font-medium">
                              Incomplete
                            </span>
                          ) : (
                            <span className="text-[11px] text-emerald-600 font-medium flex items-center justify-center gap-1">
                              <CheckCircle2 className="size-3" /> Ready
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
