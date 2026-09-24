import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Calendar, CheckCircle2, Edit, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { sessionService, settingsService } from "@/services/schoolService";
import { auditService } from "@/services/auditService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, fmtDate, SelectField } from "@/components/app/kit";
import { TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AcademicSession, Term } from "@/types";

export const Route = createFileRoute("/_shell/sessions")({
  head: () => ({ meta: [{ title: "Sessions & Terms — GISS Portal" }] }),
  component: SessionsPage,
});

function SessionsPage() {
  const { user, hasRole } = useAuth();
  const canEdit = hasRole("administrator");
  const [creatingSession, setCreatingSession] = useState(false);
  const [editingTerm, setEditingTerm] = useState<Term | null>(null);
  const [sessionForm, setSessionForm] = useState({
    name: "2027/2028",
    startDate: "2027-09-13",
    endDate: "2028-07-21",
    status: "open" as AcademicSession["status"],
    current: false,
  });
  const [termForm, setTermForm] = useState({
    startDate: "",
    endDate: "",
    status: "open" as Term["status"],
  });
  const [busy, setBusy] = useState(false);

  const { data, loading, refresh } = useLiveData(() => {
    const sessions = sessionService.getSessions();
    const terms = sessionService.getTerms();
    const settings = settingsService.getSettings();
    return { sessions, terms, settings };
  });

  async function handleCreateSession() {
    if (!sessionForm.name.trim()) return;
    setBusy(true);
    try {
      await sessionService.createSession(sessionForm);
      auditService.record({
        userId: user!.id,
        userName: user!.name,
        action: "Academic Session Created",
        entity: "AcademicSession",
        description: `Created academic session ${sessionForm.name}`,
      });
      toast.success("Academic session created");
      setCreatingSession(false);
      refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleSetCurrent(sessionId: string, termId: string) {
    await settingsService.updateSettings({
      currentSessionId: sessionId,
      currentTermId: termId,
    });
    auditService.record({
      userId: user!.id,
      userName: user!.name,
      action: "Current Session/Term Changed",
      entity: "Settings",
      description: `Set active term to ${termId} in session ${sessionId}`,
    });
    toast.success("Active academic term updated");
    refresh();
  }

  function openTermEdit(term: Term) {
    setTermForm({
      startDate: term.startDate,
      endDate: term.endDate,
      status: term.status,
    });
    setEditingTerm(term);
  }

  async function handleSaveTerm() {
    if (!editingTerm) return;
    setBusy(true);
    try {
      await sessionService.updateTerm(editingTerm.id, termForm);
      toast.success("Term details updated");
      setEditingTerm(null);
      refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Sessions & Terms"
        description="Configure school calendar sessions, terms, and active academic periods."
        actions={
          canEdit && (
            <Button onClick={() => setCreatingSession(true)}>
              <Plus className="mr-2 size-4" /> New Session
            </Button>
          )
        }
      />

      {loading ? (
        <TableSkeleton />
      ) : (
        <div className="space-y-6">
          <Card className="gap-0 py-0">
            <CardHeader className="border-b px-4 py-3">
              <CardTitle className="text-base">Academic Sessions</CardTitle>
            </CardHeader>
            <DataTable
              rows={data?.sessions ?? []}
              rowKey={(r) => r.id}
              columns={[
                {
                  header: "Session Name",
                  cell: (r) => (
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{r.name}</span>
                      {r.id === data?.settings.currentSessionId && (
                        <span className="rounded bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                          Active Session
                        </span>
                      )}
                    </div>
                  ),
                },
                { header: "Start Date", cell: (r) => fmtDate(r.startDate) },
                { header: "End Date", cell: (r) => fmtDate(r.endDate) },
                { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
              ]}
            />
          </Card>

          <Card className="gap-0 py-0">
            <CardHeader className="border-b px-4 py-3">
              <CardTitle className="text-base">Academic Terms</CardTitle>
            </CardHeader>
            <DataTable
              rows={data?.terms ?? []}
              rowKey={(r) => r.id}
              columns={[
                {
                  header: "Term",
                  cell: (r) => {
                    const session = data?.sessions.find((s) => s.id === r.sessionId);
                    const isCurrent = r.id === data?.settings.currentTermId;
                    return (
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-foreground">{r.name}</p>
                          {isCurrent && (
                            <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                              Current Term
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">Session: {session?.name}</p>
                      </div>
                    );
                  },
                },
                { header: "Start Date", cell: (r) => fmtDate(r.startDate) },
                { header: "End Date", cell: (r) => fmtDate(r.endDate) },
                { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
                ...(canEdit
                  ? [
                      {
                        header: "Actions",
                        cell: (r: Term) => {
                          const isCurrent = r.id === data?.settings.currentTermId;
                          return (
                            <div className="flex items-center gap-2">
                              {!isCurrent && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleSetCurrent(r.sessionId, r.id)}
                                >
                                  <CheckCircle2 className="mr-1.5 size-3.5" /> Make Current
                                </Button>
                              )}
                              <Button variant="ghost" size="sm" onClick={() => openTermEdit(r)}>
                                <Edit className="size-3.5" />
                              </Button>
                            </div>
                          );
                        },
                      },
                    ]
                  : []),
              ]}
            />
          </Card>
        </div>
      )}

      {/* New Session Dialog */}
      <Dialog open={creatingSession} onOpenChange={setCreatingSession}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Academic Session</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="ses-name">Session Name</Label>
              <Input
                id="ses-name"
                placeholder="e.g. 2027/2028"
                value={sessionForm.name}
                onChange={(e) => setSessionForm({ ...sessionForm, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="ses-start">Start Date</Label>
                <Input
                  id="ses-start"
                  type="date"
                  value={sessionForm.startDate}
                  onChange={(e) => setSessionForm({ ...sessionForm, startDate: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="ses-end">End Date</Label>
                <Input
                  id="ses-end"
                  type="date"
                  value={sessionForm.endDate}
                  onChange={(e) => setSessionForm({ ...sessionForm, endDate: e.target.value })}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreatingSession(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateSession} disabled={busy}>
              {busy ? "Creating..." : "Create Session"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Term Dialog */}
      <Dialog open={!!editingTerm} onOpenChange={(o) => (!o ? setEditingTerm(null) : null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Term: {editingTerm?.name}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="t-start">Start Date</Label>
                <Input
                  id="t-start"
                  type="date"
                  value={termForm.startDate}
                  onChange={(e) => setTermForm({ ...termForm, startDate: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="t-end">End Date</Label>
                <Input
                  id="t-end"
                  type="date"
                  value={termForm.endDate}
                  onChange={(e) => setTermForm({ ...termForm, endDate: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>Status</Label>
              <SelectField
                value={termForm.status}
                onChange={(v) => setTermForm({ ...termForm, status: v as Term["status"] })}
                options={[
                  { value: "open", label: "Open" },
                  { value: "closed", label: "Closed" },
                  { value: "archived", label: "Archived" },
                ]}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingTerm(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveTerm} disabled={busy}>
              {busy ? "Saving..." : "Save Term"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
