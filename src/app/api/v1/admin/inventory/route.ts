import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

const itemSchema = z.object({
  kind: z.literal("ITEM"),
  name: z.string().trim().min(2).max(120),
  sku: z.string().trim().min(2).max(32).transform((v) => v.toUpperCase()),
  unit: z.string().trim().min(1).max(24).default("pcs"),
  quantity: z.coerce.number().nonnegative().default(0),
  minThreshold: z.coerce.number().nonnegative().default(5),
});

const txnSchema = z.object({
  kind: z.literal("TXN"),
  itemId: z.string().min(1),
  txnType: z.enum(["IN", "OUT"]),
  quantity: z.coerce.number().positive(),
  notes: z.string().trim().max(200).optional(),
});

export async function GET() {
  try {
    const ctx = await requirePermission("staff:read");
    const societyId = requireSocietyId(ctx);
    const items = await prisma.inventoryItem.findMany({
      where: { societyId },
      orderBy: { name: "asc" },
      include: {
        transactions: { orderBy: { createdAt: "desc" }, take: 3 },
      },
    });
    return ok({
      items: items.map((i) => ({
        id: i.id,
        name: i.name,
        sku: i.sku,
        unit: i.unit,
        quantity: Number(i.quantity),
        minThreshold: Number(i.minThreshold),
        isLowStock: Number(i.quantity) <= Number(i.minThreshold),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("staff:write");
    const societyId = requireSocietyId(ctx);
    const raw = await request.json();

    if (raw?.kind === "ITEM") {
      const body = itemSchema.parse(raw);
      const item = await prisma.inventoryItem.create({
        data: {
          societyId,
          name: body.name,
          sku: body.sku,
          unit: body.unit,
          quantity: body.quantity,
          minThreshold: body.minThreshold,
        },
      });
      return ok({ item }, 201);
    }

    const body = txnSchema.parse(raw);
    const existing = await prisma.inventoryItem.findFirst({
      where: { id: body.itemId, societyId },
    });
    if (!existing) throw new ApiError(404, "Inventory item not found.");

    const current = Number(existing.quantity);
    const nextQty = body.txnType === "IN" ? current + body.quantity : current - body.quantity;
    if (nextQty < 0) {
      throw new ApiError(400, `Insufficient stock. Available: ${current} ${existing.unit}.`);
    }

    await prisma.$transaction([
      prisma.inventoryItem.update({ where: { id: existing.id }, data: { quantity: nextQty } }),
      prisma.inventoryTransaction.create({
        data: {
          societyId,
          itemId: existing.id,
          txnType: body.txnType,
          quantity: body.quantity,
          notes: body.notes || null,
        },
      }),
    ]);

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: `INVENTORY_${body.txnType}`,
      entityType: "InventoryItem",
      entityId: existing.id,
      metadata: { quantity: body.quantity, nextQty },
    });

    return ok({ quantity: nextQty });
  } catch (err) {
    return handleApiError(err);
  }
}
