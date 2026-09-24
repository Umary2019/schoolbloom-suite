import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Eye, History, Search } from "lucide-react";
import { useLiveData } from "@/hooks/useLiveData";
import { auditService } from "@/services/auditService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, fmtDateTime } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AuditLog } from "@/types";

export const Route = createFileRoute("/_shell/audit-logs")({
  head: () => ({ meta: [{ title: "Audit Logs — GISS Portal" }] }),
  component: AuditLogsPage,
});

function AuditLogsPage() {
  const [q, setQ] = useState("");
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const { data: logs, loading } = useLiveData(() => auditService.list());

  const rows = (logs ?? []).filter((l) => {
    const term = q.trim().toLowerCase();
    if (!term) return true;
    return (
      l.action.toLowerCase().includes(term) ||
      l.userName.toLowerCase().includes(term) ||
      l.entity.toLowerCase().includes(term) ||
      l.description.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Logs"
        description="Comprehensive immutable activity log of student edits, score updates, approvals, and system state transitions."
      />

      <Card className="gap-0 py-0">
        <div className="border-b p-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Search action, user, or entity..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <TableSkeleton />
        ) : (
          <DataTable
            rows={rows}
            rowKey={(r) => r.id}
            onRowClick={(r) => setSelectedLog(r)}
            empty={<EmptyState title="No audit logs found" />}
            columns={[
              {
                header: "Date / Time",
                cell: (r) => <span className="text-xs font-mono">{fmtDateTime(r.date)}</span>,
              },
              {
                header: "User",
                cell: (r) => <span className="font-semibold text-xs">{r.userName}</span>,
              },
              {
                header: "Action",
                cell: (r) => (
                  <span className="rounded bg-muted px-2 py-0.5 text-xs font-semibold">
                    {r.action}
                  </span>
                ),
              },
              {
                header: "Entity",
                cell: (r) => (
                  <span className="font-mono text-xs text-muted-foreground">{r.entity}</span>
                ),
              },
              {
                header: "Description",
                cell: (r) => (
                  <span className="text-xs text-foreground line-clamp-1">{r.description}</span>
                ),
              },
              {
                header: "Status",
                cell: (r) => <StatusBadge status={r.status} />,
              },
              {
                header: "Detail",
                cell: (r) => (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedLog(r);
                    }}
                  >
                    <Eye className="mr-1 size-3.5" /> View
                  </Button>
                ),
              },
            ]}
          />
        )}
      </Card>

      {/* Log Detail Dialog */}
      <Dialog open={!!selectedLog} onOpenChange={(o) => (!o ? setSelectedLog(null) : null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="size-5 text-primary" /> Audit Trail Details
            </DialogTitle>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-4 text-xs py-2">
              <div className="grid grid-cols-2 gap-3 border-b pb-3">
                <div>
                  <p className="text-muted-foreground font-semibold">Action Performed</p>
                  <p className="text-sm font-bold text-foreground mt-0.5">{selectedLog.action}</p>
                </div>
                <div>
                  <p className="text-muted-foreground font-semibold">Timestamp</p>
                  <p className="font-mono mt-0.5">{fmtDateTime(selectedLog.date)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground font-semibold">Actor / User</p>
                  <p className="font-medium mt-0.5">
                    {selectedLog.userName} ({selectedLog.userId})
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground font-semibold">Entity Modified</p>
                  <p className="font-mono mt-0.5">{selectedLog.entity}</p>
                </div>
              </div>

              <div>
                <p className="text-muted-foreground font-semibold">Description</p>
                <p className="text-sm mt-1 bg-muted/30 p-2.5 rounded border">
                  {selectedLog.description}
                </p>
              </div>

              {selectedLog.reason && (
                <div className="border border-amber-200 bg-amber-50 p-2.5 rounded text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
                  <span className="font-bold">Required Justification Reason: </span>
                  {selectedLog.reason}
                </div>
              )}

              {selectedLog.before ? (
                <div>
                  <p className="text-muted-foreground font-semibold mb-1">
                    Previous State (Before)
                  </p>
                  <pre className="max-h-32 overflow-auto bg-muted p-2 rounded text-[11px] font-mono">
                    {JSON.stringify(selectedLog.before, null, 2)}
                  </pre>
                </div>
              ) : null}

              {selectedLog.after ? (
                <div>
                  <p className="text-muted-foreground font-semibold mb-1">New State (After)</p>
                  <pre className="max-h-32 overflow-auto bg-muted p-2 rounded text-[11px] font-mono">
                    {JSON.stringify(selectedLog.after, null, 2)}
                  </pre>
                </div>
              ) : null}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedLog(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
