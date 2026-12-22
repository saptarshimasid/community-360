import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { createFlatSchema } from "@/lib/validators/society";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";
import type { OccupancyStatus, Prisma } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requirePermission("flats:read");
    const societyId = requireSocietyId(ctx);

    const sp = request.nextUrl.searchParams;
    const search = sp.get("search")?.trim() ?? "";
    const towerId = sp.get("towerId")?.trim() ?? "";
    const status = sp.get("status")?.trim() as OccupancyStatus | "";
    const page = Math.max(Number(sp.get("page") ?? 1), 1);
    const pageSize = Math.min(Math.max(Number(sp.get("pageSize") ?? 25), 5), 100);

    const where: Prisma.FlatWhereInput = {
      societyId,
      deletedAt: null,
      ...(towerId ? { towerId } : {}),
      ...(status ? { occupancyStatus: status } : {}),
      ...(search
        ? {
            OR: [
              { flatNumber: { contains: search, mode: "insensitive" } },
              {
                memberships: {
                  some: {
                    isActive: true,
                    resident: {
                      user: { fullName: { contains: search, mode: "insensitive" } },
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [total, flats] = await Promise.all([
      prisma.flat.count({ where }),
      prisma.flat.findMany({
        where,
        orderBy: [{ tower: { code: "asc" } }, { floor: { floorNumber: "asc" } }, { flatNumber: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          tower: { select: { id: true, name: true, code: true } },
          floor: { select: { floorNumber: true, label: true } },
          memberships: {
            where: { isActive: true, approvalStatus: "APPROVED" },
            include: {
              resident: {
                include: { user: { select: { fullName: true } } },
              },
            },
          },
          _count: { select: { vehicles: true, familyMembers: true } },
        },
      }),
    ]);

    return ok({
      flats: flats.map((f) => ({
        id: f.id,
        flatNumber: f.flatNumber,
        flatType: f.flatType,
        areaSqFt: Number(f.areaSqFt),
        occupancyStatus: f.occupancyStatus,
        intercomExt: f.intercomExt,
        electricityMeter: f.electricityMeter,
        waterMeter: f.waterMeter,
        tower: f.tower,
        floor: f.floor,
        activeResidents: f.memberships.map((m) => ({
          id: m.residentId,
          fullName: m.resident.user.fullName,
          membershipType: m.membershipType,
        })),
        vehicleCount: f._count.vehicles,
        familyCount: f._count.familyMembers,
      })),
      pagination: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("flats:write");
    const societyId = requireSocietyId(ctx);
    const body = createFlatSchema.parse(await request.json());

    const tower = await prisma.tower.findFirst({
      where: { id: body.towerId, societyId, deletedAt: null },
    });
    if (!tower) {
      throw new ApiError(404, "Tower not found in the active society.", "NOT_FOUND");
    }

    const floor = await prisma.floor.upsert({
      where: {
        towerId_floorNumber: { towerId: tower.id, floorNumber: body.floorNumber },
      },
      update: {},
      create: {
        societyId,
        towerId: tower.id,
        floorNumber: body.floorNumber,
        label: body.floorNumber === 0 ? "Ground Floor" : `Floor ${body.floorNumber}`,
      },
    });

    const flat = await prisma.flat.create({
      data: {
        societyId,
        towerId: tower.id,
        floorId: floor.id,
        flatNumber: body.flatNumber,
        flatType: body.flatType,
        areaSqFt: body.areaSqFt,
        occupancyStatus: body.occupancyStatus,
        intercomExt: body.intercomExt || null,
        electricityMeter: body.electricityMeter || null,
        waterMeter: body.waterMeter || null,
      },
      include: {
        tower: { select: { id: true, name: true, code: true } },
        floor: { select: { floorNumber: true, label: true } },
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "FLAT_CREATED",
      entityType: "Flat",
      entityId: flat.id,
      metadata: { flatNumber: flat.flatNumber, tower: tower.code },
    });

    return ok({ flat }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
