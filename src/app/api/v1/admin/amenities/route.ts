import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

const amenitySchema = z.object({
  kind: z.literal("AMENITY"),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(300).optional(),
  capacity: z.coerce.number().int().positive().optional(),
  hourlyRate: z.coerce.number().nonnegative().default(0),
  depositAmount: z.coerce.number().nonnegative().default(0),
  requiresApproval: z.boolean().default(false),
});

const bookingSchema = z.object({
  kind: z.literal("BOOKING"),
  amenityId: z.string().min(1),
  flatId: z.string().min(1),
  bookingDate: z.string().min(1),
  startHour: z.string().regex(/^\d{2}:\d{2}$/),
  endHour: z.string().regex(/^\d{2}:\d{2}$/),
  notes: z.string().trim().max(240).optional(),
});

export async function GET() {
  try {
    const ctx = await requirePermission("amenities:read");
    const societyId = requireSocietyId(ctx);

    const [amenities, bookings, flats] = await Promise.all([
      prisma.amenity.findMany({
        where: { societyId },
        orderBy: { name: "asc" },
        include: { _count: { select: { bookings: true } } },
      }),
      prisma.amenityBooking.findMany({
        where: { societyId },
        orderBy: { startDateTime: "desc" },
        take: 60,
        include: {
          amenity: { select: { name: true } },
          flat: { select: { flatNumber: true } },
        },
      }),
      prisma.flat.findMany({
        where: { societyId, deletedAt: null },
        orderBy: { flatNumber: "asc" },
        select: { id: true, flatNumber: true },
      }),
    ]);

    return ok({
      amenities: amenities.map((a) => ({
        id: a.id,
        name: a.name,
        description: a.description,
        capacity: a.capacity,
        hourlyRate: Number(a.hourlyRate),
        depositAmount: Number(a.depositAmount),
        requiresApproval: a.requiresApproval,
        isActive: a.isActive,
        bookingCount: a._count.bookings,
      })),
      bookings: bookings.map((b) => ({
        id: b.id,
        amenityName: b.amenity.name,
        flatNumber: b.flat.flatNumber,
        bookingDate: b.bookingDate.toISOString(),
        startDateTime: b.startDateTime.toISOString(),
        endDateTime: b.endDateTime.toISOString(),
        amount: Number(b.amount),
        status: b.status,
      })),
      flats,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("amenities:manage");
    const societyId = requireSocietyId(ctx);
    const raw = await request.json();

    if (raw?.kind === "AMENITY") {
      const body = amenitySchema.parse(raw);
      const amenity = await prisma.amenity.create({
        data: {
          societyId,
          name: body.name,
          description: body.description || null,
          capacity: body.capacity ?? null,
          hourlyRate: body.hourlyRate,
          depositAmount: body.depositAmount,
          requiresApproval: body.requiresApproval,
        },
      });
      await writeAuditLog({
        societyId,
        actorId: ctx.userId,
        action: "AMENITY_CREATED",
        entityType: "Amenity",
        entityId: amenity.id,
      });
      return ok({ amenity }, 201);
    }

    const body = bookingSchema.parse(raw);
    const amenity = await prisma.amenity.findFirst({
      where: { id: body.amenityId, societyId, isActive: true },
    });
    if (!amenity) throw new ApiError(404, "Amenity not found.");

    const startDateTime = new Date(`${body.bookingDate}T${body.startHour}:00`);
    const endDateTime = new Date(`${body.bookingDate}T${body.endHour}:00`);
    if (endDateTime <= startDateTime) {
      throw new ApiError(400, "End time must be after start time.");
    }

    // Overlap check
    const conflict = await prisma.amenityBooking.findFirst({
      where: {
        societyId,
        amenityId: amenity.id,
        status: { in: ["PENDING", "CONFIRMED"] },
        startDateTime: { lt: endDateTime },
        endDateTime: { gt: startDateTime },
      },
    });
    if (conflict) {
      throw new ApiError(409, "This time slot overlaps an existing booking.", "SLOT_CONFLICT");
    }

    const hours = Math.max((endDateTime.getTime() - startDateTime.getTime()) / 3_600_000, 1);
    const amount = Math.round(hours * Number(amenity.hourlyRate));

    const booking = await prisma.amenityBooking.create({
      data: {
        societyId,
        amenityId: amenity.id,
        flatId: body.flatId,
        bookedById: ctx.userId,
        bookingDate: new Date(body.bookingDate),
        startDateTime,
        endDateTime,
        amount,
        status: amenity.requiresApproval ? "PENDING" : "CONFIRMED",
        notes: body.notes || null,
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "AMENITY_BOOKED",
      entityType: "AmenityBooking",
      entityId: booking.id,
    });

    return ok({ booking }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requirePermission("amenities:manage");
    const societyId = requireSocietyId(ctx);
    const { id, status } = z
      .object({
        id: z.string().min(1),
        status: z.enum(["CONFIRMED", "CANCELLED", "REJECTED", "COMPLETED"]),
      })
      .parse(await request.json());

    const updated = await prisma.amenityBooking.updateMany({
      where: { id, societyId },
      data: { status },
    });
    if (updated.count === 0) throw new ApiError(404, "Booking not found.");
    return ok({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
