import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  CreditCard,
  DollarSign,
  Download,
  FileText,
  Plus,
  Receipt,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { financeService } from "@/services/financeService";
import { studentService } from "@/services/studentService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatCard } from "@/components/app/StatCard";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, SelectField, fmtDate } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Payment } from "@/types";

export const Route = createFileRoute("/_shell/finance/")({
  head: () => ({ meta: [{ title: "Finance & Accounts Dashboard — GISS Portal" }] }),
  component: FinanceDashboardPage,
});

function FinanceDashboardPage() {
  const { user, hasRole } = useAuth();
  const canManage = hasRole("administrator", "principal", "accountant");

  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [payAmount, setPayAmount] = useState(50000);
  const [payMethod, setPayMethod] = useState<Payment["method"]>("Bank Transfer");
  const [payRef, setPayRef] = useState(`TX-${Math.floor(100000 + Math.random() * 900000)}`);
  const [payNotes, setPayNotes] = useState("");

  const { data, loading, refresh } = useLiveData(() => {
    const summary = financeService.getFinancialSummary();
    const invoices = financeService.getInvoices();
    const payments = financeService.getPayments();
    const students = studentService.getStudents();
    return { summary, invoices, payments, students };
  });

  const recentPayments = useMemo(() => {
    if (!data) return [];
    return data.payments.slice(0, 8);
  }, [data]);

  const unpaidInvoices = useMemo(() => {
    if (!data) return [];
    return data.invoices.filter((i) => i.balance > 0);
  }, [data]);

  function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedInvoiceId || payAmount <= 0) {
      toast.error("Please select an invoice and enter a valid amount");
      return;
    }

    const res = financeService.recordPayment({
      invoiceId: selectedInvoiceId,
      amount: payAmount,
      method: payMethod,
      reference: payRef,
      recordedBy: user ? `${user.name} (${user.role})` : "Bursary Officer",
      notes: payNotes || undefined,
    });

    if (!res.success) {
      toast.error(res.error ?? "Failed to record payment");
      return;
    }

    toast.success(`Receipt ${res.payment?.receiptNo} generated successfully`);
    setPayDialogOpen(false);
    setSelectedInvoiceId("");
    setPayNotes("");
    refresh();
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Finance & Bursary" description="Loading financial ledger…" />
        <TableSkeleton rows={4} cols={4} />
      </div>
    );
  }

  const { summary } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance & Bursary Dashboard"
        description="Term tuition billing, revenue collections, outstanding balances, and payment receipts."
        action={
          <div className="flex gap-2">
            <Link to="/finance/invoices">
              <Button variant="outline" size="sm">
                <FileText className="mr-1.5 size-4" /> View Invoices
              </Button>
            </Link>
            {canManage ? (
              <Button
                size="sm"
                onClick={() => {
                  setSelectedInvoiceId(unpaidInvoices[0]?.id ?? "");
                  setPayAmount(unpaidInvoices[0]?.balance ?? 50000);
                  setPayRef(`TX-${Math.floor(100000 + Math.random() * 900000)}`);
                  setPayDialogOpen(true);
                }}
              >
                <Plus className="mr-1.5 size-4" /> Record Payment
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Total Billed Revenue"
          value={`₦${summary.totalInvoiced.toLocaleString()}`}
          icon={<DollarSign className="size-4" />}
        />
        <StatCard
          label="Total Collections Received"
          value={`₦${summary.totalCollected.toLocaleString()}`}
          icon={<Wallet className="size-4 text-emerald-600" />}
        />
        <StatCard
          label="Outstanding Balances"
          value={`₦${summary.totalOutstanding.toLocaleString()}`}
          icon={<CreditCard className="size-4 text-destructive" />}
        />
        <StatCard
          label="Fee Collection Rate"
          value={`${summary.collectionRate.toFixed(1)}%`}
          icon={<TrendingUp className="size-4 text-primary" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Billing & Collection Status</CardTitle>
            <CardDescription>
              Breakdown of {summary.invoiceCount} generated student invoices
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-medium">
                <span>Collection Progress</span>
                <span>{summary.collectionRate.toFixed(1)}%</span>
              </div>
              <Progress value={summary.collectionRate} className="mt-1.5 h-2" />
            </div>

            <div className="space-y-2 border-t pt-3 text-xs">
              <div className="flex justify-between py-1">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-emerald-600" />
                  Fully Paid Invoices
                </span>
                <span className="font-semibold">{summary.paidCount}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-amber-500" />
                  Partially Settled
                </span>
                <span className="font-semibold">{summary.partialCount}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-rose-500" />
                  Unpaid / Overdue
                </span>
                <span className="font-semibold">{summary.unpaidCount}</span>
              </div>
            </div>

            <div className="border-t pt-3">
              <Link
                to="/finance/fees"
                className="block text-xs font-medium text-primary hover:underline"
              >
                Configure Fee Structures & Levies →
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Recent Payment Receipts</CardTitle>
              <CardDescription>
                Latest simulated bank transfers, cards, and receipts
              </CardDescription>
            </div>
            <Link to="/finance/payments">
              <Button variant="ghost" size="xs">
                View All Payments
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <DataTable
              rows={recentPayments}
              rowKey={(p) => p.id}
              empty={
                <EmptyState
                  icon={<Receipt className="size-8" />}
                  title="No payment receipts recorded"
                  description="Click 'Record Payment' to register fee payments."
                />
              }
              columns={[
                {
                  header: "Receipt No",
                  cell: (p) => (
                    <span className="font-mono text-xs font-semibold">{p.receiptNo}</span>
                  ),
                },
                {
                  header: "Student",
                  cell: (p) => {
                    const st = data.students.find((s) => s.id === p.studentId);
                    return st ? (
                      <span className="font-medium text-foreground">
                        {st.firstName} {st.lastName}
                      </span>
                    ) : (
                      p.studentId
                    );
                  },
                },
                {
                  header: "Amount",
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
                  header: "Date",
                  cell: (p) => (
                    <span className="text-xs text-muted-foreground">{fmtDate(p.paymentDate)}</span>
                  ),
                },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      {/* Record Payment Dialog */}
      <Dialog open={payDialogOpen} onOpenChange={setPayDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Record Student Fee Payment</DialogTitle>
            <DialogDescription>
              Generate an official payment receipt and reconcile student invoice balance.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div>
              <Label>Select Invoice to Credit</Label>
              <SelectField
                value={selectedInvoiceId}
                onChange={(v) => {
                  setSelectedInvoiceId(v);
                  const inv = data.invoices.find((i) => i.id === v);
                  if (inv) setPayAmount(inv.balance);
                }}
                options={unpaidInvoices.map((inv) => {
                  const st = data.students.find((s) => s.id === inv.studentId);
                  const stName = st ? `${st.firstName} ${st.lastName}` : inv.studentId;
                  return {
                    value: inv.id,
                    label: `${inv.invoiceNo} - ${stName} (Bal: ₦${inv.balance.toLocaleString()})`,
                  };
                })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="payAmt">Amount Received (NGN) *</Label>
                <Input
                  id="payAmt"
                  type="number"
                  required
                  min="1000"
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                />
              </div>
              <div>
                <Label>Payment Method</Label>
                <SelectField
                  value={payMethod}
                  onChange={(v) => setPayMethod(v as Payment["method"])}
                  options={[
                    { value: "Bank Transfer", label: "Bank Transfer" },
                    { value: "Card", label: "Card / POS" },
                    { value: "Cash", label: "Cash (Bursary)" },
                    { value: "Bank Draft", label: "Bank Draft" },
                  ]}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="payRef">Transaction Reference Number</Label>
              <Input
                id="payRef"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="e.g. TX-992102"
              />
            </div>

            <div>
              <Label htmlFor="payNote">Payment Notes</Label>
              <Input
                id="payNote"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="Optional notes…"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPayDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Issue Official Receipt</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
