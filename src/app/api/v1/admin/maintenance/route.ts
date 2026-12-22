import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

const ruleSchema = z.object({
  kind: z.literal("RULE"),
  name: z.string().trim().min(2).max(120),
  chargeType: z.string().trim().min(2).max(60).default("MAINTENANCE"),
  calcMethod: z.enum(["FIXED", "PER_SQFT"]).default("FIXED"),
  amount: z.coerce.number().nonnegative(),
  ratePerSqFt: z.coerce.number().nonnegative().optional(),
  frequency: z.enum(["MONTHLY", "QUARTERLY", "ANNUAL", "ONE_TIME"]).default("MONTHLY"),
});

const generateBatchSchema = z.object({
  kind: z.literal("GENERATE_INVOICES"),
  billingMonth: z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM format"),
  dueDay: z.coerce.number().int().min(1).max(28).default(10),
  flatAmountFallback: z.coerce.number().positive().default(4500),
});

export async function GET() {
  try {
    const ctx = await requirePermission("billing:read");
    const societyId = requireSocietyId(ctx);

    const [rules, invoices, flatCount] = await Promise.all([
      prisma.maintenanceRule.findMany({
        where: { societyId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.invoice.findMany({
        where: { societyId },
        orderBy: [{ billingMonth: "desc" }, { createdAt: "desc" }],
        take: 100,
        include: {
          flat: { select: { flatNumber: true, tower: { select: { code: true } } } },
          items: true,
        },
      }),
      prisma.flat.count({ where: { societyId, deletedAt: null } }),
    ]);

    return ok({
      flatCount,
      rules: rules.map((r) => ({
        id: r.id,
        name: r.name,
        chargeType: r.chargeType,
        calcMethod: r.calcMethod,
        amount: Number(r.amount),
        ratePerSqFt: r.ratePerSqFt ? Number(r.ratePerSqFt) : null,
        frequency: r.frequency,
        isActive: r.isActive,
      })),
      invoices: invoices.map((i) => ({
        id: i.id,
        invoiceNumber: i.invoiceNumber,
        billingMonth: i.billingMonth,
        flatNumber: i.flat.flatNumber,
        towerCode: i.flat.tower.code,
        dueDate: i.dueDate.toISOString(),
        totalAmount: Number(i.totalAmount),
        paidAmount: Number(i.paidAmount),
        status: i.status,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("billing:write");
    const societyId = requireSocietyId(ctx);
    const raw = await request.json();

    if (raw?.kind === "RULE") {
      const body = ruleSchema.parse(raw);
      const rule = await prisma.maintenanceRule.create({
        data: {
          societyId,
          name: body.name,
          chargeType: body.chargeType,
          calcMethod: body.calcMethod,
          amount: body.amount,
          ratePerSqFt: body.ratePerSqFt ?? null,
          frequency: body.frequency,
          effectiveFrom: new Date(),
          isActive: true,
        },
      });
      await writeAuditLog({
        societyId,
        actorId: ctx.userId,
        action: "MAINTENANCE_RULE_CREATED",
        entityType: "MaintenanceRule",
        entityId: rule.id,
      });
      return ok({ rule }, 201);
    }

    const body = generateBatchSchema.parse(raw);
    const [year, month] = body.billingMonth.split("-").map(Number);
    const activeRules = await prisma.maintenanceRule.findMany({
      where: { societyId, isActive: true, frequency: "MONTHLY" },
    });
    const flats = await prisma.flat.findMany({
      where: { societyId, deletedAt: null },
      select: { id: true, flatNumber: true, areaSqFt: true },
    });

    const existingInvoices = await prisma.invoice.findMany({
      where: { societyId, billingMonth: body.billingMonth },
      select: { flatId: true },
    });
    const alreadyBilled = new Set(existingInvoices.map((e) => e.flatId));

    const toCreate = flats.filter((f) => !alreadyBilled.has(f.id));
    if (toCreate.length === 0) {
      throw new ApiError(
        409,
        `All ${flats.length} flats already have invoices for ${body.billingMonth}.`,
        "ALREADY_GENERATED"
      );
    }

    const compactMonth = body.billingMonth.replace("-", "");
    const createdCount = await prisma.$transaction(async (tx) => {
      let count = 0;
      for (const fl of toCreate) {
        const items =
          activeRules.length > 0
            ? activeRules.map((r) => {
                const amt =
                  r.calcMethod === "PER_SQFT" && r.ratePerSqFt
                    ? Math.round(Number(r.ratePerSqFt) * Number(fl.areaSqFt))
                    : Number(r.amount);
                return {
                  maintenanceRuleId: r.id,
                  description: r.name,
                  quantity: 1,
                  unitPrice: amt,
                  amount: amt,
                };
              })
            : [
                {
                  description: `Monthly Maintenance (${body.billingMonth})`,
                  quantity: 1,
                  unitPrice: body.flatAmountFallback,
                  amount: body.flatAmountFallback,
                },
              ];

        const total = items.reduce((s, item) => s + item.amount, 0);
        await tx.invoice.create({
          data: {
            societyId,
            flatId: fl.id,
            invoiceNumber: `INV-${compactMonth}-${fl.flatNumber}-${Date.now().toString().slice(-3)}`,
            billingMonth: body.billingMonth,
            issueDate: new Date(year!, month! - 1, 1),
            dueDate: new Date(year!, month! - 1, body.dueDay),
            subTotal: total,
            totalAmount: total,
            paidAmount: 0,
            status: "PENDING",
            items: { create: items },
          },
        });
        count++;
      }
      return count;
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "INVOICE_BATCH_GENERATED",
      entityType: "Invoice",
      metadata: { billingMonth: body.billingMonth, count: createdCount },
    });

    return ok({ generated: createdCount, billingMonth: body.billingMonth }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requirePermission("billing:write");
    const societyId = requireSocietyId(ctx);
    const { id, isActive } = z
      .object({ id: z.string().min(1), isActive: z.boolean() })
      .parse(await request.json());

    const updated = await prisma.maintenanceRule.updateMany({
      where: { id, societyId },
      data: { isActive },
    });
    if (updated.count === 0) throw new ApiError(404, "Rule not found.", "NOT_FOUND");
    return ok({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
