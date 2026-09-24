import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Check, Download, Layers, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { financeService } from "@/services/financeService";
import { sessionService } from "@/services/schoolService";
import { PageHeader } from "@/components/app/PageHeader";
import { DataTable, SelectField, downloadCsv, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ClassLevel, FeeStructure } from "@/types";

export const Route = createFileRoute("/_shell/finance/fees")({
  head: () => ({ meta: [{ title: "Fee Structures & Levies — GISS Portal" }] }),
  component: FeeStructuresPage,
});

const blankFee = {
  name: "",
  classLevel: "ALL" as ClassLevel | "ALL",
  termId: "term-1",
  amount: 25000,
  compulsory: true,
};

function FeeStructuresPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("administrator", "accountant");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(blankFee);

  const { data, loading, refresh } = useLiveData(() => {
    const feeStructures = financeService.getFeeStructures();
    const currentTerm = sessionService.currentTerm();
    return { feeStructures, currentTerm };
  });

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || form.amount <= 0) {
      toast.error("Fee name and a valid amount are required");
      return;
    }

    financeService.createFeeStructure({
      ...form,
      termId: data?.currentTerm?.id ?? "term-1",
      amount: Number(form.amount) || 0,
    });

    toast.success("Fee structure defined");
    setDialogOpen(false);
    setForm(blankFee);
    refresh();
  }

  function handleDelete(id: string) {
    financeService.deleteFeeStructure(id);
    toast.success("Fee structure removed");
    refresh();
  }

  function exportCsv() {
    if (!data) return;
    const headers = ["Fee Name", "Class Level", "Amount (NGN)", "Compulsory", "Term"];
    const rows = data.feeStructures.map((f) => [
      f.name,
      f.classLevel,
      f.amount,
      f.compulsory ? "Yes" : "No",
      f.termId,
    ]);
    downloadCsv("fee-structures.csv", toCsv(headers, rows));
    toast.success("Fee structures exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Fee Structures" description="Loading school fees…" />
        <TableSkeleton rows={5} cols={5} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fee Structures & Levies"
        description="Define tuition rates, boarding charges, laboratory levies, and optional school fees by class level."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 size-4" /> Export CSV
            </Button>
            {canManage ? (
              <Button size="sm" onClick={() => setDialogOpen(true)}>
                <Plus className="mr-1.5 size-4" /> Add Fee Structure
              </Button>
            ) : null}
          </div>
        }
      />

      <Card>
        <CardContent className="p-4">
          <DataTable
            rows={data.feeStructures}
            rowKey={(f) => f.id}
            empty={
              <EmptyState
                icon={<Layers className="size-10" />}
                title="No fee structures found"
                description="Click 'Add Fee Structure' to configure school charges."
              />
            }
            columns={[
              {
                header: "Fee Name / Description",
                cell: (f) => <span className="font-semibold text-foreground">{f.name}</span>,
              },
              {
                header: "Applicable Level",
                cell: (f) => (
                  <span className="rounded bg-muted px-2 py-0.5 text-xs font-medium">
                    {f.classLevel === "ALL" ? "All Levels (JSS & SSS)" : `${f.classLevel} Only`}
                  </span>
                ),
              },
              {
                header: "Standard Amount",
                cell: (f) => (
                  <span className="font-mono text-xs font-bold text-foreground">
                    ₦{f.amount.toLocaleString()}
                  </span>
                ),
              },
              {
                header: "Requirement",
                cell: (f) =>
                  f.compulsory ? (
                    <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                      <Check className="size-3" /> Mandatory Core Fee
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Optional Levy</span>
                  ),
              },
              {
                header: "Action",
                cell: (f) =>
                  canManage ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDelete(f.id)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  ) : null,
              },
            ]}
          />
        </CardContent>
      </Card>

      {/* Add Fee Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Define Fee Structure</DialogTitle>
            <DialogDescription>
              Set fee component, applicable class tier, and termly billed amount.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <Label htmlFor="feName">Fee Name *</Label>
              <Input
                id="feName"
                required
                placeholder="e.g. Science Laboratory Levy"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Applicable Class Level</Label>
                <SelectField
                  value={form.classLevel}
                  onChange={(v) => setForm({ ...form, classLevel: v as ClassLevel | "ALL" })}
                  options={[
                    { value: "ALL", label: "All Classes" },
                    { value: "JSS", label: "Junior (JSS 1-3)" },
                    { value: "SSS", label: "Senior (SS 1-3)" },
                  ]}
                />
              </div>

              <div>
                <Label htmlFor="feAmt">Amount (NGN) *</Label>
                <Input
                  id="feAmt"
                  type="number"
                  required
                  min="500"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-2">
              <Checkbox
                id="comp"
                checked={form.compulsory}
                onCheckedChange={(c) => setForm({ ...form, compulsory: Boolean(c) })}
              />
              <Label htmlFor="comp" className="text-xs cursor-pointer">
                Mandatory for all students in target level
              </Label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Fee Item</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
