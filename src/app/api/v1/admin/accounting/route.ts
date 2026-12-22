import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

const accountHeadSchema = z.object({
  kind: z.literal("ACCOUNT_HEAD"),
  code: z.string().trim().min(2).max(20).transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2).max(120),
  type: z.enum(["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"]),
});

const ledgerEntrySchema = z.object({
  kind: z.literal("LEDGER_ENTRY"),
  accountHeadId: z.string().min(1),
  voucherType: z.enum(["RECEIPT", "PAYMENT", "JOURNAL", "DEBIT_NOTE", "CREDIT_NOTE"]).default("JOURNAL"),
  direction: z.enum(["DEBIT", "CREDIT"]),
  amount: z.coerce.number().positive(),
  description: z.string().trim().min(3).max(240),
  entryDate: z.string().optional(),
});

export async function GET() {
  try {
    const ctx = await requirePermission("accounting:read");
    const societyId = requireSocietyId(ctx);

    const [heads, entries, paymentsAgg, expensesAgg] = await Promise.all([
      prisma.accountHead.findMany({
        where: { societyId },
        orderBy: { code: "asc" },
      }),
      prisma.ledgerEntry.findMany({
        where: { societyId },
        orderBy: { entryDate: "desc" },
        take: 100,
        include: { accountHead: { select: { code: true, name: true, type: true } } },
      }),
      prisma.payment.aggregate({
        where: { societyId, status: "VERIFIED" },
        _sum: { amount: true },
      }),
      prisma.expense.aggregate({
        where: { societyId, status: { in: ["APPROVED", "PAID"] } },
        _sum: { amount: true },
      }),
    ]);

    const totalDebit = entries
      .filter((e) => e.direction === "DEBIT")
      .reduce((s, e) => s + Number(e.amount), 0);
    const totalCredit = entries
      .filter((e) => e.direction === "CREDIT")
      .reduce((s, e) => s + Number(e.amount), 0);

    return ok({
      accountHeads: heads,
      entries: entries.map((e) => ({
        id: e.id,
        voucherType: e.voucherType,
        voucherNumber: e.voucherNumber,
        entryDate: e.entryDate.toISOString(),
        direction: e.direction,
        amount: Number(e.amount),
        description: e.description,
        accountName: `${e.accountHead.code} · ${e.accountHead.name}`,
        accountType: e.accountHead.type,
      })),
      summary: {
        verifiedCollections: Number(paymentsAgg._sum.amount ?? 0),
        approvedExpenses: Number(expensesAgg._sum.amount ?? 0),
        ledgerDebits: totalDebit,
        ledgerCredits: totalCredit,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("accounting:write");
    const societyId = requireSocietyId(ctx);
    const raw = await request.json();

    if (raw?.kind === "ACCOUNT_HEAD") {
      const body = accountHeadSchema.parse(raw);
      const head = await prisma.accountHead.create({
        data: { societyId, code: body.code, name: body.name, type: body.type },
      });
      await writeAuditLog({
        societyId,
        actorId: ctx.userId,
        action: "ACCOUNT_HEAD_CREATED",
        entityType: "AccountHead",
        entityId: head.id,
      });
      return ok({ accountHead: head }, 201);
    }

    const body = ledgerEntrySchema.parse(raw);
    const head = await prisma.accountHead.findFirst({
      where: { id: body.accountHeadId, societyId },
    });
    if (!head) throw new ApiError(404, "Account head not found.", "NOT_FOUND");

    const entry = await prisma.ledgerEntry.create({
      data: {
        societyId,
        accountHeadId: head.id,
        voucherType: body.voucherType,
        voucherNumber: `${body.voucherType.slice(0, 3)}-${Date.now().toString().slice(-6)}`,
        entryDate: body.entryDate ? new Date(body.entryDate) : new Date(),
        direction: body.direction,
        amount: body.amount,
        description: body.description,
        createdById: ctx.userId,
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "LEDGER_ENTRY_POSTED",
      entityType: "LedgerEntry",
      entityId: entry.id,
      metadata: { voucherNumber: entry.voucherNumber, amount: body.amount, direction: body.direction },
    });

    return ok({ entry }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
