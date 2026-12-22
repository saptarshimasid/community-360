import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { slugify } from "@/lib/utils";
import { createSocietySchema } from "@/lib/validators/society";
import { requirePermission } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function GET() {
  try {
    const ctx = await requirePermission("societies:read");
    const where = ctx.isSuperAdmin
      ? { deletedAt: null }
      : { id: { in: ctx.accessibleSocieties.map((s) => s.id) }, deletedAt: null };

    const societies = await prisma.society.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: {
            towers: true,
            flats: true,
            residents: true,
            gates: true,
          },
        },
        settings: true,
      },
    });
    return ok({ societies });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("societies:manage");
    const body = createSocietySchema.parse(await request.json());

    const baseSlug = slugify(body.name);
    const existingSlug = await prisma.society.findUnique({ where: { slug: baseSlug } });
    const slug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const society = await prisma.society.create({
      data: {
        name: body.name,
        code: body.code,
        slug,
        registrationNumber: body.registrationNumber || null,
        addressLine1: body.addressLine1,
        addressLine2: body.addressLine2 || null,
        city: body.city,
        state: body.state,
        pincode: body.pincode,
        phone: body.phone || null,
        email: body.email || null,
        settings: { create: {} },
        gates: {
          create: {
            name: "Main Gate",
            code: "MAIN",
            gateType: "MAIN",
          },
        },
      },
      include: {
        _count: { select: { towers: true, flats: true, residents: true, gates: true } },
      },
    });

    await writeAuditLog({
      societyId: society.id,
      actorId: ctx.userId,
      action: "SOCIETY_CREATED",
      entityType: "Society",
      entityId: society.id,
      metadata: { name: society.name, code: society.code },
    });

    return ok({ society }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requirePermission("societies:manage");
    const body = (await request.json()) as { id?: string; isActive?: boolean };
    if (!body.id || typeof body.isActive !== "boolean") {
      throw new ApiError(400, "Provide society id and isActive boolean.");
    }

    const society = await prisma.society.update({
      where: { id: body.id },
      data: { isActive: body.isActive },
    });

    await writeAuditLog({
      societyId: society.id,
      actorId: ctx.userId,
      action: body.isActive ? "SOCIETY_ACTIVATED" : "SOCIETY_DEACTIVATED",
      entityType: "Society",
      entityId: society.id,
    });

    return ok({ society });
  } catch (err) {
    return handleApiError(err);
  }
}
