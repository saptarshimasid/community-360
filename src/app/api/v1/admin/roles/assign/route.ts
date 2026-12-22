import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assignUserRoleSchema } from "@/lib/validators/role";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("roles:write");
    const societyId = requireSocietyId(ctx);
    const body = assignUserRoleSchema.parse(await request.json());

    const role = await prisma.role.findFirst({
      where: { id: body.roleId, OR: [{ societyId: null }, { societyId }] },
    });
    if (!role) throw new ApiError(404, "Role not found.", "NOT_FOUND");
    if (role.key === "SUPER_ADMIN" && !ctx.isSuperAdmin) {
      throw new ApiError(403, "Only a Super Admin can assign Super Admin role.", "FORBIDDEN");
    }

    const user = await prisma.user.findUnique({ where: { id: body.userId } });
    if (!user) throw new ApiError(404, "User not found.", "NOT_FOUND");

    await prisma.userRole.upsert({
      where: {
        userId_roleId_societyId: {
          userId: user.id,
          roleId: role.id,
          societyId,
        },
      },
      update: {},
      create: {
        userId: user.id,
        roleId: role.id,
        societyId,
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "USER_ROLE_ASSIGNED",
      entityType: "UserRole",
      entityId: user.id,
      metadata: { roleKey: role.key, userEmail: user.email },
    });

    return ok({ assigned: true });
  } catch (err) {
    return handleApiError(err);
  }
}
