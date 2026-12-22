import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/crypto";
import { registerResidentSchema } from "@/lib/validators/auth";
import { writeAuditLog } from "@/server/audit";
import { checkRateLimit, getClientIp } from "@/server/rate-limit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`register:${ip}`, 10, 60_000);
    if (!limit.allowed) {
      throw new ApiError(429, "Too many registration requests. Please wait a minute.", "RATE_LIMITED");
    }

    const input = registerResidentSchema.parse(await request.json());

    const flat = await prisma.flat.findFirst({
      where: {
        id: input.flatId,
        societyId: input.societyId,
        deletedAt: null,
      },
      include: { society: { select: { id: true, name: true, isActive: true } } },
    });

    if (!flat || !flat.society.isActive) {
      throw new ApiError(400, "Selected society or flat is invalid.", "INVALID_FLAT");
    }

    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ email: input.email }, { phone: input.phone }] },
      select: { id: true },
    });
    if (existingUser) {
      throw new ApiError(409, "An account with this email or mobile number already exists.", "USER_EXISTS");
    }

    const roleKey = input.membershipType === "OWNER" ? "RESIDENT_OWNER" : "TENANT";
    const role = await prisma.role.findFirst({
      where: { societyId: null, key: roleKey },
    });

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName: input.fullName,
          email: input.email,
          phone: input.phone,
          passwordHash: hashPassword(input.password),
          dpdpConsentAt: new Date(),
          isActive: true,
        },
      });

      if (role) {
        await tx.userRole.create({
          data: { userId: user.id, roleId: role.id, societyId: flat.societyId },
        });
      }

      const resident = await tx.resident.create({
        data: {
          userId: user.id,
          societyId: flat.societyId,
          status: "PENDING",
          isActive: true,
        },
      });

      const membership = await tx.residentFlatMembership.create({
        data: {
          societyId: flat.societyId,
          residentId: resident.id,
          flatId: flat.id,
          membershipType: input.membershipType,
          moveInDate: input.moveInDate ? new Date(input.moveInDate) : null,
          approvalStatus: "PENDING",
          isActive: true,
        },
      });

      // Notify society admins about the new registration request
      const admins = await tx.userRole.findMany({
        where: {
          societyId: flat.societyId,
          role: { key: { in: ["SOCIETY_ADMIN", "PRESIDENT_SECRETARY"] } },
        },
        select: { userId: true },
      });

      if (admins.length > 0) {
        await tx.notification.createMany({
          data: admins.map((a) => ({
            societyId: flat.societyId,
            userId: a.userId,
            category: "RESIDENT_APPROVAL",
            title: "New Resident Registration Request",
            body: `${input.fullName} requested ${input.membershipType.toLowerCase()} access for Flat ${flat.flatNumber}.`,
            linkUrl: "/admin/residents?tab=approvals",
          })),
        });
      }

      return { user, resident, membership };
    });

    await writeAuditLog({
      societyId: flat.societyId,
      actorId: result.user.id,
      action: "RESIDENT_SELF_REGISTERED",
      entityType: "ResidentFlatMembership",
      entityId: result.membership.id,
      metadata: {
        flatNumber: flat.flatNumber,
        membershipType: input.membershipType,
      },
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
    });

    return ok(
      {
        message:
          "Registration submitted! Your society administrator will review and approve your flat membership.",
        residentId: result.resident.id,
        membershipId: result.membership.id,
        status: "PENDING",
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
