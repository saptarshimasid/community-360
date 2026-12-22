import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { savePrivateFile } from "@/lib/storage";
import { requireAuth } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function GET() {
  try {
    const ctx = await requireAuth();
    const resident = await prisma.resident.findUnique({
      where: { userId: ctx.userId },
      include: { documents: { orderBy: { uploadedAt: "desc" } } },
    });
    return ok({ documents: resident?.documents ?? [] });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const resident = await prisma.resident.findUnique({
      where: { userId: ctx.userId },
      select: { id: true, societyId: true },
    });
    if (!resident) {
      throw new ApiError(400, "Resident profile not found.");
    }

    const formData = await request.formData();
    const docType = String(formData.get("docType") ?? "IDENTITY_PROOF").slice(0, 40);
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new ApiError(400, "Please attach a valid PDF, JPG, PNG, or WebP file.");
    }

    const stored = await savePrivateFile(file, `resident-${resident.societyId}`);

    const document = await prisma.residentDocument.create({
      data: {
        residentId: resident.id,
        docType,
        fileName: stored.fileName,
        storageKey: stored.storageKey,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        status: "PENDING",
      },
    });

    await writeAuditLog({
      societyId: resident.societyId,
      actorId: ctx.userId,
      action: "RESIDENT_DOCUMENT_UPLOADED",
      entityType: "ResidentDocument",
      entityId: document.id,
      metadata: { docType, mimeType: stored.mimeType, sizeBytes: stored.sizeBytes },
    });

    return ok({ document }, 201);
  } catch (err) {
    if (err instanceof Error && err.message.includes("Unsupported file")) {
      return handleApiError(new ApiError(400, err.message, "INVALID_FILE"));
    }
    return handleApiError(err);
  }
}
