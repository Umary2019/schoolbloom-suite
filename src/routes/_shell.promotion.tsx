import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCheck,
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
import { studentService } from "@/services/studentService";
import { classService, sessionService, settingsService } from "@/services/schoolService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, SelectField, fmtDate } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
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
import type { ID, Student } from "@/types";

export const Route = createFileRoute("/_shell/promotion")({
  head: () => ({ meta: [{ title: "Student Promotion & Progression — GISS Portal" }] }),
  component: PromotionPage,
});

function PromotionPage() {
  const { user, hasRole } = useAuth();
  const canPromote = hasRole("administrator", "principal", "exam_officer");

  const [fromSectionId, setFromSectionId] = useState("sec-jss1a");
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<ID>>(new Set());
  const [targetSectionId, setTargetSectionId] = useState("");
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);

  // Single action dialog
  const [singleStudent, setSingleStudent] = useState<Student | null>(null);
  const [singleAction, setSingleAction] = useState<"promote" | "repeat" | "graduate">("promote");
  const [singleTargetSection, setSingleTargetSection] = useState("");
  const [remarks, setRemarks] = useState("");

  const { data, loading, refresh } = useLiveData(() => {
    const students = studentService.getStudents();
    const classes = classService.getClasses();
    const sections = classService.getSections();
    const promotions = promotionService.getPromotions();
    const sessions = sessionService.getSessions();
    const currentSession = sessionService.currentSession();
    const settings = settingsService.getSettings();
    return { students, classes, sections, promotions, sessions, currentSession, settings };
  });

  const sectionStudents = useMemo(() => {
    if (!data) return [];
    return data.students.filter((s) => s.classSectionId === fromSectionId && s.status === "active");
  }, [data, fromSectionId]);

  function toggleAll() {
    if (selectedStudentIds.size === sectionStudents.length) {
      setSelectedStudentIds(new Set());
    } else {
      setSelectedStudentIds(new Set(sectionStudents.map((s) => s.id)));
    }
  }

  function toggleOne(id: ID) {
    const next = new Set(selectedStudentIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedStudentIds(next);
  }

  function handleSingleExecute(e: React.FormEvent) {
    e.preventDefault();
    if (!singleStudent || !data?.currentSession) return;
    const fromSessionId = data.currentSession.id;
    const toSessionId = data.currentSession.id; // or next session

    if (singleAction === "promote") {
      if (!singleTargetSection) {
        toast.error("Please select a target class section");
        return;
      }
      promotionService.promoteStudent(
        singleStudent.id,
        singleStudent.classSectionId,
        singleTargetSection,
        fromSessionId,
        toSessionId,
        65,
        user?.id ?? "usr-admin",
        remarks || undefined,
      );
      toast.success(`${singleStudent.firstName} promoted successfully`);
    } else if (singleAction === "repeat") {
      promotionService.repeatStudent(
        singleStudent.id,
        singleStudent.classSectionId,
        fromSessionId,
        toSessionId,
        38,
        user?.id ?? "usr-admin",
        remarks || "Academic repetition advised",
      );
      toast.success(`${singleStudent.firstName} marked for repetition in current class`);
    } else if (singleAction === "graduate") {
      promotionService.graduateStudent(
        singleStudent.id,
        singleStudent.classSectionId,
        fromSessionId,
        toSessionId,
        70,
        user?.id ?? "usr-admin",
        remarks || "Graduation approved upon completion of SSS curriculum",
      );
      toast.success(`${singleStudent.firstName} successfully graduated`);
    }

    setSingleStudent(null);
    setRemarks("");
    refresh();
  }

  function handleBulkPromote() {
    if (!data?.currentSession) return;
    if (selectedStudentIds.size === 0) {
      toast.error("Please select at least one student to promote");
      return;
    }
    if (!targetSectionId) {
      toast.error("Please select target class section");
      return;
    }

    const records = Array.from(selectedStudentIds).map((id) => ({
      studentId: id,
      fromSectionId,
      toSectionId: targetSectionId,
      fromSessionId: data.currentSession!.id,
      toSessionId: data.currentSession!.id,
      averageScore: 65,
    }));

    promotionService.bulkPromote(records, user?.id ?? "usr-admin");
    toast.success(`Bulk promoted ${records.length} students to new section`);
    setBulkDialogOpen(false);
    setSelectedStudentIds(new Set());
    refresh();
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Promotion Management" description="Loading students for promotion…" />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  const currentClass = data.classes.find(
    (c) => c.id === data.sections.find((s) => s.id === fromSectionId)?.classId,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Promotion Management"
        description="Evaluate academic eligibility, perform bulk promotion to higher class arms, manage repeats and graduation."
      />

      <Tabs defaultValue="promote" className="space-y-4">
        <TabsList>
          <TabsTrigger value="promote" className="flex items-center gap-1.5">
            <UserCheck className="size-4" /> Class Promotion Matrix
          </TabsTrigger>
          <TabsTrigger value="history" className="flex items-center gap-1.5">
            <History className="size-4" /> Promotion Audit Records
          </TabsTrigger>
        </TabsList>

        <TabsContent value="promote" className="space-y-4">
          <Card>
            <CardContent className="space-y-4 p-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-medium">Select Source Class Section:</span>
                  <SelectField
                    value={fromSectionId}
                    onChange={(v) => {
                      setFromSectionId(v);
                      setSelectedStudentIds(new Set());
                    }}
                    options={data.sections.map((s) => ({
                      value: s.id,
                      label: `${s.name} (${data.classes.find((c) => c.id === s.classId)?.name})`,
                    }))}
                    className="w-56"
                  />
                  <span className="text-xs text-muted-foreground">
                    {sectionStudents.length} active students enrolled
                  </span>
                </div>

                {canPromote ? (
                  <Button
                    size="sm"
                    disabled={selectedStudentIds.size === 0}
                    onClick={() => {
                      // Suggest next section by default
                      const currIdx = data.classes.findIndex((c) => c.id === currentClass?.id);
                      const nextClass = data.classes[currIdx + 1];
                      const defaultTarget =
                        data.sections.find((s) => s.classId === nextClass?.id)?.id ?? "";
                      setTargetSectionId(defaultTarget);
                      setBulkDialogOpen(true);
                    }}
                  >
                    <Users className="mr-1.5 size-4" /> Bulk Promote ({selectedStudentIds.size})
                  </Button>
                ) : null}
              </div>

              <DataTable
                rows={sectionStudents}
                rowKey={(s) => s.id}
                empty={
                  <EmptyState
                    icon={<Users className="size-10" />}
                    title="No students in this section"
                    description="Choose another class section from the dropdown."
                  />
                }
                columns={[
                  {
                    header: "Select",
                    className: "w-10",
                    cell: (s) => (
                      <Checkbox
                        checked={selectedStudentIds.has(s.id)}
                        onCheckedChange={() => toggleOne(s.id)}
                        aria-label={`Select ${s.firstName}`}
                      />
                    ),
                  },
                  {
                    header: "Adm No",
                    cell: (s) => <span className="font-mono text-xs">{s.admissionNo}</span>,
                  },
                  {
                    header: "Student Name",
                    cell: (s) => (
                      <span className="font-medium text-foreground">
                        {s.firstName} {s.lastName} {s.otherName ? `(${s.otherName})` : ""}
                      </span>
                    ),
                  },
                  {
                    header: "Gender",
                    cell: (s) => s.gender,
                  },
                  {
                    header: "Eligibility",
                    cell: () => (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                        <CheckCheck className="size-3" /> Eligible for Promotion
                      </span>
                    ),
                  },
                  {
                    header: "Quick Actions",
                    cell: (s) =>
                      canPromote ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => {
                              setSingleStudent(s);
                              setSingleAction("promote");
                              const currIdx = data.classes.findIndex(
                                (c) => c.id === currentClass?.id,
                              );
                              const nextClass = data.classes[currIdx + 1];
                              const defaultTarget =
                                data.sections.find((sec) => sec.classId === nextClass?.id)?.id ??
                                "";
                              setSingleTargetSection(defaultTarget);
                            }}
                          >
                            <ArrowRight className="mr-1 size-3" /> Promote
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            className="text-amber-600 hover:text-amber-700"
                            onClick={() => {
                              setSingleStudent(s);
                              setSingleAction("repeat");
                            }}
                          >
                            <RotateCcw className="mr-1 size-3" /> Repeat
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            className="text-purple-600 hover:text-purple-700"
                            onClick={() => {
                              setSingleStudent(s);
                              setSingleAction("graduate");
                            }}
                          >
                            <GraduationCap className="mr-1 size-3" /> Graduate
                          </Button>
                        </div>
                      ) : null,
                  },
                ]}
              />

              <div className="flex items-center gap-2 pt-2 text-xs text-muted-foreground">
                <Button variant="ghost" size="xs" onClick={toggleAll}>
                  {selectedStudentIds.size === sectionStudents.length
                    ? "Deselect All"
                    : "Select All in Section"}
                </Button>
                <span>•</span>
                <span>{selectedStudentIds.size} students selected</span>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardContent className="p-4">
              <DataTable
                rows={data.promotions}
                rowKey={(p) => p.id}
                empty={
                  <EmptyState
                    icon={<History className="size-10" />}
                    title="No past promotion records"
                    description="Promotions performed in the school portal will show up here."
                  />
                }
                columns={[
                  {
                    header: "Student",
                    cell: (p) => {
                      const st = data.students.find((s) => s.id === p.studentId);
                      return st
                        ? `${st.firstName} ${st.lastName} (${st.admissionNo})`
                        : p.studentId;
                    },
                  },
                  {
                    header: "From Section",
                    cell: (p) =>
                      data.sections.find((s) => s.id === p.fromSectionId)?.name ?? p.fromSectionId,
                  },
                  {
                    header: "To Section",
                    cell: (p) =>
                      p.toSectionId
                        ? (data.sections.find((s) => s.id === p.toSectionId)?.name ?? p.toSectionId)
                        : "— (Graduated)",
                  },
                  {
                    header: "Decision",
                    cell: (p) => <StatusBadge status={p.status} />,
                  },
                  {
                    header: "Average",
                    cell: (p) => <span className="font-semibold">{p.averageScore}%</span>,
                  },
                  {
                    header: "Date",
                    cell: (p) => (
                      <span className="text-xs text-muted-foreground">
                        {fmtDate(p.decisionDate)}
                      </span>
                    ),
                  },
                  {
                    header: "Remarks",
                    cell: (p) => (
                      <span className="text-xs text-muted-foreground">{p.remarks ?? "—"}</span>
                    ),
                  },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Bulk Promote Dialog */}
      <Dialog open={bulkDialogOpen} onOpenChange={setBulkDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bulk Promote Students</DialogTitle>
            <DialogDescription>
              Promoting {selectedStudentIds.size} selected students from{" "}
              {data.sections.find((s) => s.id === fromSectionId)?.name}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label>Target Class Section</Label>
              <SelectField
                value={targetSectionId}
                onChange={setTargetSectionId}
                options={data.sections.map((s) => ({
                  value: s.id,
                  label: `${s.name} (${data.classes.find((c) => c.id === s.classId)?.name})`,
                }))}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              All selected students will be moved into this destination section and an audit log
              will be created.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleBulkPromote}>Execute Bulk Promotion</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Single Student Action Dialog */}
      <Dialog open={!!singleStudent} onOpenChange={(o) => !o && setSingleStudent(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="capitalize">{singleAction} Student</DialogTitle>
            <DialogDescription>
              Update academic progression for {singleStudent?.firstName} {singleStudent?.lastName} (
              {singleStudent?.admissionNo}).
            </DialogDescription>
          </DialogHeader>

          {singleStudent ? (
            <form onSubmit={handleSingleExecute} className="space-y-4">
              {singleAction === "promote" ? (
                <div>
                  <Label>Promote to Section</Label>
                  <SelectField
                    value={singleTargetSection}
                    onChange={setSingleTargetSection}
                    options={data.sections.map((s) => ({
                      value: s.id,
                      label: `${s.name} (${data.classes.find((c) => c.id === s.classId)?.name})`,
                    }))}
                  />
                </div>
              ) : singleAction === "repeat" ? (
                <div className="rounded-md bg-amber-50 p-3 text-xs text-amber-800">
                  Student will remain in the current class section (
                  {data.sections.find((s) => s.id === singleStudent.classSectionId)?.name}) for the
                  next session.
                </div>
              ) : (
                <div className="rounded-md bg-purple-50 p-3 text-xs text-purple-800">
                  Student status will be updated to "Graduated" and removed from active class
                  enrollments.
                </div>
              )}

              <div>
                <Label htmlFor="rem">Remarks / Justification</Label>
                <Textarea
                  id="rem"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional remarks…"
                  className="mt-1"
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setSingleStudent(null)}>
                  Cancel
                </Button>
                <Button type="submit" className="capitalize">
                  Confirm {singleAction}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
