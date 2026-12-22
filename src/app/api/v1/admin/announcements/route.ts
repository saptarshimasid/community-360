import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

const announcementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(5).max(3000),
  type: z
    .enum(["GENERAL", "EMERGENCY", "MAINTENANCE", "MEETING", "UTILITY_OUTAGE", "EVENT"])
    .default("GENERAL"),
  isPinned: z.boolean().default(false),
  expiresAt: z.string().optional().nullable(),
});

export async function GET() {
  try {
    const ctx = await requirePermission("announcements:read");
    const societyId = requireSocietyId(ctx);

    const announcements = await prisma.announcement.findMany({
      where: { societyId },
      orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
      include: {
        author: { select: { fullName: true } },
        _count: { select: { reads: true } },
      },
    });

    return ok({
      announcements: announcements.map((a) => ({
        id: a.id,
        type: a.type,
        title: a.title,
        body: a.body,
        isPinned: a.isPinned,
        expiresAt: a.expiresAt?.toISOString() ?? null,
        publishedAt: a.publishedAt.toISOString(),
        authorName: a.author.fullName,
        readCount: a._count.reads,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("announcements:write");
    const societyId = requireSocietyId(ctx);
    const data = announcementSchema.parse(await request.json());

    const created = await prisma.announcement.create({
      data: {
        societyId,
        authorId: ctx.userId,
        title: data.title,
        body: data.body,
        type: data.type,
        isPinned: data.isPinned,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "ANNOUNCEMENT_PUBLISHED",
      entityType: "Announcement",
      entityId: created.id,
      metadata: { title: created.title, type: created.type },
    });

    return ok({ announcement: created }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requirePermission("announcements:write");
    const societyId = requireSocietyId(ctx);
    const body = z
      .object({
        id: z.string().min(1),
        title: z.string().trim().min(3).max(160).optional(),
        body: z.string().trim().min(5).max(3000).optional(),
        isPinned: z.boolean().optional(),
        type: z
          .enum(["GENERAL", "EMERGENCY", "MAINTENANCE", "MEETING", "UTILITY_OUTAGE", "EVENT"])
          .optional(),
      })
      .parse(await request.json());

    const existing = await prisma.announcement.findFirst({
      where: { id: body.id, societyId },
    });
    if (!existing) throw new ApiError(404, "Notice not found.", "NOT_FOUND");

    const updated = await prisma.announcement.update({
      where: { id: existing.id },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.body !== undefined ? { body: body.body } : {}),
        ...(body.isPinned !== undefined ? { isPinned: body.isPinned } : {}),
        ...(body.type !== undefined ? { type: body.type } : {}),
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "ANNOUNCEMENT_UPDATED",
      entityType: "Announcement",
      entityId: updated.id,
    });

    return ok({ announcement: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const ctx = await requirePermission("announcements:write");
    const societyId = requireSocietyId(ctx);
    const id = request.nextUrl.searchParams.get("id");
    if (!id) throw new ApiError(400, "Notice id required.");

    const deleted = await prisma.announcement.deleteMany({
      where: { id, societyId },
    });
    if (deleted.count === 0) throw new ApiError(404, "Notice not found.");

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "ANNOUNCEMENT_DELETED",
      entityType: "Announcement",
      entityId: id,
    });
    return ok({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
