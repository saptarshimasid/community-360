import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { approvalDecisionSchema } from "@/lib/validators/resident";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ membershipId: string }> }
) {
  try {
    const ctx = await requirePermission("residents:approve");
    const societyId = requireSocietyId(ctx);
    const { membershipId } = await context.params;
    const body = approvalDecisionSchema.parse(await request.json());

    const membership = await prisma.residentFlatMembership.findFirst({
      where: { id: membershipId, societyId },
      include: {
        flat: true,
        resident: { include: { user: { select: { id: true, fullName: true } } } },
      },
    });
    if (!membership) {
      throw new ApiError(404, "Registration request not found.", "NOT_FOUND");
    }

    const updated = await prisma.$transaction(async (tx) => {
      const m = await tx.residentFlatMembership.update({
        where: { id: membershipId },
        data: {
          approvalStatus: body.decision,
          rejectionReason: body.decision === "REJECTED" ? body.rejectionReason || "Declined by society admin" : null,
          approvedById: ctx.userId,
          approvedAt: new Date(),
          isActive: body.decision === "APPROVED",
        },
      });

      await tx.resident.update({
        where: { id: membership.residentId },
        data: {
          status: body.decision,
          isActive: body.decision === "APPROVED",
        },
      });

      if (body.decision === "APPROVED") {
        if (membership.membershipType === "OWNER" || membership.membershipType === "CO_OWNER") {
          const existingOwn = await tx.ownershipRecord.findFirst({
            where: { flatId: membership.flatId, residentId: membership.residentId, isCurrent: true },
          });
          if (!existingOwn) {
            await tx.ownershipRecord.create({
              data: {
                societyId,
                flatId: membership.flatId,
                residentId: membership.residentId,
                startDate: membership.moveInDate ?? new Date(),
                isCurrent: true,
              },
            });
          }
          await tx.flat.update({
            where: { id: membership.flatId },
            data: { occupancyStatus: "OWNER_OCCUPIED" },
          });
        } else if (membership.membershipType === "TENANT") {
          const existingLease = await tx.tenantRecord.findFirst({
            where: { flatId: membership.flatId, residentId: membership.residentId, isCurrent: true },
          });
          if (!existingLease) {
            await tx.tenantRecord.create({
              data: {
                societyId,
                flatId: membership.flatId,
                residentId: membership.residentId,
                leaseStartDate: membership.moveInDate ?? new Date(),
                leaseEndDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
                status: "APPROVED",
                isCurrent: true,
              },
            });
          }
          await tx.flat.update({
            where: { id: membership.flatId },
            data: { occupancyStatus: "TENANT_OCCUPIED" },
          });
        }
      }

      await tx.notification.create({
        data: {
          societyId,
          userId: membership.resident.user.id,
          category: "RESIDENT_APPROVAL",
          title:
            body.decision === "APPROVED"
              ? `Flat ${membership.flat.flatNumber} Approved`
              : `Registration ${body.decision.toLowerCase()}`,
          body:
            body.decision === "APPROVED"
              ? `Welcome! Your ${membership.membershipType.toLowerCase()} access for Flat ${membership.flat.flatNumber} is now active.`
              : `Your request for Flat ${membership.flat.flatNumber} was ${body.decision.toLowerCase()}. ${body.rejectionReason ?? ""}`.trim(),
          linkUrl: "/resident/dashboard",
        },
      });

      return m;
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: `RESIDENT_${body.decision}`,
      entityType: "ResidentFlatMembership",
      entityId: membershipId,
      metadata: {
        flatNumber: membership.flat.flatNumber,
        residentName: membership.resident.user.fullName,
        reason: body.rejectionReason,
      },
    });

    return ok({ membership: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
