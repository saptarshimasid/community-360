import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { toCsv } from "@/lib/format";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { handleApiError, ok } from "@/server/http";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requirePermission("reports:read");
    const societyId = requireSocietyId(ctx);
    const exportType = request.nextUrl.searchParams.get("export");

    const [invoices, expenses, payments] = await Promise.all([
      prisma.invoice.findMany({
        where: { societyId, status: { not: "CANCELLED" } },
        include: { flat: { select: { flatNumber: true } } },
        orderBy: { billingMonth: "desc" },
      }),
      prisma.expense.findMany({
        where: { societyId, status: { in: ["APPROVED", "PAID"] } },
        orderBy: { expenseDate: "desc" },
      }),
      prisma.payment.findMany({
        where: { societyId, status: "VERIFIED" },
        select: { mode: true, amount: true },
      }),
    ]);

    if (exportType === "dues") {
      const outstanding = invoices.filter((i) => Number(i.totalAmount) > Number(i.paidAmount));
      const csv = toCsv(
        ["Invoice", "Month", "Flat", "Total INR", "Paid INR", "Balance INR", "Status"],
        outstanding.map((i) => [
          i.invoiceNumber,
          i.billingMonth,
          i.flat.flatNumber,
          Number(i.totalAmount),
          Number(i.paidAmount),
          Number(i.totalAmount) - Number(i.paidAmount),
          i.status,
        ])
      );
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="outstanding-dues.csv"',
        },
      });
    }

    if (exportType === "expenses") {
      const csv = toCsv(
        ["Voucher", "Date", "Category", "Description", "Amount INR", "Status"],
        expenses.map((e) => [
          e.voucherNumber,
          e.expenseDate.toISOString().slice(0, 10),
          e.category,
          e.description,
          Number(e.amount),
          e.status,
        ])
      );
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="society-expenses.csv"',
        },
      });
    }

    const totalBilled = invoices.reduce((s, i) => s + Number(i.totalAmount), 0);
    const totalCollected = invoices.reduce((s, i) => s + Number(i.paidAmount), 0);
    const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);

    const byModeMap = new Map<string, number>();
    for (const p of payments) {
      byModeMap.set(p.mode, (byModeMap.get(p.mode) ?? 0) + Number(p.amount));
    }

    const byCatMap = new Map<string, number>();
    for (const e of expenses) {
      byCatMap.set(e.category, (byCatMap.get(e.category) ?? 0) + Number(e.amount));
    }

    const outstandingFlats = invoices
      .filter((i) => Number(i.totalAmount) > Number(i.paidAmount))
      .slice(0, 25)
      .map((i) => ({
        invoiceNumber: i.invoiceNumber,
        flatNumber: i.flat.flatNumber,
        billingMonth: i.billingMonth,
        balance: Number(i.totalAmount) - Number(i.paidAmount),
        status: i.status,
      }));

    return ok({
      totals: {
        billed: totalBilled,
        collected: totalCollected,
        pending: Math.max(totalBilled - totalCollected, 0),
        expenses: totalExpenses,
        surplus: totalCollected - totalExpenses,
        collectionRate: totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0,
      },
      paymentModes: Array.from(byModeMap.entries()).map(([mode, amount]) => ({ mode, amount })),
      expenseCategories: Array.from(byCatMap.entries())
        .map(([category, amount]) => ({ category, amount }))
        .sort((a, b) => b.amount - a.amount),
      outstandingFlats,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
