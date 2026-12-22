import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

const createExpenseSchema = z.object({
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().min(3).max(240),
  amount: z.coerce.number().positive(),
  taxAmount: z.coerce.number().nonnegative().default(0),
  expenseDate: z.string().optional(),
});

export async function GET() {
  try {
    const ctx = await requirePermission("accounting:read");
    const societyId = requireSocietyId(ctx);

    const expenses = await prisma.expense.findMany({
      where: { societyId },
      orderBy: { expenseDate: "desc" },
      take: 100,
      include: {
        createdBy: { select: { fullName: true } },
        vendor: { select: { name: true } },
      },
    });

    return ok({
      expenses: expenses.map((e) => ({
        id: e.id,
        voucherNumber: e.voucherNumber,
        category: e.category,
        description: e.description,
        amount: Number(e.amount),
        taxAmount: Number(e.taxAmount),
        expenseDate: e.expenseDate.toISOString(),
        status: e.status,
        createdByName: e.createdBy.fullName,
        vendorName: e.vendor?.name ?? null,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("accounting:write");
    const societyId = requireSocietyId(ctx);
    const body = createExpenseSchema.parse(await request.json());

    const voucher = `EXP-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`;
    const expense = await prisma.expense.create({
      data: {
        societyId,
        createdById: ctx.userId,
        voucherNumber: voucher,
        category: body.category,
        description: body.description,
        amount: body.amount,
        taxAmount: body.taxAmount,
        expenseDate: body.expenseDate ? new Date(body.expenseDate) : new Date(),
        status: "SUBMITTED",
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "EXPENSE_CREATED",
      entityType: "Expense",
      entityId: expense.id,
      metadata: { voucher, amount: body.amount, category: body.category },
    });

    return ok({ expense }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requirePermission("accounting:approve");
    const societyId = requireSocietyId(ctx);
    const { id, decision, comments } = z
      .object({
        id: z.string().min(1),
        decision: z.enum(["APPROVED", "REJECTED", "PAID"]),
        comments: z.string().trim().max(240).optional(),
      })
      .parse(await request.json());

    const existing = await prisma.expense.findFirst({
      where: { id, societyId },
    });
    if (!existing) throw new ApiError(404, "Expense not found.", "NOT_FOUND");

    await prisma.$transaction([
      prisma.expense.update({
        where: { id },
        data: {
          status: decision,
          ...(decision === "PAID" ? { paidAt: new Date() } : {}),
        },
      }),
      prisma.expenseApproval.create({
        data: {
          expenseId: id,
          approverId: ctx.userId,
          decision,
          comments: comments || null,
        },
      }),
    ]);

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: `EXPENSE_${decision}`,
      entityType: "Expense",
      entityId: id,
      metadata: { voucherNumber: existing.voucherNumber },
    });

    return ok({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
