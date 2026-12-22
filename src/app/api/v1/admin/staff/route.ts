import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

const createStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(10).max(20),
  department: z.string().trim().min(2).max(60),
  designation: z.string().trim().min(2).max(60),
  shift: z.string().trim().max(40).optional(),
  monthlySalary: z.coerce.number().nonnegative().optional(),
  joinedAt: z.string().optional(),
});

export async function GET() {
  try {
    const ctx = await requirePermission("staff:read");
    const societyId = requireSocietyId(ctx);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const staff = await prisma.staff.findMany({
      where: { societyId },
      orderBy: { createdAt: "desc" },
      include: {
        attendance: {
          where: { date: today },
          take: 1,
        },
      },
    });

    return ok({
      staff: staff.map((s) => ({
        id: s.id,
        employeeCode: s.employeeCode,
        fullName: s.fullName,
        phone: s.phone,
        department: s.department,
        designation: s.designation,
        shift: s.shift,
        monthlySalary: s.monthlySalary ? Number(s.monthlySalary) : null,
        joinedAt: s.joinedAt.toISOString(),
        isActive: s.isActive,
        todayStatus: s.attendance[0]?.status ?? "NOT_MARKED",
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requirePermission("staff:write");
    const societyId = requireSocietyId(ctx);
    const body = createStaffSchema.parse(await request.json());

    const employeeCode = `STF-${Date.now().toString().slice(-5)}`;
    const member = await prisma.staff.create({
      data: {
        societyId,
        employeeCode,
        fullName: body.fullName,
        phone: body.phone,
        department: body.department,
        designation: body.designation,
        shift: body.shift || null,
        monthlySalary: body.monthlySalary ?? null,
        joinedAt: body.joinedAt ? new Date(body.joinedAt) : new Date(),
        isActive: true,
      },
    });

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "STAFF_ADDED",
      entityType: "Staff",
      entityId: member.id,
      metadata: { employeeCode, department: body.department },
    });

    return ok({ staff: member }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requirePermission("staff:write");
    const societyId = requireSocietyId(ctx);
    const body = z
      .object({
        id: z.string().min(1),
        isActive: z.boolean().optional(),
        attendanceStatus: z.enum(["PRESENT", "ABSENT", "ON_LEAVE"]).optional(),
      })
      .parse(await request.json());

    const existing = await prisma.staff.findFirst({
      where: { id: body.id, societyId },
    });
    if (!existing) throw new ApiError(404, "Staff member not found.");

    if (typeof body.isActive === "boolean") {
      await prisma.staff.update({
        where: { id: existing.id },
        data: { isActive: body.isActive },
      });
    }

    if (body.attendanceStatus) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      await prisma.staffAttendance.upsert({
        where: { staffId_date: { staffId: existing.id, date: today } },
        update: {
          status: body.attendanceStatus,
          ...(body.attendanceStatus === "PRESENT" ? { checkInAt: new Date() } : {}),
        },
        create: {
          societyId,
          staffId: existing.id,
          date: today,
          status: body.attendanceStatus,
          checkInAt: body.attendanceStatus === "PRESENT" ? new Date() : null,
        },
      });
    }

    await writeAuditLog({
      societyId,
      actorId: ctx.userId,
      action: "STAFF_UPDATED",
      entityType: "Staff",
      entityId: existing.id,
    });

    return ok({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
