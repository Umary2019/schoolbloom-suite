import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Check, Download, Eye, FileText, Plus, Printer, Search } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { financeService } from "@/services/financeService";
import { studentService } from "@/services/studentService";
import { classService, sessionService, settingsService } from "@/services/schoolService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, SelectField, downloadCsv, fmtDate, toCsv } from "@/components/app/kit";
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
import type { Invoice } from "@/types";

export const Route = createFileRoute("/_shell/finance/invoices")({
  head: () => ({ meta: [{ title: "Student Billing & Invoices — GISS Portal" }] }),
  component: InvoicesPage,
});

function InvoicesPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("administrator", "principal", "accountant");

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedFeeIds, setSelectedFeeIds] = useState<Set<string>>(new Set());
  const [dueDate, setDueDate] = useState("2026-10-31");

  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);

  const { data, loading, refresh } = useLiveData(() => {
    const invoices = financeService.getInvoices();
    const students = studentService.getStudents();
    const sections = classService.getSections();
    const feeStructures = financeService.getFeeStructures();
    const school = settingsService.getSchool();
    const currentTerm = sessionService.currentTerm();
    return { invoices, students, sections, feeStructures, school, currentTerm };
  });

  const filteredInvoices = useMemo(() => {
    if (!data) return [];
    return data.invoices.filter((inv) => {
      const st = data.students.find((s) => s.id === inv.studentId);
      const text =
        `${inv.invoiceNo} ${st ? `${st.firstName} ${st.lastName} ${st.admissionNo}` : ""}`.toLowerCase();
      const matchQ = !q || text.includes(q.toLowerCase());
      const matchStatus = !statusFilter || inv.status === statusFilter;
      const matchSection = !sectionFilter || st?.classSectionId === sectionFilter;
      return matchQ && matchStatus && matchSection;
    });
  }, [data, q, statusFilter, sectionFilter]);

  function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudentId) {
      toast.error("Please select a student");
      return;
    }
    if (selectedFeeIds.size === 0) {
      toast.error("Please select at least one fee component");
      return;
    }

    const items = data!.feeStructures
      .filter((f) => selectedFeeIds.has(f.id))
      .map((f) => ({
        feeStructureId: f.id,
        name: f.name,
        amount: f.amount,
      }));

    financeService.createInvoice({
      studentId: selectedStudentId,
      termId: data?.currentTerm?.id ?? "term-1",
      dueDate,
      items,
    });

    toast.success("Invoice created successfully");
    setCreateDialogOpen(false);
    setSelectedStudentId("");
    setSelectedFeeIds(new Set());
    refresh();
  }

  function exportCsv() {
    if (!data) return;
    const headers = [
      "Invoice No",
      "Student Admission No",
      "Student Name",
      "Class Section",
      "Total Amount",
      "Paid Amount",
      "Balance",
      "Status",
      "Due Date",
    ];
    const rows = filteredInvoices.map((inv) => {
      const st = data.students.find((s) => s.id === inv.studentId);
      const sec = data.sections.find((s) => s.id === st?.classSectionId);
      return [
        inv.invoiceNo,
        st?.admissionNo ?? "",
        st ? `${st.firstName} ${st.lastName}` : inv.studentId,
        sec?.name ?? "",
        inv.totalAmount,
        inv.paidAmount,
        inv.balance,
        inv.status,
        inv.dueDate,
      ];
    });
    downloadCsv("student-invoices.csv", toCsv(headers, rows));
    toast.success("Invoices exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Student Billing & Invoices" description="Loading invoices…" />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Invoices & Billing"
        description="Term fee billing registry, itemized invoice breakdowns, payment balances, and financial status."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 size-4" /> Export CSV
            </Button>
            {canManage ? (
              <Button
                size="sm"
                onClick={() => {
                  setSelectedStudentId(data.students[0]?.id ?? "");
                  setSelectedFeeIds(
                    new Set(data.feeStructures.filter((f) => f.compulsory).map((f) => f.id)),
                  );
                  setCreateDialogOpen(true);
                }}
              >
                <Plus className="mr-1.5 size-4" /> Generate Invoice
              </Button>
            ) : null}
          </div>
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Search invoice number, student, or adm no…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-9"
              />
            </div>
            <SelectField
              value={statusFilter}
              onChange={setStatusFilter}
              allLabel="All Invoice Statuses"
              options={[
                { value: "paid", label: "Fully Settled" },
                { value: "partial", label: "Partially Paid" },
                { value: "unpaid", label: "Unpaid" },
                { value: "overdue", label: "Overdue" },
              ]}
            />
            <SelectField
              value={sectionFilter}
              onChange={setSectionFilter}
              allLabel="All Class Sections"
              options={data.sections.map((s) => ({ value: s.id, label: s.name }))}
            />
          </div>

          <DataTable
            rows={filteredInvoices}
            rowKey={(i) => i.id}
            empty={
              <EmptyState
                icon={<FileText className="size-10" />}
                title="No invoices found"
                description="Try modifying search keywords or status filters."
              />
            }
            columns={[
              {
                header: "Invoice No",
                cell: (i) => <span className="font-mono text-xs font-bold">{i.invoiceNo}</span>,
              },
              {
                header: "Student",
                cell: (i) => {
                  const st = data.students.find((s) => s.id === i.studentId);
                  const sec = data.sections.find((s) => s.id === st?.classSectionId);
                  return st ? (
                    <div>
                      <div className="font-medium text-foreground">
                        {st.firstName} {st.lastName}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {st.admissionNo} • {sec?.name ?? "—"}
                      </div>
                    </div>
                  ) : (
                    i.studentId
                  );
                },
              },
              {
                header: "Billed Total",
                cell: (i) => (
                  <span className="font-mono text-xs font-semibold">
                    ₦{i.totalAmount.toLocaleString()}
                  </span>
                ),
              },
              {
                header: "Paid Amount",
                cell: (i) => (
                  <span className="font-mono text-xs text-emerald-700">
                    ₦{i.paidAmount.toLocaleString()}
                  </span>
                ),
              },
              {
                header: "Balance Due",
                cell: (i) => (
                  <span
                    className={`font-mono text-xs font-bold ${
                      i.balance > 0 ? "text-destructive" : "text-emerald-700"
                    }`}
                  >
                    ₦{i.balance.toLocaleString()}
                  </span>
                ),
              },
              {
                header: "Status",
                cell: (i) => <StatusBadge status={i.status} />,
              },
              {
                header: "Due Date",
                cell: (i) => (
                  <span className="text-xs text-muted-foreground">{fmtDate(i.dueDate)}</span>
                ),
              },
              {
                header: "View",
                cell: (i) => (
                  <Button size="xs" variant="outline" onClick={() => setViewInvoice(i)}>
                    <Eye className="mr-1 size-3" /> View Bill
                  </Button>
                ),
              },
            ]}
          />
        </CardContent>
      </Card>

      {/* Generate Invoice Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Generate Student Invoice</DialogTitle>
            <DialogDescription>
              Select the student and choose the applicable tuition and levies.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateInvoice} className="space-y-4">
            <div>
              <Label>Select Student *</Label>
              <SelectField
                value={selectedStudentId}
                onChange={setSelectedStudentId}
                options={data.students.map((s) => ({
                  value: s.id,
                  label: `${s.firstName} ${s.lastName} (${s.admissionNo})`,
                }))}
              />
            </div>

            <div>
              <Label htmlFor="invDue">Payment Due Date</Label>
              <Input
                id="invDue"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div>
              <Label className="mb-2 block">Select Fee Components</Label>
              <div className="space-y-2 rounded-md border p-3">
                {data.feeStructures.map((f) => (
                  <div key={f.id} className="flex items-center justify-between text-xs">
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <Checkbox
                        checked={selectedFeeIds.has(f.id)}
                        onCheckedChange={(c) => {
                          const next = new Set(selectedFeeIds);
                          if (c) next.add(f.id);
                          else next.delete(f.id);
                          setSelectedFeeIds(next);
                        }}
                      />
                      <span>{f.name}</span>
                    </label>
                    <span className="font-mono font-semibold">₦{f.amount.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Issue Invoice</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Printable Invoice View Dialog */}
      <Dialog open={!!viewInvoice} onOpenChange={(o) => !o && setViewInvoice(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Official Student Bill: {viewInvoice?.invoiceNo}</DialogTitle>
            <DialogDescription>Issued by {data.school.name}</DialogDescription>
          </DialogHeader>

          {viewInvoice ? (
            <div className="space-y-4 text-xs">
              <div className="flex justify-between border-b pb-3">
                <div>
                  <div className="font-bold text-sm text-foreground">{data.school.name}</div>
                  <div className="text-muted-foreground">{data.school.address}</div>
                  <div className="text-muted-foreground">{data.school.phone}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-foreground">{viewInvoice.invoiceNo}</div>
                  <div className="text-muted-foreground">Due: {fmtDate(viewInvoice.dueDate)}</div>
                  <div className="mt-1">
                    <StatusBadge status={viewInvoice.status} />
                  </div>
                </div>
              </div>

              <div>
                <div className="font-semibold text-foreground">Billed Student:</div>
                {(() => {
                  const st = data.students.find((s) => s.id === viewInvoice.studentId);
                  const sec = data.sections.find((s) => s.id === st?.classSectionId);
                  return (
                    <div className="text-muted-foreground">
                      {st ? `${st.firstName} ${st.lastName}` : viewInvoice.studentId} • Adm No:{" "}
                      {st?.admissionNo} • Class: {sec?.name}
                    </div>
                  );
                })()}
              </div>

              <div className="border rounded-md divide-y">
                <div className="flex justify-between bg-muted/50 p-2 font-semibold text-foreground">
                  <span>Item Description</span>
                  <span>Amount (NGN)</span>
                </div>
                {viewInvoice.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between p-2">
                    <span>{it.name}</span>
                    <span className="font-mono">₦{it.amount.toLocaleString()}</span>
                  </div>
                ))}
                <div className="flex justify-between bg-muted/20 p-2 font-bold text-foreground">
                  <span>Total Billed:</span>
                  <span className="font-mono">₦{viewInvoice.totalAmount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between p-2 text-emerald-700 font-semibold">
                  <span>Amount Paid to Date:</span>
                  <span className="font-mono">₦{viewInvoice.paidAmount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between p-2 text-destructive font-bold">
                  <span>Outstanding Balance:</span>
                  <span className="font-mono">₦{viewInvoice.balance.toLocaleString()}</span>
                </div>
              </div>

              <DialogFooter className="flex justify-between sm:justify-between items-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    window.print();
                  }}
                >
                  <Printer className="mr-1.5 size-4" /> Print Invoice
                </Button>
                <Button size="sm" onClick={() => setViewInvoice(null)}>
                  Close
                </Button>
              </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
