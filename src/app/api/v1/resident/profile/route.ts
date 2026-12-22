import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { updateProfileSchema } from "@/lib/validators/resident";
import { requireAuth } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { handleApiError, ok } from "@/server/http";

export async function GET() {
  try {
    const ctx = await requireAuth();
    const user = await prisma.user.findUnique({
      where: { id: ctx.userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        preferredLang: true,
        dpdpConsentAt: true,
        resident: {
          include: {
            memberships: {
              include: { flat: { include: { tower: true } } },
              orderBy: { createdAt: "desc" },
            },
            familyMembers: { orderBy: { createdAt: "desc" } },
            documents: { orderBy: { uploadedAt: "desc" } },
          },
        },
      },
    });
    return ok({ profile: user });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const body = updateProfileSchema.parse(await request.json());

    await prisma.$transaction(async (tx) => {
      if (body.fullName || body.preferredLang) {
        await tx.user.update({
          where: { id: ctx.userId },
          data: {
            ...(body.fullName ? { fullName: body.fullName } : {}),
            ...(body.preferredLang ? { preferredLang: body.preferredLang } : {}),
          },
        });
      }

      const resident = await tx.resident.findUnique({
        where: { userId: ctx.userId },
        select: { id: true },
      });
      if (resident) {
        await tx.resident.update({
          where: { id: resident.id },
          data: {
            ...(body.alternatePhone !== undefined ? { alternatePhone: body.alternatePhone || null } : {}),
            ...(body.emergencyContact !== undefined ? { emergencyContact: body.emergencyContact || null } : {}),
            ...(body.emergencyPhone !== undefined ? { emergencyPhone: body.emergencyPhone || null } : {}),
            ...(body.bloodGroup !== undefined ? { bloodGroup: body.bloodGroup || null } : {}),
            ...(body.profession !== undefined ? { profession: body.profession || null } : {}),
            ...(typeof body.hidePhoneFromDir === "boolean" ? { hidePhoneFromDir: body.hidePhoneFromDir } : {}),
            ...(typeof body.hideEmailFromDir === "boolean" ? { hideEmailFromDir: body.hideEmailFromDir } : {}),
          },
        });
      }
    });

    await writeAuditLog({
      societyId: ctx.activeSocietyId,
      actorId: ctx.userId,
      action: "PROFILE_UPDATED",
      entityType: "User",
      entityId: ctx.userId,
    });

    return ok({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
