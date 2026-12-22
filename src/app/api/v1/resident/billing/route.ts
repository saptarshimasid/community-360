import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAuth, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function GET() {
  try {
    const ctx = await requireAuth();
    const societyId = requireSocietyId(ctx);

    const resident = await prisma.resident.findUnique({
      where: { userId: ctx.userId },
      include: { memberships: { where: { societyId, isActive: true }, select: { flatId: true } } },
    });
    const flatIds = resident?.memberships.map((m) => m.flatId) ?? [];

    const [invoices, payments] =
      flatIds.length > 0
        ? await Promise.all([
            prisma.invoice.findMany({
              where: { societyId, flatId: { in: flatIds } },
              orderBy: { billingMonth: "desc" },
              include: {
                flat: { select: { flatNumber: true } },
                items: true,
              },
            }),
            prisma.payment.findMany({
              where: { societyId, invoice: { flatId: { in: flatIds } } },
              orderBy: { createdAt: "desc" },
              include: {
                invoice: { select: { invoiceNumber: true, billingMonth: true } },
                receipt: { select: { receiptNumber: true, issuedAt: true } },
              },
            }),
          ])
        : [[], []];

    const societySettings = await prisma.societySetting.findUnique({
      where: { societyId },
      select: { bankAccountName: true, bankName: true, bankAccountMasked: true, bankIfsc: true, upiId: true },
    });

    return ok({
      paymentInfo: societySettings,
      invoices: invoices.map((i) => ({
        id: i.id,
        invoiceNumber: i.invoiceNumber,
        billingMonth: i.billingMonth,
        flatNumber: i.flat.flatNumber,
        dueDate: i.dueDate.toISOString(),
        totalAmount: Number(i.totalAmount),
        paidAmount: Number(i.paidAmount),
        balance: Math.max(Number(i.totalAmount) - Number(i.paidAmount), 0),
        status: i.status,
        items: i.items.map((it) => ({ description: it.description, amount: Number(it.amount) })),
      })),
      payments: payments.map((p) => ({
        id: p.id,
        amount: Number(p.amount),
        mode: p.mode,
        status: p.status,
        referenceNumber: p.referenceNumber,
        invoiceNumber: p.invoice.invoiceNumber,
        receiptNumber: p.receipt?.receiptNumber ?? null,
        createdAt: p.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const societyId = requireSocietyId(ctx);
    const body = z
      .object({
        invoiceId: z.string().min(1),
        amount: z.coerce.number().positive(),
        mode: z.enum(["UPI", "BANK_TRANSFER", "CHEQUE", "CASH"]),
        referenceNumber: z.string().trim().min(4).max(80),
        notes: z.string().trim().max(240).optional(),
      })
      .parse(await request.json());

    const resident = await prisma.resident.findUnique({
      where: { userId: ctx.userId },
      include: { memberships: { where: { societyId, isActive: true }, select: { flatId: true } } },
    });
    const flatIds = resident?.memberships.map((m) => m.flatId) ?? [];

    const invoice = await prisma.invoice.findFirst({
      where: { id: body.invoiceId, societyId, flatId: { in: flatIds } },
    });
    if (!invoice) throw new ApiError(404, "Invoice not found for your flat.");

    // Always PENDING_VERIFICATION — never auto-mark paid from resident submission!
    const payment = await prisma.payment.create({
      data: {
        societyId,
        invoiceId: invoice.id,
        amount: body.amount,
        mode: body.mode,
        status: "PENDING_VERIFICATION",
        referenceNumber: body.referenceNumber,
        notes: body.notes || null,
        paidAt: new Date(),
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "RESIDENT_OFFLINE_PAYMENT_SUBMITTED",
      entityType: "Payment",
      entityId: payment.id,
      metadata: { referenceNumber: body.referenceNumber, amount: body.amount },
    });

    return ok({ payment, message: "Submitted for treasurer verification." }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
