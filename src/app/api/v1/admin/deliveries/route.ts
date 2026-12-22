import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { generateOtp } from "@/lib/auth/crypto";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

const createDeliverySchema = z.object({
  flatId: z.string().min(1),
  carrier: z.string().trim().min(2).max(80),
  recipientName: z.string().trim().max(120).optional(),
  leaveAtGate: z.boolean().default(true),
});

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("visitors:write");
    const societyId = requireSocietyId(ctx);
    const body = createDeliverySchema.parse(await request.json());

    const flat = await prisma.flat.findFirst({
      where: { id: body.flatId, societyId, deletedAt: null },
      select: { id: true, flatNumber: true },
    });
    if (!flat) throw new ApiError(404, "Flat not found.", "NOT_FOUND");

    const delivery = await prisma.deliveryRecord.create({
      data: {
        societyId,
        flatId: flat.id,
        carrier: body.carrier,
        recipientName: body.recipientName || null,
        leaveAtGate: body.leaveAtGate,
        collectionOtp: generateOtp(4),
        guardUserId: ctx.userId,
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "DELIVERY_RECEIVED",
      entityType: "DeliveryRecord",
      entityId: delivery.id,
      metadata: { carrier: body.carrier, flatNumber: flat.flatNumber },
    });

    return ok({ delivery }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requirePermission("visitors:write");
    const societyId = requireSocietyId(ctx);
    const { id, collectedByName } = z
      .object({ id: z.string().min(1), collectedByName: z.string().trim().optional() })
      .parse(await request.json());

    const existing = await prisma.deliveryRecord.findFirst({
      where: { id, societyId },
    });
    if (!existing) throw new ApiError(404, "Delivery record not found.", "NOT_FOUND");

    const updated = await prisma.deliveryRecord.update({
      where: { id },
      data: {
        collectedAt: new Date(),
        collectedByName: collectedByName || "Resident",
      },
    });
    return ok({ delivery: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
