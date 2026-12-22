import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

const createComplaintSchema = z.object({
  flatId: z.string().optional().nullable(),
  category: z.enum([
    "LIFT",
    "ELECTRICITY",
    "WATER_SUPPLY",
    "PLUMBING",
    "SECURITY",
    "HOUSEKEEPING",
    "GARBAGE",
    "PARKING",
    "COMMON_AREA",
    "NOISE",
    "OTHER",
  ]),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(2000),
  location: z.string().trim().max(120).optional(),
});

const patchComplaintSchema = z.object({
  id: z.string().min(1),
  status: z
    .enum([
      "SUBMITTED",
      "ACKNOWLEDGED",
      "ASSIGNED",
      "IN_PROGRESS",
      "ON_HOLD",
      "RESOLVED",
      "CLOSED",
      "REOPENED",
    ])
    .optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  comment: z.string().trim().max(1000).optional(),
});

export async function GET() {
  try {
    const ctx = await requirePermission("complaints:read");
    const societyId = requireSocietyId(ctx);

    const [complaints, flats] = await Promise.all([
      prisma.complaint.findMany({
        where: { societyId },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          flat: { select: { flatNumber: true } },
          reporter: { select: { fullName: true } },
          comments: {
            orderBy: { createdAt: "desc" },
            take: 3,
            include: { author: { select: { fullName: true } } },
          },
        },
      }),
      prisma.flat.findMany({
        where: { societyId, deletedAt: null },
        orderBy: { flatNumber: "asc" },
        select: { id: true, flatNumber: true },
      }),
    ]);

    return ok({
      complaints: complaints.map((c) => ({
        id: c.id,
        ticketNumber: c.ticketNumber,
        category: c.category,
        priority: c.priority,
        title: c.title,
        description: c.description,
        location: c.location,
        status: c.status,
        flatNumber: c.flat?.flatNumber ?? "Common Area",
        reporterName: c.reporter.fullName,
        createdAt: c.createdAt.toISOString(),
        resolvedAt: c.resolvedAt?.toISOString() ?? null,
        comments: c.comments.map((cm) => ({
          id: cm.id,
          body: cm.body,
          authorName: cm.author.fullName,
          createdAt: cm.createdAt.toISOString(),
        })),
      })),
      flats,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("complaints:write");
    const societyId = requireSocietyId(ctx);
    const body = createComplaintSchema.parse(await request.json());

    const complaint = await prisma.complaint.create({
      data: {
        societyId,
        flatId: body.flatId || null,
        ticketNumber: `CMP-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`,
        reporterId: ctx.userId,
        category: body.category,
        priority: body.priority,
        title: body.title,
        description: body.description,
        location: body.location || null,
        status: "SUBMITTED",
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "COMPLAINT_CREATED",
      entityType: "Complaint",
      entityId: complaint.id,
      metadata: { ticketNumber: complaint.ticketNumber, category: body.category },
    });

    return ok({ complaint }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requirePermission("complaints:manage");
    const societyId = requireSocietyId(ctx);
    const body = patchComplaintSchema.parse(await request.json());

    const existing = await prisma.complaint.findFirst({
      where: { id: body.id, societyId },
    });
    if (!existing) throw new ApiError(404, "Complaint not found.", "NOT_FOUND");

    await prisma.$transaction(async (tx) => {
      await tx.complaint.update({
        where: { id: existing.id },
        data: {
          ...(body.status ? { status: body.status } : {}),
          ...(body.priority ? { priority: body.priority } : {}),
          ...(body.status === "RESOLVED" || body.status === "CLOSED"
            ? { resolvedAt: new Date() }
            : {}),
        },
      });
      if (body.comment) {
        await tx.complaintComment.create({
          data: {
            complaintId: existing.id,
            authorId: ctx.userId,
            body: body.comment,
          },
        });
      }
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "COMPLAINT_UPDATED",
      entityType: "Complaint",
      entityId: existing.id,
      metadata: { status: body.status, priority: body.priority },
    });

    return ok({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
