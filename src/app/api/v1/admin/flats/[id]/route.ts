import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { updateFlatSchema } from "@/lib/validators/society";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requirePermission("flats:read");
    const societyId = requireSocietyId(ctx);
    const { id } = await context.params;

    const flat = await prisma.flat.findFirst({
      where: { id, societyId, deletedAt: null },
      include: {
        tower: true,
        floor: true,
        memberships: {
          include: {
            resident: {
              include: { user: { select: { fullName: true, email: true, phone: true } } },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        ownershipRecords: {
          include: { resident: { include: { user: { select: { fullName: true } } } } },
          orderBy: { startDate: "desc" },
        },
        tenantRecords: {
          include: { resident: { include: { user: { select: { fullName: true } } } } },
          orderBy: { leaseStartDate: "desc" },
        },
        vehicles: true,
        parkingSlots: true,
      },
    });
    if (!flat) throw new ApiError(404, "Flat not found.", "NOT_FOUND");
    return ok({ flat });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requirePermission("flats:write");
    const societyId = requireSocietyId(ctx);
    const { id } = await context.params;
    const body = updateFlatSchema.parse(await request.json());

    const existing = await prisma.flat.findFirst({
      where: { id, societyId, deletedAt: null },
    });
    if (!existing) throw new ApiError(404, "Flat not found.", "NOT_FOUND");

    const flat = await prisma.flat.update({
      where: { id },
      data: {
        ...(body.flatNumber ? { flatNumber: body.flatNumber } : {}),
        ...(body.flatType ? { flatType: body.flatType } : {}),
        ...(body.areaSqFt !== undefined ? { areaSqFt: body.areaSqFt } : {}),
        ...(body.occupancyStatus ? { occupancyStatus: body.occupancyStatus } : {}),
        ...(body.intercomExt !== undefined ? { intercomExt: body.intercomExt || null } : {}),
        ...(body.electricityMeter !== undefined ? { electricityMeter: body.electricityMeter || null } : {}),
        ...(body.waterMeter !== undefined ? { waterMeter: body.waterMeter || null } : {}),
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "FLAT_UPDATED",
      entityType: "Flat",
      entityId: flat.id,
      metadata: { flatNumber: flat.flatNumber },
    });

    return ok({ flat });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requirePermission("flats:delete");
    const societyId = requireSocietyId(ctx);
    const { id } = await context.params;

    const existing = await prisma.flat.findFirst({
      where: { id, societyId, deletedAt: null },
    });
    if (!existing) throw new ApiError(404, "Flat not found.", "NOT_FOUND");

    await prisma.flat.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "FLAT_DELETED",
      entityType: "Flat",
      entityId: id,
      metadata: { flatNumber: existing.flatNumber },
    });

    return ok({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
