import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAuth, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const societyId = requireSocietyId(ctx);
    const section = request.nextUrl.searchParams.get("section") ?? "overview";

    const resident = await prisma.resident.findUnique({
      where: { userId: ctx.userId },
      include: { memberships: { where: { societyId, isActive: true }, select: { flatId: true, flat: { select: { flatNumber: true } } } } },
    });
    const flatIds = resident?.memberships.map((m) => m.flatId) ?? [];

    if (section === "complaints") {
      const complaints = await prisma.complaint.findMany({
        where: { societyId, reporterId: ctx.userId },
        orderBy: { createdAt: "desc" },
      });
      return ok({ complaints, flats: resident?.memberships.map((m) => ({ id: m.flatId, flatNumber: m.flat.flatNumber })) ?? [] });
    }

    if (section === "amenities") {
      const [amenities, bookings] = await Promise.all([
        prisma.amenity.findMany({ where: { societyId, isActive: true }, orderBy: { name: "asc" } }),
        flatIds.length > 0
          ? prisma.amenityBooking.findMany({
              where: { societyId, flatId: { in: flatIds } },
              include: { amenity: { select: { name: true } } },
              orderBy: { startDateTime: "desc" },
            })
          : Promise.resolve([]),
      ]);
      return ok({
        amenities: amenities.map((a) => ({
          id: a.id,
          name: a.name,
          capacity: a.capacity,
          hourlyRate: Number(a.hourlyRate),
          depositAmount: Number(a.depositAmount),
          requiresApproval: a.requiresApproval,
        })),
        bookings: bookings.map((b) => ({
          id: b.id,
          amenityName: b.amenity.name,
          bookingDate: b.bookingDate.toISOString(),
          startDateTime: b.startDateTime.toISOString(),
          endDateTime: b.endDateTime.toISOString(),
          amount: Number(b.amount),
          status: b.status,
        })),
      });
    }

    if (section === "polls") {
      const polls = await prisma.poll.findMany({
        where: { societyId },
        orderBy: { createdAt: "desc" },
        include: {
          options: { include: { _count: { select: { votes: true } } } },
          votes: flatIds.length > 0 ? { where: { flatId: { in: flatIds } } } : false,
          _count: { select: { votes: true } },
        },
      });
      return ok({
        polls: polls.map((p) => ({
          id: p.id,
          title: p.title,
          description: p.description,
          closesAt: p.closesAt.toISOString(),
          isAnonymous: p.isAnonymous,
          totalVotes: p._count.votes,
          hasVoted: Array.isArray(p.votes) && p.votes.length > 0,
          options: p.options.map((o) => ({ id: o.id, label: o.label, votes: o._count.votes })),
        })),
      });
    }

    if (section === "community") {
      const [announcements, groups] = await Promise.all([
        prisma.announcement.findMany({
          where: { societyId },
          orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
          take: 20,
        }),
        prisma.communityGroup.findMany({
          where: { societyId },
          include: {
            messages: {
              where: { isDeleted: false },
              orderBy: { createdAt: "desc" },
              take: 20,
              include: { author: { select: { fullName: true } } },
            },
          },
        }),
      ]);
      return ok({ announcements, groups });
    }

    if (section === "helpers") {
      const helpers = await prisma.domesticHelper.findMany({
        where: { societyId, isActive: true },
        orderBy: { fullName: "asc" },
        select: { id: true, fullName: true, category: true, passCode: true, isVerified: true },
      });
      return ok({ helpers });
    }

    if (section === "vehicles") {
      const vehicles =
        flatIds.length > 0
          ? await prisma.vehicle.findMany({
              where: { societyId, flatId: { in: flatIds } },
              include: { flat: { select: { flatNumber: true } }, parkingSlot: { select: { slotCode: true } } },
            })
          : [];
      return ok({ vehicles, flats: resident?.memberships.map((m) => ({ id: m.flatId, flatNumber: m.flat.flatNumber })) ?? [] });
    }

    if (section === "documents") {
      const docs = await prisma.document.findMany({
        where: { societyId, visibility: { in: ["RESIDENTS", "PUBLIC"] } },
        orderBy: { createdAt: "desc" },
      });
      return ok({ documents: docs });
    }

    if (section === "emergency") {
      const [society, alerts] = await Promise.all([
        prisma.society.findUnique({ where: { id: societyId }, select: { name: true, phone: true, email: true } }),
        prisma.emergencyAlert.findMany({
          where: { societyId, triggeredBy: ctx.userId },
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
      ]);
      return ok({ society, alerts });
    }

    return ok({});
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const societyId = requireSocietyId(ctx);
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action ?? "");

    const resident = await prisma.resident.findUnique({
      where: { userId: ctx.userId },
      include: { memberships: { where: { societyId, isActive: true }, select: { flatId: true, flat: { select: { flatNumber: true } } } } },
    });
    const primaryFlat = resident?.memberships[0];

    if (action === "COMPLAINT") {
      const data = z.object({
        category: z.enum(["LIFT", "ELECTRICITY", "WATER_SUPPLY", "PLUMBING", "SECURITY", "HOUSEKEEPING", "GARBAGE", "PARKING", "COMMON_AREA", "NOISE", "OTHER"]),
        priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
        title: z.string().trim().min(3).max(160),
        description: z.string().trim().min(5).max(2000),
      }).parse(body);

      const complaint = await prisma.complaint.create({
        data: {
          societyId,
          flatId: primaryFlat?.flatId ?? null,
          reporterId: ctx.userId,
          ticketNumber: `CMP-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`,
          ...data,
          status: "SUBMITTED",
        },
      });
      return ok({ complaint }, 201);
    }

    if (action === "BOOK_AMENITY") {
      if (!primaryFlat) throw new ApiError(400, "No active flat linked to your account.");
      const data = z.object({
        amenityId: z.string().min(1),
        bookingDate: z.string().min(1),
        startHour: z.string().regex(/^\d{2}:\d{2}$/),
        endHour: z.string().regex(/^\d{2}:\d{2}$/),
      }).parse(body);

      const amenity = await prisma.amenity.findFirst({ where: { id: data.amenityId, societyId, isActive: true } });
      if (!amenity) throw new ApiError(404, "Amenity not found.");
      const startDateTime = new Date(`${data.bookingDate}T${data.startHour}:00`);
      const endDateTime = new Date(`${data.bookingDate}T${data.endHour}:00`);
      if (endDateTime <= startDateTime) throw new ApiError(400, "End time must be after start time.");

      const conflict = await prisma.amenityBooking.findFirst({
        where: {
          societyId,
          amenityId: amenity.id,
          status: { in: ["PENDING", "CONFIRMED"] },
          startDateTime: { lt: endDateTime },
          endDateTime: { gt: startDateTime },
        },
      });
      if (conflict) throw new ApiError(409, "That time slot is already booked.", "SLOT_CONFLICT");

      const hours = Math.max((endDateTime.getTime() - startDateTime.getTime()) / 3_600_000, 1);
      const booking = await prisma.amenityBooking.create({
        data: {
          societyId,
          amenityId: amenity.id,
          flatId: primaryFlat.flatId,
          bookedById: ctx.userId,
          bookingDate: new Date(data.bookingDate),
          startDateTime,
          endDateTime,
          amount: Math.round(hours * Number(amenity.hourlyRate)),
          status: amenity.requiresApproval ? "PENDING" : "CONFIRMED",
        },
      });
      return ok({ booking }, 201);
    }

    if (action === "VOTE") {
      if (!primaryFlat) throw new ApiError(400, "Only flat members can vote.");
      const data = z.object({ pollId: z.string().min(1), optionId: z.string().min(1) }).parse(body);
      await prisma.pollVote.create({
        data: { pollId: data.pollId, optionId: data.optionId, flatId: primaryFlat.flatId },
      });
      return ok({ voted: true }, 201);
    }

    if (action === "ADD_VEHICLE") {
      if (!primaryFlat) throw new ApiError(400, "No active flat linked.");
      const data = z.object({
        regNumber: z.string().trim().min(4).max(20).transform((v) => v.toUpperCase()),
        vehicleType: z.enum(["CAR", "TWO_WHEELER", "BICYCLE", "EV_CAR", "EV_TWO_WHEELER", "COMMERCIAL"]),
        makeModel: z.string().trim().max(80).optional(),
        color: z.string().trim().max(30).optional(),
      }).parse(body);

      const vehicle = await prisma.vehicle.create({
        data: { societyId, flatId: primaryFlat.flatId, ...data, stickerCode: `STK-${Date.now().toString().slice(-6)}` },
      });
      return ok({ vehicle }, 201);
    }

    if (action === "SOS") {
      const data = z.object({
        type: z.enum(["FIRE", "MEDICAL", "SECURITY", "LIFT_TRAP", "OTHER"]),
        message: z.string().trim().max(300).optional(),
      }).parse(body);

      const alert = await prisma.emergencyAlert.create({
        data: {
          societyId,
          triggeredBy: ctx.userId,
          type: data.type,
          flatNumber: primaryFlat?.flat.flatNumber ?? null,
          message: data.message || `SOS triggered by ${ctx.fullName}`,
          status: "ACTIVE",
        },
      });

      const responders = await prisma.userRole.findMany({
        where: { societyId, role: { key: { in: ["SOCIETY_ADMIN", "SECURITY_GUARD", "FACILITY_MANAGER"] } } },
        select: { userId: true },
      });
      if (responders.length > 0) {
        await prisma.notification.createMany({
          data: responders.map((r) => ({
            societyId,
            userId: r.userId,
            category: "EMERGENCY",
            title: `🚨 ${data.type} Alert${primaryFlat ? ` — Flat ${primaryFlat.flat.flatNumber}` : ""}`,
            body: alert.message ?? "Immediate attention requested.",
            linkUrl: "/guard/emergency",
          })),
        });
      }

      await writeAuditLog({
        societyId,
        actorId: ctx.userId,
        action: "EMERGENCY_SOS_TRIGGERED",
        entityType: "EmergencyAlert",
        entityId: alert.id,
        metadata: { type: data.type },
      });
      return ok({ alert }, 201);
    }

    throw new ApiError(400, "Unsupported action.");
  } catch (err) {
    return handleApiError(err);
  }
}
