import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requirePermission("visitors:read");
    const societyId = requireSocietyId(ctx);
    const section = request.nextUrl.searchParams.get("section") ?? "emergency";

    if (section === "helpers") {
      const helpers = await prisma.domesticHelper.findMany({
        where: { societyId, isActive: true },
        orderBy: { fullName: "asc" },
      });
      return ok({ helpers });
    }

    if (section === "vehicles") {
      const vehicles = await prisma.vehicle.findMany({
        where: { societyId },
        include: { flat: { select: { flatNumber: true } }, parkingSlot: { select: { slotCode: true } } },
        orderBy: { regNumber: "asc" },
      });
      return ok({ vehicles });
    }

    const alerts = await prisma.emergencyAlert.findMany({
      where: { societyId },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { user: { select: { fullName: true, phone: true } } },
    });
    return ok({ alerts });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("visitors:write");
    const societyId = requireSocietyId(ctx);
    const body = (await request.json()) as Record<string, unknown>;

    if (body.action === "VERIFY_CODE") {
      const { code } = z.object({ code: z.string().trim().length(6) }).parse(body);
      const invite = await prisma.visitorInvite.findFirst({
        where: { societyId, accessCode: code, validUntil: { gte: new Date() } },
        include: { flat: { select: { flatNumber: true } } },
      });
      if (!invite) throw new ApiError(404, "Invite code not found or expired.");

      const log = await prisma.visitorLog.create({
        data: {
          societyId,
          flatId: invite.flatId,
          inviteId: invite.id,
          visitorName: invite.visitorName,
          visitorPhone: invite.visitorPhone,
          category: invite.category,
          vehicleNumber: invite.vehicleNo,
          status: "CHECKED_IN",
          checkedInAt: new Date(),
          guardUserId: ctx.userId,
        },
      });
      await prisma.visitorInvite.update({ where: { id: invite.id }, data: { status: "CHECKED_IN" } });
      return ok({ visitor: log, flatNumber: invite.flat.flatNumber }, 201);
    }

    if (body.action === "SOS") {
      const data = z.object({
        type: z.enum(["FIRE", "MEDICAL", "SECURITY", "LIFT_TRAP", "OTHER"]),
        message: z.string().trim().max(300).optional(),
      }).parse(body);
      const alert = await prisma.emergencyAlert.create({
        data: {
          societyId,
          triggeredBy: ctx.userId,
          type: data.type,
          message: data.message || `Gate alert raised by ${ctx.fullName}`,
          status: "ACTIVE",
        },
      });
      return ok({ alert }, 201);
    }

    if (body.action === "RESOLVE_SOS") {
      const { id, status } = z.object({ id: z.string().min(1), status: z.enum(["ACKNOWLEDGED", "RESOLVED"]) }).parse(body);
      await prisma.emergencyAlert.updateMany({
        where: { id, societyId },
        data: { status, ...(status === "RESOLVED" ? { resolvedAt: new Date() } : {}) },
      });
      return ok({ updated: true });
    }

    throw new ApiError(400, "Unsupported guard action.");
  } catch (err) {
    return handleApiError(err);
  }
}
