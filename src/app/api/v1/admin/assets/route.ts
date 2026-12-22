import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

const assetSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60),
  serialNumber: z.string().trim().max(60).optional(),
  location: z.string().trim().max(120).optional(),
  purchaseDate: z.string().optional(),
  purchasePrice: z.coerce.number().nonnegative().optional(),
  warrantyEndDate: z.string().optional(),
  amcEndDate: z.string().optional(),
  status: z.enum(["OPERATIONAL", "MAINTENANCE", "OUT_OF_SERVICE", "RETIRED"]).default("OPERATIONAL"),
});

export async function GET() {
  try {
    const ctx = await requirePermission("staff:read");
    const societyId = requireSocietyId(ctx);
    const assets = await prisma.asset.findMany({
      where: { societyId },
      orderBy: { createdAt: "desc" },
    });
    return ok({
      assets: assets.map((a) => ({
        id: a.id,
        name: a.name,
        category: a.category,
        serialNumber: a.serialNumber,
        location: a.location,
        purchasePrice: a.purchasePrice ? Number(a.purchasePrice) : null,
        warrantyEndDate: a.warrantyEndDate?.toISOString() ?? null,
        amcEndDate: a.amcEndDate?.toISOString() ?? null,
        status: a.status,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("staff:write");
    const societyId = requireSocietyId(ctx);
    const body = assetSchema.parse(await request.json());

    const asset = await prisma.asset.create({
      data: {
        societyId,
        name: body.name,
        category: body.category,
        serialNumber: body.serialNumber || null,
        location: body.location || null,
        purchaseDate: body.purchaseDate ? new Date(body.purchaseDate) : null,
        purchasePrice: body.purchasePrice ?? null,
        warrantyEndDate: body.warrantyEndDate ? new Date(body.warrantyEndDate) : null,
        amcEndDate: body.amcEndDate ? new Date(body.amcEndDate) : null,
        status: body.status,
      },
    });
    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "ASSET_REGISTERED",
      entityType: "Asset",
      entityId: asset.id,
      metadata: { name: asset.name, category: asset.category },
    });
    return ok({ asset }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requirePermission("staff:write");
    const societyId = requireSocietyId(ctx);
    const { id, status } = z
      .object({
        id: z.string().min(1),
        status: z.enum(["OPERATIONAL", "MAINTENANCE", "OUT_OF_SERVICE", "RETIRED"]),
      })
      .parse(await request.json());

    const updated = await prisma.asset.updateMany({
      where: { id, societyId },
      data: { status },
    });
    if (updated.count === 0) throw new ApiError(404, "Asset not found.");
    return ok({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
