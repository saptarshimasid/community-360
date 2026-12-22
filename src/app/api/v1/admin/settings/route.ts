import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { updateSocietySettingsSchema } from "@/lib/validators/society";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { handleApiError, ok } from "@/server/http";

export async function GET() {
  try {
    const ctx = await requirePermission("societies:read");
    const societyId = requireSocietyId(ctx);
    const society = await prisma.society.findUnique({
      where: { id: societyId },
      include: { settings: true },
    });
    return ok({ society });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requirePermission("settings:write");
    const societyId = requireSocietyId(ctx);
    const data = updateSocietySettingsSchema.parse(await request.json());

    const society = await prisma.$transaction(async (tx) => {
      await tx.society.update({
        where: { id: societyId },
        data: {
          ...(data.name ? { name: data.name } : {}),
          ...(data.addressLine1 ? { addressLine1: data.addressLine1 } : {}),
          ...(data.city ? { city: data.city } : {}),
          ...(data.state ? { state: data.state } : {}),
          ...(data.pincode ? { pincode: data.pincode } : {}),
          ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
          ...(data.email !== undefined ? { email: data.email || null } : {}),
        },
      });

      await tx.societySetting.upsert({
        where: { societyId },
        create: {
          societyId,
          defaultLanguage: data.defaultLanguage ?? "en",
          maintenanceDueDay: data.maintenanceDueDay ?? 10,
          gracePeriodDays: data.gracePeriodDays ?? 5,
          lateFeePercent: data.lateFeePercent ?? 1.5,
          gstRegistered: data.gstRegistered ?? false,
          gstNumber: data.gstNumber || null,
          requireVisitorPhoto: data.requireVisitorPhoto ?? false,
          allowResidentDirectory: data.allowResidentDirectory ?? true,
          requireTenantApproval: data.requireTenantApproval ?? true,
          bankAccountName: data.bankAccountName || null,
          bankName: data.bankName || null,
          bankAccountMasked: data.bankAccountMasked || null,
          bankIfsc: data.bankIfsc || null,
          upiId: data.upiId || null,
        },
        update: {
          ...(data.defaultLanguage ? { defaultLanguage: data.defaultLanguage } : {}),
          ...(data.maintenanceDueDay !== undefined ? { maintenanceDueDay: data.maintenanceDueDay } : {}),
          ...(data.gracePeriodDays !== undefined ? { gracePeriodDays: data.gracePeriodDays } : {}),
          ...(data.lateFeePercent !== undefined ? { lateFeePercent: data.lateFeePercent } : {}),
          ...(data.gstRegistered !== undefined ? { gstRegistered: data.gstRegistered } : {}),
          ...(data.gstNumber !== undefined ? { gstNumber: data.gstNumber || null } : {}),
          ...(data.requireVisitorPhoto !== undefined ? { requireVisitorPhoto: data.requireVisitorPhoto } : {}),
          ...(data.allowResidentDirectory !== undefined ? { allowResidentDirectory: data.allowResidentDirectory } : {}),
          ...(data.requireTenantApproval !== undefined ? { requireTenantApproval: data.requireTenantApproval } : {}),
          ...(data.bankAccountName !== undefined ? { bankAccountName: data.bankAccountName || null } : {}),
          ...(data.bankName !== undefined ? { bankName: data.bankName || null } : {}),
          ...(data.bankAccountMasked !== undefined ? { bankAccountMasked: data.bankAccountMasked || null } : {}),
          ...(data.bankIfsc !== undefined ? { bankIfsc: data.bankIfsc || null } : {}),
          ...(data.upiId !== undefined ? { upiId: data.upiId || null } : {}),
        },
      });

      return tx.society.findUnique({ where: { id: societyId }, include: { settings: true } });
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "SOCIETY_SETTINGS_UPDATED",
      entityType: "SocietySetting",
      entityId: societyId,
    });

    return ok({ society });
  } catch (err) {
    return handleApiError(err);
  }
}
