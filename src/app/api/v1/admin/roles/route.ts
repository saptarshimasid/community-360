import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { createRoleSchema } from "@/lib/validators/role";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { handleApiError, ok } from "@/server/http";

export async function GET() {
  try {
    const ctx = await requirePermission("roles:read");
    const societyId = requireSocietyId(ctx);

    const [roles, permissions, assignments] = await Promise.all([
      prisma.role.findMany({
        where: { OR: [{ societyId: null }, { societyId }] },
        orderBy: [{ isSystem: "desc" }, { name: "asc" }],
        include: {
          permissions: { include: { permission: true } },
          _count: { select: { userRoles: { where: { societyId } } } },
        },
      }),
      prisma.permission.findMany({
        orderBy: [{ module: "asc" }, { action: "asc" }],
      }),
      prisma.userRole.findMany({
        where: { societyId },
        include: {
          user: { select: { id: true, fullName: true, email: true, isActive: true } },
          role: { select: { id: true, key: true, name: true, isSystem: true } },
        },
        orderBy: { assignedAt: "desc" },
      }),
    ]);

    return ok({
      roles: roles.map((r) => ({
        id: r.id,
        key: r.key,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
        societyId: r.societyId,
        permissionKeys: r.permissions.map((p) => p.permission.key),
        userCount: r._count.userRoles,
      })),
      permissions,
      assignments: assignments.map((a) => ({
        id: a.id,
        user: a.user,
        role: a.role,
        assignedAt: a.assignedAt.toISOString(),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("roles:write");
    const societyId = requireSocietyId(ctx);
    const body = createRoleSchema.parse(await request.json());

    const permRecords = await prisma.permission.findMany({
      where: { key: { in: body.permissionKeys } },
    });

    const role = await prisma.role.create({
      data: {
        societyId,
        key: body.key,
        name: body.name,
        description: body.description || null,
        isSystem: false,
        permissions: {
          create: permRecords.map((p) => ({ permissionId: p.id })),
        },
      },
      include: { permissions: { include: { permission: true } } },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "CUSTOM_ROLE_CREATED",
      entityType: "Role",
      entityId: role.id,
      metadata: { key: role.key, permissions: permRecords.map((p) => p.key) },
    });

    return ok({ role }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
