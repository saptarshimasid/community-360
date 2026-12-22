import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";
import type { VisitorCategory, VisitorStatus } from "@prisma/client";

const createVisitorSchema = z.object({
  flatId: z.string().min(1),
  visitorName: z.string().trim().min(2).max(120),
  visitorPhone: z.string().trim().max(20).optional(),
  category: z.enum([
    "GUEST",
    "FOOD_DELIVERY",
    "COURIER",
    "DOMESTIC_HELP",
    "DRIVER",
    "CAB",
    "VENDOR",
    "TECHNICIAN",
    "OTHER",
  ]),
  companyName: z.string().trim().max(80).optional(),
  vehicleNumber: z.string().trim().max(24).optional(),
  purpose: z.string().trim().max(200).optional(),
  checkInNow: z.boolean().default(true),
});

const patchVisitorSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["CHECK_IN", "CHECK_OUT", "APPROVE", "REJECT"]),
});

export async function GET(request: NextRequest) {
  try {
    const ctx = await requirePermission("visitors:read");
    const societyId = requireSocietyId(ctx);
    const statusFilter = request.nextUrl.searchParams.get("status") as VisitorStatus | null;
    const categoryFilter = request.nextUrl.searchParams.get("category") as VisitorCategory | null;
    const search = request.nextUrl.searchParams.get("search")?.trim() ?? "";

    const [visitors, deliveries, invites, flats] = await Promise.all([
      prisma.visitorLog.findMany({
        where: {
          societyId,
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(categoryFilter ? { category: categoryFilter } : {}),
          ...(search
            ? {
                OR: [
                  { visitorName: { contains: search, mode: "insensitive" } },
                  { vehicleNumber: { contains: search, mode: "insensitive" } },
                  { flat: { flatNumber: { contains: search, mode: "insensitive" } } },
                ],
              }
            : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          flat: { select: { flatNumber: true, tower: { select: { name: true } } } },
          gate: { select: { name: true } },
        },
      }),
      prisma.deliveryRecord.findMany({
        where: { societyId },
        orderBy: { receivedAt: "desc" },
        take: 50,
        include: { flat: { select: { flatNumber: true } } },
      }),
      prisma.visitorInvite.findMany({
        where: { societyId },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { flat: { select: { flatNumber: true } } },
      }),
      prisma.flat.findMany({
        where: { societyId, deletedAt: null },
        orderBy: { flatNumber: "asc" },
        select: { id: true, flatNumber: true },
      }),
    ]);

    return ok({
      visitors: visitors.map((v) => ({
        id: v.id,
        visitorName: v.visitorName,
        visitorPhone: v.visitorPhone,
        category: v.category,
        companyName: v.companyName,
        vehicleNumber: v.vehicleNumber,
        purpose: v.purpose,
        status: v.status,
        flatId: v.flatId,
        flatNumber: v.flat.flatNumber,
        towerName: v.flat.tower.name,
        gateName: v.gate?.name ?? "Main Gate",
        checkedInAt: v.checkedInAt?.toISOString() ?? null,
        checkedOutAt: v.checkedOutAt?.toISOString() ?? null,
        createdAt: v.createdAt.toISOString(),
      })),
      deliveries: deliveries.map((d) => ({
        id: d.id,
        carrier: d.carrier,
        recipientName: d.recipientName,
        flatNumber: d.flat.flatNumber,
        leaveAtGate: d.leaveAtGate,
        collectionOtp: d.collectionOtp,
        receivedAt: d.receivedAt.toISOString(),
        collectedAt: d.collectedAt?.toISOString() ?? null,
      })),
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
      flats,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("visitors:write");
    const societyId = requireSocietyId(ctx);
    const body = createVisitorSchema.parse(await request.json());

    const flat = await prisma.flat.findFirst({
      where: { id: body.flatId, societyId, deletedAt: null },
      select: { id: true, flatNumber: true },
    });
    if (!flat) throw new ApiError(404, "Flat not found in active society.", "NOT_FOUND");

    const gate = await prisma.gate.findFirst({
      where: { societyId, isActive: true },
      select: { id: true },
    });

    const visitor = await prisma.visitorLog.create({
      data: {
        societyId,
        flatId: flat.id,
        gateId: gate?.id ?? null,
        visitorName: body.visitorName,
        visitorPhone: body.visitorPhone || null,
        category: body.category,
        companyName: body.companyName || null,
        vehicleNumber: body.vehicleNumber?.toUpperCase() || null,
        purpose: body.purpose || null,
        status: body.checkInNow ? "CHECKED_IN" : "PENDING_APPROVAL",
        checkedInAt: body.checkInNow ? new Date() : null,
        guardUserId: ctx.userId,
        approvedById: body.checkInNow ? ctx.userId : null,
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: body.checkInNow ? "VISITOR_CHECKED_IN" : "VISITOR_LOGGED",
      entityType: "VisitorLog",
      entityId: visitor.id,
      metadata: { visitorName: visitor.visitorName, flatNumber: flat.flatNumber },
    });

    return ok({ visitor }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requirePermission("visitors:write");
    const societyId = requireSocietyId(ctx);
    const body = patchVisitorSchema.parse(await request.json());

    const existing = await prisma.visitorLog.findFirst({
      where: { id: body.id, societyId },
    });
    if (!existing) throw new ApiError(404, "Visitor log not found.", "NOT_FOUND");

    const data =
      body.action === "CHECK_IN"
        ? { status: "CHECKED_IN" as const, checkedInAt: new Date(), approvedById: ctx.userId }
        : body.action === "CHECK_OUT"
          ? { status: "CHECKED_OUT" as const, checkedOutAt: new Date() }
          : body.action === "APPROVE"
            ? { status: "APPROVED" as const, approvedById: ctx.userId }
            : { status: "REJECTED" as const, approvedById: ctx.userId };

    const updated = await prisma.visitorLog.update({
      where: { id: existing.id },
      data,
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: `VISITOR_${body.action}`,
      entityType: "VisitorLog",
      entityId: existing.id,
    });

    return ok({ visitor: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
