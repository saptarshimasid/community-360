import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

const vendorSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60),
  contactPerson: z.string().trim().max(100).optional(),
  phone: z.string().trim().min(10).max(20),
  email: z.string().trim().email().optional().or(z.literal("")),
  gstNumber: z.string().trim().max(20).optional(),
  contractEnd: z.string().optional(),
  rating: z.coerce.number().min(1).max(5).optional(),
});

export async function GET() {
  try {
    const ctx = await requirePermission("staff:read");
    const societyId = requireSocietyId(ctx);
    const vendors = await prisma.vendor.findMany({
      where: { societyId },
      orderBy: { name: "asc" },
      include: { _count: { select: { expenses: true } } },
    });
    return ok({
      vendors: vendors.map((v) => ({
        id: v.id,
        name: v.name,
        category: v.category,
        contactPerson: v.contactPerson,
        phone: v.phone,
        email: v.email,
        gstNumber: v.gstNumber,
        contractEnd: v.contractEnd?.toISOString() ?? null,
        rating: v.rating ? Number(v.rating) : null,
        isActive: v.isActive,
        expenseCount: v._count.expenses,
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
    const body = vendorSchema.parse(await request.json());

    const vendor = await prisma.vendor.create({
      data: {
        societyId,
        name: body.name,
        category: body.category,
        contactPerson: body.contactPerson || null,
        phone: body.phone,
        email: body.email || null,
        gstNumber: body.gstNumber?.toUpperCase() || null,
        contractEnd: body.contractEnd ? new Date(body.contractEnd) : null,
        rating: body.rating ?? null,
      },
    });
    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "VENDOR_ADDED",
      entityType: "Vendor",
      entityId: vendor.id,
      metadata: { name: vendor.name, category: vendor.category },
    });
    return ok({ vendor }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requirePermission("staff:write");
    const societyId = requireSocietyId(ctx);
    const { id, isActive } = z
      .object({ id: z.string().min(1), isActive: z.boolean() })
      .parse(await request.json());

    const updated = await prisma.vendor.updateMany({
      where: { id, societyId },
      data: { isActive },
    });
    if (updated.count === 0) throw new ApiError(404, "Vendor not found.");
    return ok({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
