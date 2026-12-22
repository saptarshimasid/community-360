import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

const docSchema = z.object({
  title: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(60),
  visibility: z.enum(["ADMIN", "RESIDENTS", "COMMITTEE", "PUBLIC"]).default("RESIDENTS"),
  expiresAt: z.string().optional().nullable(),
  storageKey: z.string().trim().max(240).optional(),
});

export async function GET() {
  try {
    const ctx = await requirePermission("documents:read");
    const societyId = requireSocietyId(ctx);
    const documents = await prisma.document.findMany({
      where: { societyId },
      orderBy: { createdAt: "desc" },
      include: { uploadedBy: { select: { fullName: true } } },
    });
    return ok({
      documents: documents.map((d) => ({
        id: d.id,
        title: d.title,
        category: d.category,
        visibility: d.visibility,
        version: d.version,
        mimeType: d.mimeType,
        sizeBytes: d.sizeBytes,
        expiresAt: d.expiresAt?.toISOString() ?? null,
        uploadedByName: d.uploadedBy.fullName,
        createdAt: d.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("documents:write");
    const societyId = requireSocietyId(ctx);
    const body = docSchema.parse(await request.json());

    const document = await prisma.document.create({
      data: {
        societyId,
        uploadedById: ctx.userId,
        title: body.title,
        category: body.category,
        visibility: body.visibility,
        storageKey: body.storageKey || `catalog/${Date.now()}-${body.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        mimeType: "application/pdf",
        sizeBytes: 0,
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "DOCUMENT_REGISTERED",
      entityType: "Document",
      entityId: document.id,
      metadata: { title: document.title, category: document.category },
    });

    return ok({ document }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const ctx = await requirePermission("documents:write");
    const societyId = requireSocietyId(ctx);
    const id = request.nextUrl.searchParams.get("id");
    if (!id) throw new ApiError(400, "Document id required.");

    const deleted = await prisma.document.deleteMany({ where: { id, societyId } });
    if (deleted.count === 0) throw new ApiError(404, "Document not found.");
    return ok({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
