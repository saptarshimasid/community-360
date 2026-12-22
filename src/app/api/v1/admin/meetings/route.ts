import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

const createMeetingSchema = z.object({
  title: z.string().trim().min(3).max(160),
  agenda: z.string().trim().max(1500).optional(),
  location: z.string().trim().max(160).optional(),
  scheduledAt: z.string().min(1),
});

const addMinuteSchema = z.object({
  meetingId: z.string().min(1),
  summary: z.string().trim().min(5).max(3000),
  attendees: z.coerce.number().int().nonnegative().optional(),
});

export async function GET() {
  try {
    const ctx = await requirePermission("polls:read");
    const societyId = requireSocietyId(ctx);

    const meetings = await prisma.meeting.findMany({
      where: { societyId },
      orderBy: { scheduledAt: "desc" },
      include: { minutes: { orderBy: { createdAt: "desc" } } },
    });

    return ok({
      meetings: meetings.map((m) => ({
        id: m.id,
        title: m.title,
        agenda: m.agenda,
        location: m.location,
        scheduledAt: m.scheduledAt.toISOString(),
        minutes: m.minutes.map((min) => ({
          id: min.id,
          summary: min.summary,
          attendees: min.attendees,
          createdAt: min.createdAt.toISOString(),
        })),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("polls:manage");
    const societyId = requireSocietyId(ctx);
    const body = createMeetingSchema.parse(await request.json());

    const meeting = await prisma.meeting.create({
      data: {
        societyId,
        title: body.title,
        agenda: body.agenda || null,
        location: body.location || null,
        scheduledAt: new Date(body.scheduledAt),
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "MEETING_SCHEDULED",
      entityType: "Meeting",
      entityId: meeting.id,
      metadata: { title: meeting.title },
    });

    return ok({ meeting }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requirePermission("polls:manage");
    const societyId = requireSocietyId(ctx);
    const body = addMinuteSchema.parse(await request.json());

    const meeting = await prisma.meeting.findFirst({
      where: { id: body.meetingId, societyId },
    });
    if (!meeting) throw new ApiError(404, "Meeting not found.");

    const minute = await prisma.meetingMinute.create({
      data: {
        meetingId: meeting.id,
        summary: body.summary,
        attendees: body.attendees ?? null,
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "MEETING_MINUTES_RECORDED",
      entityType: "MeetingMinute",
      entityId: minute.id,
    });

    return ok({ minute }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
