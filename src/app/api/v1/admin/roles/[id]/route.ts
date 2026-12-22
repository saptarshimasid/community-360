import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { updateRolePermissionsSchema } from "@/lib/validators/role";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requirePermission("roles:write");
    const societyId = requireSocietyId(ctx);
    const { id } = await context.params;
    const body = updateRolePermissionsSchema.parse(await request.json());

    const role = await prisma.role.findFirst({
      where: { id, societyId, isSystem: false },
    });
    if (!role) {
      throw new ApiError(404, "Custom role not found (system roles cannot be edited).", "NOT_FOUND");
    }

    const perms = await prisma.permission.findMany({
      where: { key: { in: body.permissionKeys } },
    });

    await prisma.$transaction([
      prisma.role.update({
        where: { id },
        data: {
          ...(body.name ? { name: body.name } : {}),
          ...(body.description !== undefined ? { description: body.description || null } : {}),
        },
      }),
      prisma.rolePermission.deleteMany({ where: { roleId: id } }),
      prisma.rolePermission.createMany({
        data: perms.map((p) => ({ roleId: id, permissionId: p.id })),
      }),
    ]);

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "CUSTOM_ROLE_UPDATED",
      entityType: "Role",
      entityId: id,
      metadata: { permissionCount: perms.length },
    });

    return ok({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
