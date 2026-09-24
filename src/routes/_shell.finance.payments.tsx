import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, Eye, Printer, Receipt, Search } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { financeService } from "@/services/financeService";
import { studentService } from "@/services/studentService";
import { settingsService } from "@/services/schoolService";
import { PageHeader } from "@/components/app/PageHeader";
import { DataTable, SelectField, downloadCsv, fmtDate, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Payment } from "@/types";

export const Route = createFileRoute("/_shell/finance/payments")({
  head: () => ({ meta: [{ title: "Payment Receipts & Transactions — GISS Portal" }] }),
  component: PaymentsPage,
});

function PaymentsPage() {
  const [q, setQ] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [viewPayment, setViewPayment] = useState<Payment | null>(null);

  const { data, loading } = useLiveData(() => {
    const payments = financeService.getPayments();
    const invoices = financeService.getInvoices();
    const students = studentService.getStudents();
    const school = settingsService.getSchool();
    return { payments, invoices, students, school };
  });

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.payments.filter((p) => {
      const st = data.students.find((s) => s.id === p.studentId);
      const text =
        `${p.receiptNo} ${p.reference} ${st ? `${st.firstName} ${st.lastName}` : ""}`.toLowerCase();
      const matchQ = !q || text.includes(q.toLowerCase());
      const matchMethod = !methodFilter || p.method === methodFilter;
      return matchQ && matchMethod;
    });
  }, [data, q, methodFilter]);

  function exportCsv() {
    if (!data) return;
    const headers = [
      "Receipt No",
      "Student Admission No",
      "Student Name",
      "Amount (NGN)",
      "Method",
      "Reference",
      "Date",
      "Recorded By",
    ];
    const rows = filtered.map((p) => {
      const st = data.students.find((s) => s.id === p.studentId);
      return [
        p.receiptNo,
        st?.admissionNo ?? "",
        st ? `${st.firstName} ${st.lastName}` : p.studentId,
        p.amount,
        p.method,
        p.reference,
        p.paymentDate,
        p.recordedBy,
      ];
    });
    downloadCsv("payment-receipts.csv", toCsv(headers, rows));
    toast.success("Payments exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Payment Receipts" description="Loading transactions…" />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment Receipts & Transactions"
        description="Comprehensive audit trail of bursary payments, bank remittances, POS collections, and official receipts."
        action={
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="mr-1.5 size-4" /> Export CSV
          </Button>
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Search receipt number, student name, or transaction ref…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-9"
              />
            </div>
            <SelectField
              value={methodFilter}
              onChange={setMethodFilter}
              allLabel="All Payment Methods"
              options={[
                { value: "Bank Transfer", label: "Bank Transfer" },
                { value: "Card", label: "Card / POS" },
                { value: "Cash", label: "Cash" },
                { value: "Bank Draft", label: "Bank Draft" },
              ]}
            />
          </div>

          <DataTable
            rows={filtered}
            rowKey={(p) => p.id}
            empty={
              <EmptyState
                icon={<Receipt className="size-10" />}
                title="No payment receipts found"
                description="Try clearing search filters."
              />
            }
            columns={[
              {
                header: "Receipt No",
                cell: (p) => (
                  <span className="font-mono text-xs font-bold text-foreground">{p.receiptNo}</span>
                ),
              },
              {
                header: "Student",
                cell: (p) => {
                  const st = data.students.find((s) => s.id === p.studentId);
                  return st ? (
                    <div>
                      <div className="font-medium text-foreground">
                        {st.firstName} {st.lastName}
                      </div>
                      <div className="text-[11px] text-muted-foreground">{st.admissionNo}</div>
                    </div>
                  ) : (
                    p.studentId
                  );
                },
              },
              {
                header: "Amount Paid",
                cell: (p) => (
                  <span className="font-mono text-xs font-bold text-emerald-700">
                    ₦{p.amount.toLocaleString()}
                  </span>
                ),
              },
              {
                header: "Method",
                cell: (p) => (
                  <span className="rounded bg-muted px-2 py-0.5 text-xs">{p.method}</span>
                ),
              },
              {
                header: "Reference",
                cell: (p) => (
                  <span className="font-mono text-xs text-muted-foreground">{p.reference}</span>
                ),
              },
              {
                header: "Payment Date",
                cell: (p) => (
                  <span className="text-xs text-muted-foreground">{fmtDate(p.paymentDate)}</span>
                ),
              },
              {
                header: "Action",
                cell: (p) => (
                  <Button size="xs" variant="outline" onClick={() => setViewPayment(p)}>
                    <Eye className="mr-1 size-3" /> View Receipt
                  </Button>
                ),
              },
            ]}
          />
        </CardContent>
      </Card>

      {/* Official Receipt Dialog */}
      <Dialog open={!!viewPayment} onOpenChange={(o) => !o && setViewPayment(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Official Payment Receipt</DialogTitle>
            <DialogDescription>{data.school.name}</DialogDescription>
          </DialogHeader>

          {viewPayment ? (
            <div className="space-y-4 rounded-md border p-4 text-xs">
              <div className="flex justify-between border-b pb-2">
                <div>
                  <div className="font-bold text-foreground">{data.school.name}</div>
                  <div className="text-muted-foreground">{data.school.phone}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-foreground">{viewPayment.receiptNo}</div>
                  <div className="text-muted-foreground">{fmtDate(viewPayment.paymentDate)}</div>
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-muted-foreground">Received from:</div>
                {(() => {
                  const st = data.students.find((s) => s.id === viewPayment.studentId);
                  return (
                    <div className="font-semibold text-sm text-foreground">
                      {st ? `${st.firstName} ${st.lastName}` : viewPayment.studentId} (
                      {st?.admissionNo})
                    </div>
                  );
                })()}
              </div>

              <div className="space-y-1.5 border-t border-b py-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Amount Paid:</span>
                  <span className="font-mono font-bold text-base text-emerald-700">
                    ₦{viewPayment.amount.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Payment Channel:</span>
                  <span>{viewPayment.method}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Transaction Reference:</span>
                  <span className="font-mono">{viewPayment.reference}</span>
                </div>
                {viewPayment.notes ? (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Notes:</span>
                    <span>{viewPayment.notes}</span>
                  </div>
                ) : null}
              </div>

              <div className="flex justify-between text-muted-foreground">
                <span>Issued by: {viewPayment.recordedBy}</span>
                <span className="font-semibold text-emerald-700">✓ VERIFIED</span>
              </div>

              <DialogFooter className="flex justify-between sm:justify-between items-center pt-2">
                <Button variant="outline" size="sm" onClick={() => window.print()}>
                  <Printer className="mr-1.5 size-4" /> Print Receipt
                </Button>
                <Button size="sm" onClick={() => setViewPayment(null)}>
                  Done
                </Button>
              </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
