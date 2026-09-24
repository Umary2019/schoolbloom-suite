import { getDb, mutate, uid, nowIso } from "@/lib/db";
import { auditService } from "@/services/auditService";
import type { FeeStructure, ID, Invoice, Payment } from "@/types";

export interface FinancialSummary {
  totalInvoiced: number;
  totalCollected: number;
  totalOutstanding: number;
  collectionRate: number;
  invoiceCount: number;
  paidCount: number;
  partialCount: number;
  unpaidCount: number;
}

export const financeService = {
  getFeeStructures(): FeeStructure[] {
    return getDb().feeStructures;
  },

  createFeeStructure(data: Omit<FeeStructure, "id">): FeeStructure {
    const fee: FeeStructure = { ...data, id: uid("fee") };
    mutate((db) => {
      db.feeStructures.push(fee);
    });
    auditService.log(
      "Fee Structure Created",
      "FeeStructure",
      `Created fee ${data.name} (₦${data.amount})`,
    );
    return fee;
  },

  updateFeeStructure(id: ID, data: Partial<FeeStructure>): void {
    mutate((db) => {
      const idx = db.feeStructures.findIndex((f) => f.id === id);
      if (idx !== -1) {
        db.feeStructures[idx] = { ...db.feeStructures[idx], ...data };
      }
    });
    auditService.log("Fee Structure Updated", "FeeStructure", `Updated fee structure ${id}`);
  },

  deleteFeeStructure(id: ID): void {
    mutate((db) => {
      db.feeStructures = db.feeStructures.filter((f) => f.id !== id);
    });
    auditService.log("Fee Structure Deleted", "FeeStructure", `Deleted fee structure ${id}`);
  },

  getInvoices(studentId?: ID): Invoice[] {
    const list = getDb().invoices;
    return studentId ? list.filter((i) => i.studentId === studentId) : list;
  },

  getInvoice(id: ID): Invoice | undefined {
    return getDb().invoices.find((i) => i.id === id);
  },

  createInvoice(
    data: Omit<
      Invoice,
      "id" | "invoiceNo" | "paidAmount" | "balance" | "status" | "createdAt" | "totalAmount"
    >,
  ): Invoice {
    const id = uid("inv");
    const count = getDb().invoices.length + 1;
    const invoiceNo = `INV-2026-${String(count).padStart(4, "0")}`;
    const totalAmount = data.items.reduce((sum, item) => sum + item.amount, 0);

    const invoice: Invoice = {
      ...data,
      id,
      invoiceNo,
      totalAmount,
      paidAmount: 0,
      balance: totalAmount,
      status: "unpaid",
      createdAt: nowIso().slice(0, 10),
    };

    mutate((db) => {
      db.invoices.unshift(invoice);
    });

    auditService.log(
      "Invoice Generated",
      "Invoice",
      `Generated invoice ${invoiceNo} for student ${data.studentId} (₦${totalAmount.toLocaleString()})`,
    );

    return invoice;
  },

  getPayments(invoiceId?: ID): Payment[] {
    const list = getDb().payments;
    return invoiceId ? list.filter((p) => p.invoiceId === invoiceId) : list;
  },

  recordPayment(params: {
    invoiceId: ID;
    amount: number;
    method: Payment["method"];
    reference: string;
    recordedBy: string;
    notes?: string;
  }): { success: boolean; payment?: Payment; error?: string } {
    const db = getDb();
    const inv = db.invoices.find((i) => i.id === params.invoiceId);
    if (!inv) return { success: false, error: "Invoice not found." };
    if (params.amount <= 0)
      return { success: false, error: "Payment amount must be greater than zero." };

    const paymentId = uid("pay");
    const count = db.payments.length + 1;
    const receiptNo = `REC-2026-${String(count).padStart(4, "0")}`;

    const payment: Payment = {
      id: paymentId,
      receiptNo,
      invoiceId: params.invoiceId,
      studentId: inv.studentId,
      amount: params.amount,
      method: params.method,
      reference: params.reference,
      paymentDate: nowIso().slice(0, 10),
      recordedBy: params.recordedBy,
      notes: params.notes,
    };

    mutate((draft) => {
      draft.payments.unshift(payment);
      const targetInv = draft.invoices.find((i) => i.id === params.invoiceId);
      if (targetInv) {
        targetInv.paidAmount += params.amount;
        targetInv.balance = Math.max(0, targetInv.totalAmount - targetInv.paidAmount);
        targetInv.status = targetInv.balance === 0 ? "paid" : "partial";
      }
    });

    auditService.log(
      "Payment Recorded",
      "Payment",
      `Recorded payment of ₦${params.amount.toLocaleString()} on receipt ${receiptNo} for invoice ${inv.invoiceNo}`,
    );

    return { success: true, payment };
  },

  getFinancialSummary(): FinancialSummary {
    const invoices = getDb().invoices;
    const totalInvoiced = invoices.reduce((sum, i) => sum + i.totalAmount, 0);
    const totalCollected = invoices.reduce((sum, i) => sum + i.paidAmount, 0);
    const totalOutstanding = Math.max(0, totalInvoiced - totalCollected);
    const collectionRate = totalInvoiced > 0 ? (totalCollected / totalInvoiced) * 100 : 0;

    const paidCount = invoices.filter((i) => i.status === "paid").length;
    const partialCount = invoices.filter((i) => i.status === "partial").length;
    const unpaidCount = invoices.filter(
      (i) => i.status === "unpaid" || i.status === "overdue",
    ).length;

    return {
      totalInvoiced,
      totalCollected,
      totalOutstanding,
      collectionRate,
      invoiceCount: invoices.length,
      paidCount,
      partialCount,
      unpaidCount,
    };
  },
};
