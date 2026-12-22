import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { familyMemberSchema } from "@/lib/validators/resident";
import { requireAuth } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function GET() {
  try {
    const ctx = await requireAuth();
    const resident = await prisma.resident.findUnique({
      where: { userId: ctx.userId },
      include: {
        familyMembers: {
          include: { flat: { select: { flatNumber: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
    });
    return ok({ familyMembers: resident?.familyMembers ?? [] });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const body = familyMemberSchema.parse(await request.json());

    const resident = await prisma.resident.findUnique({
      where: { userId: ctx.userId },
      include: { memberships: { orderBy: { isPrimary: "desc" } } },
    });
    if (!resident) {
      throw new ApiError(400, "Resident profile is required to add family members.");
    }

    const flatId = body.flatId || resident.memberships[0]?.flatId;
    if (!flatId) {
      throw new ApiError(400, "No flat linked to your account.");
    }

    const member = await prisma.familyMember.create({
      data: {
        societyId: resident.societyId,
        residentId: resident.id,
        flatId,
        fullName: body.fullName,
        relationship: body.relationship,
        phone: body.phone || null,
        email: body.email || null,
        dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
        isMinor: body.isMinor,
      },
    });

    await writeAuditLog({
      societyId: resident.societyId,
      actorId: ctx.userId,
      action: "FAMILY_MEMBER_ADDED",
      entityType: "FamilyMember",
      entityId: member.id,
      metadata: { relationship: member.relationship },
    });

    return ok({ member }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const id = request.nextUrl.searchParams.get("id");
    if (!id) throw new ApiError(400, "Family member id is required.");

    const resident = await prisma.resident.findUnique({
      where: { userId: ctx.userId },
      select: { id: true, societyId: true },
    });
    if (!resident) throw new ApiError(404, "Resident profile not found.");

    const deleted = await prisma.familyMember.deleteMany({
      where: { id, residentId: resident.id },
    });
    if (deleted.count === 0) throw new ApiError(404, "Family member not found.");

    await writeAuditLog({
      societyId: resident.societyId,
      actorId: ctx.userId,
      action: "FAMILY_MEMBER_REMOVED",
      entityType: "FamilyMember",
      entityId: id,
    });

    return ok({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
