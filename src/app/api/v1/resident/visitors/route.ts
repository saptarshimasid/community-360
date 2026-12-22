import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { generateOtp } from "@/lib/auth/crypto";
import { requireAuth, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

async function getResidentFlatIds(userId: string, societyId: string) {
  const res = await prisma.resident.findUnique({
    where: { userId },
    include: { memberships: { where: { societyId, isActive: true }, select: { flatId: true, flat: { select: { flatNumber: true } } } } },
  });
  return res?.memberships ?? [];
}

export async function GET() {
  try {
    const ctx = await requireAuth();
    const societyId = requireSocietyId(ctx);
    const memberships = await getResidentFlatIds(ctx.userId, societyId);
    const flatIds = memberships.map((m) => m.flatId);

    const [invites, logs, deliveries] =
      flatIds.length > 0
        ? await Promise.all([
            prisma.visitorInvite.findMany({
              where: { societyId, flatId: { in: flatIds } },
              orderBy: { createdAt: "desc" },
              take: 30,
              include: { flat: { select: { flatNumber: true } } },
            }),
            prisma.visitorLog.findMany({
              where: { societyId, flatId: { in: flatIds } },
              orderBy: { createdAt: "desc" },
              take: 40,
              include: { flat: { select: { flatNumber: true } } },
            }),
            prisma.deliveryRecord.findMany({
              where: { societyId, flatId: { in: flatIds } },
              orderBy: { receivedAt: "desc" },
              take: 30,
              include: { flat: { select: { flatNumber: true } } },
            }),
          ])
        : [[], [], []];

    return ok({
      flats: memberships.map((m) => ({ id: m.flatId, flatNumber: m.flat.flatNumber })),
      invites: invites.map((i) => ({
        id: i.id,
        visitorName: i.visitorName,
        category: i.category,
        accessCode: i.accessCode,
        flatNumber: i.flat.flatNumber,
        validFrom: i.validFrom.toISOString(),
        validUntil: i.validUntil.toISOString(),
        status: i.status,
      })),
      logs: logs.map((l) => ({
        id: l.id,
        visitorName: l.visitorName,
        category: l.category,
        vehicleNumber: l.vehicleNumber,
        status: l.status,
        flatNumber: l.flat.flatNumber,
        checkedInAt: l.checkedInAt?.toISOString() ?? null,
        checkedOutAt: l.checkedOutAt?.toISOString() ?? null,
      })),
      deliveries: deliveries.map((d) => ({
        id: d.id,
        carrier: d.carrier,
        recipientName: d.recipientName,
        flatNumber: d.flat.flatNumber,
        collectionOtp: d.collectionOtp,
        receivedAt: d.receivedAt.toISOString(),
        collectedAt: d.collectedAt?.toISOString() ?? null,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const societyId = requireSocietyId(ctx);
    const body = z
      .object({
        flatId: z.string().optional(),
        visitorName: z.string().trim().min(2).max(120),
        visitorPhone: z.string().trim().max(20).optional(),
        category: z.enum(["GUEST", "FOOD_DELIVERY", "COURIER", "DRIVER", "CAB", "VENDOR", "TECHNICIAN", "OTHER"]).default("GUEST"),
        validHours: z.coerce.number().int().min(1).max(168).default(24),
        vehicleNo: z.string().trim().max(24).optional(),
      })
      .parse(await request.json());

    const memberships = await getResidentFlatIds(ctx.userId, societyId);
    const targetFlatId = body.flatId || memberships[0]?.flatId;
    if (!targetFlatId || (!ctx.isSuperAdmin && !memberships.some((m) => m.flatId === targetFlatId))) {
      throw new ApiError(403, "Select a flat linked to your account.");
    }

    const validFrom = new Date();
    const validUntil = new Date(validFrom.getTime() + body.validHours * 3_600_000);
    const invite = await prisma.visitorInvite.create({
      data: {
        societyId,
        flatId: targetFlatId,
        invitedById: ctx.userId,
        visitorName: body.visitorName,
        visitorPhone: body.visitorPhone || null,
        category: body.category,
        accessCode: generateOtp(6),
        validFrom,
        validUntil,
        vehicleNo: body.vehicleNo?.toUpperCase() || null,
        status: "EXPECTED",
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "VISITOR_INVITE_CREATED",
      entityType: "VisitorInvite",
      entityId: invite.id,
    });

    return ok({ invite }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const societyId = requireSocietyId(ctx);
    const { id, decision } = z
      .object({ id: z.string().min(1), decision: z.enum(["APPROVED", "REJECTED"]) })
      .parse(await request.json());

    const memberships = await getResidentFlatIds(ctx.userId, societyId);
    const flatIds = memberships.map((m) => m.flatId);

    const log = await prisma.visitorLog.findFirst({
      where: { id, societyId, flatId: { in: flatIds } },
    });
    if (!log) throw new ApiError(404, "Visitor request not found for your flat.");

    const updated = await prisma.visitorLog.update({
      where: { id: log.id },
      data: { status: decision, approvedById: ctx.userId },
    });
    return ok({ visitor: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
