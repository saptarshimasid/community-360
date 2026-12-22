import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

const createPollSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(500).optional(),
  isAnonymous: z.boolean().default(false),
  isElection: z.boolean().default(false),
  closesAt: z.string().min(1),
  options: z.array(z.string().trim().min(1).max(120)).min(2).max(10),
});

export async function GET() {
  try {
    const ctx = await requirePermission("polls:read");
    const societyId = requireSocietyId(ctx);

    const polls = await prisma.poll.findMany({
      where: { societyId },
      orderBy: { createdAt: "desc" },
      include: {
        options: { include: { _count: { select: { votes: true } } } },
        _count: { select: { votes: true } },
      },
    });

    return ok({
      polls: polls.map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        isAnonymous: p.isAnonymous,
        isElection: p.isElection,
        opensAt: p.opensAt.toISOString(),
        closesAt: p.closesAt.toISOString(),
        totalVotes: p._count.votes,
        options: p.options.map((o) => ({
          id: o.id,
          label: o.label,
          votes: o._count.votes,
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
    const body = createPollSchema.parse(await request.json());

    const poll = await prisma.poll.create({
      data: {
        societyId,
        title: body.title,
        description: body.description || null,
        isAnonymous: body.isAnonymous,
        isElection: body.isElection,
        closesAt: new Date(body.closesAt),
        options: {
          create: body.options.map((label) => ({ label })),
        },
      },
      include: { options: true },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "POLL_CREATED",
      entityType: "Poll",
      entityId: poll.id,
      metadata: { title: poll.title, optionCount: body.options.length },
    });

    return ok({ poll }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const ctx = await requirePermission("polls:manage");
    const societyId = requireSocietyId(ctx);
    const id = request.nextUrl.searchParams.get("id");
    if (!id) throw new ApiError(400, "Poll id required.");

    const deleted = await prisma.poll.deleteMany({
      where: { id, societyId },
    });
    if (deleted.count === 0) throw new ApiError(404, "Poll not found.");
    return ok({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
