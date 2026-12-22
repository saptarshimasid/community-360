import { prisma } from "@/lib/db";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import { handleApiError, ok } from "@/server/http";

export async function GET() {
  try {
    const ctx = await requirePermission("visitors:read");
    const societyId = requireSocietyId(ctx);

    const [activeVisitors, pendingApprovals, uncollectedDeliveries, totalFlats, society] =
      await Promise.all([
        prisma.visitorLog.findMany({
          where: { societyId, status: "CHECKED_IN" },
          orderBy: { checkedInAt: "desc" },
          take: 10,
          include: { flat: { select: { flatNumber: true } } },
        }),
        prisma.visitorLog.count({
          where: { societyId, status: "PENDING_APPROVAL" },
        }),
        prisma.deliveryRecord.count({
          where: { societyId, collectedAt: null },
        }),
        prisma.flat.count({ where: { societyId, deletedAt: null } }),
        prisma.society.findUnique({
          where: { id: societyId },
          select: { name: true, code: true },
        }),
      ]);

    return ok({
      society,
      stats: {
        insideCount: activeVisitors.length,
        pendingApprovals,
        uncollectedDeliveries,
        totalFlats,
      },
      activeVisitors: activeVisitors.map((v) => ({
        id: v.id,
        visitorName: v.visitorName,
        category: v.category,
        flatNumber: v.flat.flatNumber,
        vehicleNumber: v.vehicleNumber,
        checkedInAt: v.checkedInAt?.toISOString() ?? null,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
