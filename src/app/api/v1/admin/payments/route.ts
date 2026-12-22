import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

const recordPaymentSchema = z.object({
  invoiceId: z.string().min(1),
  amount: z.coerce.number().positive(),
  mode: z.enum(["UPI", "CARD", "NET_BANKING", "CASH", "CHEQUE", "BANK_TRANSFER", "OTHER"]),
  referenceNumber: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(240).optional(),
  verifyNow: z.boolean().default(true),
});

export async function GET() {
  try {
    const ctx = await requirePermission("billing:read");
    const societyId = requireSocietyId(ctx);

    const [payments, pendingInvoices] = await Promise.all([
      prisma.payment.findMany({
        where: { societyId },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          invoice: {
            select: {
              invoiceNumber: true,
              billingMonth: true,
              flat: { select: { flatNumber: true } },
            },
          },
          receipt: { select: { receiptNumber: true, issuedAt: true } },
        },
      }),
      prisma.invoice.findMany({
        where: {
          societyId,
          status: { in: ["PENDING", "PARTIALLY_PAID", "OVERDUE"] },
        },
        orderBy: { dueDate: "asc" },
        take: 80,
        include: { flat: { select: { flatNumber: true } } },
      }),
    ]);

    return ok({
      payments: payments.map((p) => ({
        id: p.id,
        amount: Number(p.amount),
        mode: p.mode,
        status: p.status,
        referenceNumber: p.referenceNumber,
        paidAt: p.paidAt?.toISOString() ?? p.createdAt.toISOString(),
        invoiceNumber: p.invoice.invoiceNumber,
        billingMonth: p.invoice.billingMonth,
        flatNumber: p.invoice.flat.flatNumber,
        receiptNumber: p.receipt?.receiptNumber ?? null,
      })),
      pendingInvoices: pendingInvoices.map((i) => ({
        id: i.id,
        invoiceNumber: i.invoiceNumber,
        flatNumber: i.flat.flatNumber,
        billingMonth: i.billingMonth,
        balance: Math.max(Number(i.totalAmount) - Number(i.paidAmount), 0),
        status: i.status,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("payments:verify");
    const societyId = requireSocietyId(ctx);
    const body = recordPaymentSchema.parse(await request.json());

    const invoice = await prisma.invoice.findFirst({
      where: { id: body.invoiceId, societyId },
      include: { flat: { select: { flatNumber: true } } },
    });
    if (!invoice) throw new ApiError(404, "Invoice not found.", "NOT_FOUND");

    const balance = Number(invoice.totalAmount) - Number(invoice.paidAmount);
    if (body.amount > balance + 0.01) {
      throw new ApiError(400, `Payment exceeds remaining balance (₹${balance.toFixed(2)}).`);
    }

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          societyId,
          invoiceId: invoice.id,
          amount: body.amount,
          mode: body.mode,
          status: body.verifyNow ? "VERIFIED" : "PENDING_VERIFICATION",
          referenceNumber: body.referenceNumber || `OFF-${Date.now().toString().slice(-6)}`,
          notes: body.notes || null,
          paidAt: new Date(),
          verifiedByUserId: body.verifyNow ? ctx.userId : null,
          verifiedAt: body.verifyNow ? new Date() : null,
        },
      });

      if (body.verifyNow) {
        const nextPaid = Number(invoice.paidAmount) + body.amount;
        const nextStatus =
          nextPaid + 0.01 >= Number(invoice.totalAmount) ? "PAID" : "PARTIALLY_PAID";

        await tx.invoice.update({
          where: { id: invoice.id },
          data: { paidAmount: nextPaid, status: nextStatus },
        });

        await tx.receipt.create({
          data: {
            societyId,
            paymentId: payment.id,
            receiptNumber: `RCP-${Date.now().toString().slice(-7)}`,
            amount: body.amount,
          },
        });
      }

      return payment;
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: body.verifyNow ? "PAYMENT_RECORDED_AND_VERIFIED" : "PAYMENT_LOGGED",
      entityType: "Payment",
      entityId: result.id,
      metadata: {
        invoiceNumber: invoice.invoiceNumber,
        flatNumber: invoice.flat.flatNumber,
        amount: body.amount,
        mode: body.mode,
      },
    });

    return ok({ payment: result }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requirePermission("payments:verify");
    const societyId = requireSocietyId(ctx);
    const { id, decision } = z
      .object({ id: z.string().min(1), decision: z.enum(["VERIFIED", "REJECTED"]) })
      .parse(await request.json());

    const payment = await prisma.payment.findFirst({
      where: { id, societyId, status: "PENDING_VERIFICATION" },
      include: { invoice: true },
    });
    if (!payment) throw new ApiError(404, "Pending payment not found.", "NOT_FOUND");

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: decision,
          verifiedByUserId: ctx.userId,
          verifiedAt: new Date(),
        },
      });
      if (decision === "VERIFIED") {
        const nextPaid = Number(payment.invoice.paidAmount) + Number(payment.amount);
        await tx.invoice.update({
          where: { id: payment.invoiceId },
          data: {
            paidAmount: nextPaid,
            status:
              nextPaid + 0.01 >= Number(payment.invoice.totalAmount)
                ? "PAID"
                : "PARTIALLY_PAID",
          },
        });
        await tx.receipt.create({
          data: {
            societyId,
            paymentId: payment.id,
            receiptNumber: `RCP-${Date.now().toString().slice(-7)}`,
            amount: payment.amount,
          },
        });
      }
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: `PAYMENT_${decision}`,
      entityType: "Payment",
      entityId: payment.id,
    });

    return ok({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
