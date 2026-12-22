import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requirePermission("residents:read_pii");
    const societyId = requireSocietyId(ctx);
    const { id } = await context.params;

    const resident = await prisma.resident.findFirst({
      where: { id, societyId, deletedAt: null },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            isActive: true,
            lastLoginAt: true,
            createdAt: true,
          },
        },
        memberships: {
          include: { flat: { include: { tower: true } } },
          orderBy: { createdAt: "desc" },
        },
        familyMembers: true,
        documents: { orderBy: { uploadedAt: "desc" } },
        ownershipRecords: { include: { flat: true } },
        tenantRecords: { include: { flat: true } },
      },
    });
    if (!resident) throw new ApiError(404, "Resident not found.", "NOT_FOUND");
    return ok({ resident });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requirePermission("residents:write");
    const societyId = requireSocietyId(ctx);
    const { id } = await context.params;
    const body = (await request.json()) as {
      isActive?: boolean;
      moveOutDate?: string | null;
      notes?: string;
    };

    const existing = await prisma.resident.findFirst({
      where: { id, societyId, deletedAt: null },
    });
    if (!existing) throw new ApiError(404, "Resident not found.", "NOT_FOUND");

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.resident.update({
        where: { id },
        data: {
          ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
          ...(body.notes !== undefined ? { notes: body.notes } : {}),
        },
      });
      if (typeof body.isActive === "boolean") {
        await tx.residentFlatMembership.updateMany({
          where: { residentId: id, societyId },
          data: {
            isActive: body.isActive,
            ...(body.moveOutDate ? { moveOutDate: new Date(body.moveOutDate) } : {}),
          },
        });
        await tx.user.update({
          where: { id: existing.userId },
          data: { isActive: body.isActive },
        });
      }
      return res;
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: body.isActive === false ? "RESIDENT_DEACTIVATED" : "RESIDENT_UPDATED",
      entityType: "Resident",
      entityId: id,
    });

    return ok({ resident: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
