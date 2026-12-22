import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { createTowerSchema } from "@/lib/validators/society";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { handleApiError, ok } from "@/server/http";

export async function GET() {
  try {
    const ctx = await requirePermission("flats:read");
    const societyId = requireSocietyId(ctx);

    const towers = await prisma.tower.findMany({
      where: { societyId, deletedAt: null },
      orderBy: { code: "asc" },
      include: {
        floors: { orderBy: { floorNumber: "asc" } },
        _count: { select: { flats: { where: { deletedAt: null } } } },
      },
    });
    return ok({ towers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("flats:write");
    const societyId = requireSocietyId(ctx);
    const body = createTowerSchema.parse(await request.json());

    const tower = await prisma.$transaction(async (tx) => {
      const created = await tx.tower.create({
        data: {
          societyId,
          name: body.name,
          code: body.code,
          totalFloors: body.totalFloors,
          description: body.description || null,
        },
      });
      await tx.floor.createMany({
        data: Array.from({ length: body.totalFloors }, (_, i) => ({
          societyId,
          towerId: created.id,
          floorNumber: i + 1,
          label: `Floor ${i + 1}`,
        })),
      });
      return created;
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "TOWER_CREATED",
      entityType: "Tower",
      entityId: tower.id,
      metadata: { name: tower.name, code: tower.code, totalFloors: tower.totalFloors },
    });

    return ok({ tower }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
