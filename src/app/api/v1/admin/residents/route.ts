import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, generateSecureToken } from "@/lib/auth/crypto";
import { hasPermission } from "@/lib/auth/permissions";
import { maskEmail, maskIdNumber, maskPhone, toCsv } from "@/lib/format";
import { createResidentSchema } from "@/lib/validators/resident";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";
import type { ApprovalStatus, MembershipType, Prisma } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requirePermission("residents:read");
    const societyId = requireSocietyId(ctx);
    const canSeePii = hasPermission(ctx.permissions, "residents:read_pii", ctx.isSuperAdmin);

    const sp = request.nextUrl.searchParams;
    const search = sp.get("search")?.trim() ?? "";
    const status = sp.get("status")?.trim() as ApprovalStatus | "";
    const membershipType = sp.get("type")?.trim() as MembershipType | "";
    const towerId = sp.get("towerId")?.trim() ?? "";
    const exportFmt = sp.get("export")?.trim() ?? "";
    const page = Math.max(Number(sp.get("page") ?? 1), 1);
    const pageSize = Math.min(Math.max(Number(sp.get("pageSize") ?? 25), 5), 200);

    const where: Prisma.ResidentFlatMembershipWhereInput = {
      societyId,
      ...(status ? { approvalStatus: status } : {}),
      ...(membershipType ? { membershipType } : {}),
      ...(towerId ? { flat: { towerId } } : {}),
      ...(search
        ? {
            OR: [
              { flat: { flatNumber: { contains: search, mode: "insensitive" } } },
              { resident: { user: { fullName: { contains: search, mode: "insensitive" } } } },
              ...(canSeePii
                ? [
                    { resident: { user: { phone: { contains: search, mode: "insensitive" as const } } } },
                    { resident: { user: { email: { contains: search, mode: "insensitive" as const } } } },
                  ]
                : []),
            ],
          }
        : {}),
    };

    const [total, memberships] = await Promise.all([
      prisma.residentFlatMembership.count({ where }),
      prisma.residentFlatMembership.findMany({
        where,
        orderBy: [{ approvalStatus: "asc" }, { createdAt: "desc" }],
        skip: exportFmt === "csv" ? 0 : (page - 1) * pageSize,
        take: exportFmt === "csv" ? 2000 : pageSize,
        include: {
          flat: {
            include: { tower: { select: { id: true, name: true, code: true } } },
          },
          resident: {
            include: {
              user: {
                select: {
                  id: true,
                  fullName: true,
                  email: true,
                  phone: true,
                  isActive: true,
                },
              },
              familyMembers: { select: { id: true } },
              documents: { select: { id: true, docType: true, status: true } },
            },
          },
        },
      }),
    ]);

    const mapped = memberships.map((m) => {
      const showPhone = canSeePii || !m.resident.hidePhoneFromDir;
      const showEmail = canSeePii || !m.resident.hideEmailFromDir;
      return {
        membershipId: m.id,
        residentId: m.residentId,
        userId: m.resident.user.id,
        fullName: m.resident.user.fullName,
        email: showEmail ? m.resident.user.email : maskEmail(m.resident.user.email),
        phone: showPhone ? m.resident.user.phone : maskPhone(m.resident.user.phone),
        flatId: m.flatId,
        flatNumber: m.flat.flatNumber,
        towerName: m.flat.tower.name,
        towerCode: m.flat.tower.code,
        membershipType: m.membershipType,
        approvalStatus: m.approvalStatus,
        isActive: m.isActive && m.resident.isActive && m.resident.user.isActive,
        moveInDate: m.moveInDate?.toISOString() ?? null,
        moveOutDate: m.moveOutDate?.toISOString() ?? null,
        profession: m.resident.profession,
        bloodGroup: m.resident.bloodGroup,
        idType: m.resident.idType,
        idNumberMasked: m.resident.idNumberMasked,
        familyCount: m.resident.familyMembers.length,
        documentCount: m.resident.documents.length,
        rejectionReason: m.rejectionReason,
        createdAt: m.createdAt.toISOString(),
      };
    });

    if (exportFmt === "csv") {
      if (!hasPermission(ctx.permissions, "residents:export", ctx.isSuperAdmin)) {
        throw new ApiError(403, "Missing permission to export residents.", "FORBIDDEN");
      }
      await writeAuditLog({
        societyId,
        actorId: ctx.userId,
        action: "RESIDENTS_EXPORTED_CSV",
        entityType: "Resident",
        metadata: { count: mapped.length },
      });
      const csv = toCsv(
        ["Flat", "Tower", "Name", "Type", "Status", "Phone", "Email", "Family Members", "Active"],
        mapped.map((r) => [
          r.flatNumber,
          r.towerName,
          r.fullName,
          r.membershipType,
          r.approvalStatus,
          r.phone,
          r.email,
          r.familyCount,
          r.isActive ? "Yes" : "No",
        ])
      );
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="residents-export.csv"',
        },
      });
    }

    return ok({
      residents: mapped,
      pagination: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("residents:write");
    const societyId = requireSocietyId(ctx);
    const body = createResidentSchema.parse(await request.json());

    const flat = await prisma.flat.findFirst({
      where: { id: body.flatId, societyId, deletedAt: null },
    });
    if (!flat) {
      throw new ApiError(404, "Selected flat does not belong to this society.", "NOT_FOUND");
    }

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: body.email }, { phone: body.phone }] },
      select: { id: true },
    });
    if (existing) {
      throw new ApiError(409, "A user with this email or mobile number already exists.", "USER_EXISTS");
    }

    const roleKey = body.membershipType === "TENANT" ? "TENANT" : "RESIDENT_OWNER";
    const role = await prisma.role.findFirst({ where: { societyId: null, key: roleKey } });
    const tempPassword = generateSecureToken(12);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName: body.fullName,
          email: body.email,
          phone: body.phone,
          passwordHash: hashPassword(tempPassword),
          isActive: true,
        },
      });

      if (role) {
        await tx.userRole.create({
          data: { userId: user.id, roleId: role.id, societyId },
        });
      }

      const resident = await tx.resident.create({
        data: {
          userId: user.id,
          societyId,
          profession: body.profession || null,
          bloodGroup: body.bloodGroup || null,
          emergencyContact: body.emergencyContact || null,
          emergencyPhone: body.emergencyPhone || null,
          idType: body.idType || null,
          idNumberMasked: body.idNumber ? maskIdNumber(body.idNumber) : null,
          hidePhoneFromDir: body.hidePhoneFromDir ?? false,
          hideEmailFromDir: body.hideEmailFromDir ?? true,
          status: "APPROVED",
          isActive: true,
        },
      });

      const membership = await tx.residentFlatMembership.create({
        data: {
          societyId,
          residentId: resident.id,
          flatId: flat.id,
          membershipType: body.membershipType,
          moveInDate: body.moveInDate ? new Date(body.moveInDate) : new Date(),
          moveOutDate: body.moveOutDate ? new Date(body.moveOutDate) : null,
          approvalStatus: "APPROVED",
          approvedById: ctx.userId,
          approvedAt: new Date(),
          isActive: true,
        },
      });

      if (body.membershipType === "OWNER" || body.membershipType === "CO_OWNER") {
        await tx.ownershipRecord.create({
          data: {
            societyId,
            flatId: flat.id,
            residentId: resident.id,
            startDate: body.moveInDate ? new Date(body.moveInDate) : new Date(),
            isCurrent: true,
          },
        });
        await tx.flat.update({
          where: { id: flat.id },
          data: { occupancyStatus: "OWNER_OCCUPIED" },
        });
      } else if (body.membershipType === "TENANT") {
        await tx.tenantRecord.create({
          data: {
            societyId,
            flatId: flat.id,
            residentId: resident.id,
            leaseStartDate: body.leaseStartDate ? new Date(body.leaseStartDate) : new Date(),
            leaseEndDate: body.leaseEndDate
              ? new Date(body.leaseEndDate)
              : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
            monthlyRent: body.monthlyRent ?? null,
            securityDeposit: body.securityDeposit ?? null,
            policeVerification: body.policeVerification ?? false,
            status: "APPROVED",
            isCurrent: true,
          },
        });
        await tx.flat.update({
          where: { id: flat.id },
          data: { occupancyStatus: "TENANT_OCCUPIED" },
        });
      }

      return { user, resident, membership };
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "RESIDENT_CREATED_BY_ADMIN",
      entityType: "Resident",
      entityId: created.resident.id,
      metadata: { flatNumber: flat.flatNumber, membershipType: body.membershipType },
    });

    return ok({ residentId: created.resident.id, membershipId: created.membership.id }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
