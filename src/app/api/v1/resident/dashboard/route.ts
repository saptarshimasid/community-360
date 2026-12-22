import { prisma } from "@/lib/db";
import { requireAuth, requireSocietyId } from "@/server/auth-guard";
import { handleApiError, ok } from "@/server/http";

export async function GET() {
  try {
    const ctx = await requireAuth();
    const societyId = requireSocietyId(ctx);

    const resident = await prisma.resident.findUnique({
      where: { userId: ctx.userId },
      include: {
        memberships: {
          where: { societyId },
          include: {
            flat: { include: { tower: true } },
          },
          orderBy: { isPrimary: "desc" },
        },
        familyMembers: { orderBy: { createdAt: "desc" } },
      },
    });

    const flatIds = resident?.memberships.map((m) => m.flatId) ?? [];

    const [
      society,
      outstandingAgg,
      recentReceipts,
      announcements,
      openComplaints,
      activeVisitors,
      upcomingBookings,
    ] = await Promise.all([
      prisma.society.findUnique({
        where: { id: societyId },
        select: { name: true, city: true, phone: true, email: true },
      }),
      flatIds.length > 0
        ? prisma.invoice.aggregate({
            where: {
              societyId,
              flatId: { in: flatIds },
              status: { in: ["PENDING", "PARTIALLY_PAID", "OVERDUE"] },
            },
            _sum: { totalAmount: true, paidAmount: true },
          })
        : Promise.resolve({ _sum: { totalAmount: null, paidAmount: null } }),
      flatIds.length > 0
        ? prisma.receipt.findMany({
            where: {
              societyId,
              payment: { invoice: { flatId: { in: flatIds } } },
            },
            orderBy: { issuedAt: "desc" },
            take: 4,
            include: { payment: { include: { invoice: { select: { billingMonth: true, invoiceNumber: true } } } } },
          })
        : Promise.resolve([]),
      prisma.announcement.findMany({
        where: { societyId },
        orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
        take: 4,
      }),
      prisma.complaint.findMany({
        where: {
          societyId,
          reporterId: ctx.userId,
          status: { notIn: ["CLOSED"] },
        },
        orderBy: { createdAt: "desc" },
        take: 4,
      }),
      flatIds.length > 0
        ? prisma.visitorLog.findMany({
            where: {
              societyId,
              flatId: { in: flatIds },
              status: { in: ["PENDING_APPROVAL", "CHECKED_IN", "EXPECTED"] },
            },
            orderBy: { createdAt: "desc" },
            take: 5,
          })
        : Promise.resolve([]),
      flatIds.length > 0
        ? prisma.amenityBooking.findMany({
            where: {
              societyId,
              flatId: { in: flatIds },
              startDateTime: { gte: new Date() },
            },
            include: { amenity: { select: { name: true } } },
            orderBy: { startDateTime: "asc" },
            take: 3,
          })
        : Promise.resolve([]),
    ]);

    const outstandingAmount =
      Number(outstandingAgg._sum.totalAmount ?? 0) -
      Number(outstandingAgg._sum.paidAmount ?? 0);

    return ok({
      society,
      resident: resident
        ? {
            id: resident.id,
            status: resident.status,
            profession: resident.profession,
            bloodGroup: resident.bloodGroup,
            familyCount: resident.familyMembers.length,
            memberships: resident.memberships.map((m) => ({
              id: m.id,
              flatId: m.flatId,
              flatNumber: m.flat.flatNumber,
              towerName: m.flat.tower.name,
              membershipType: m.membershipType,
              approvalStatus: m.approvalStatus,
            })),
          }
        : null,
      outstandingAmount: Math.max(outstandingAmount, 0),
      recentReceipts: recentReceipts.map((r) => ({
        id: r.id,
        receiptNumber: r.receiptNumber,
        amount: Number(r.amount),
        issuedAt: r.issuedAt.toISOString(),
        billingMonth: r.payment.invoice.billingMonth,
      })),
      announcements: announcements.map((a) => ({
        id: a.id,
        type: a.type,
        title: a.title,
        body: a.body,
        isPinned: a.isPinned,
        publishedAt: a.publishedAt.toISOString(),
      })),
      openComplaints: openComplaints.map((c) => ({
        id: c.id,
        ticketNumber: c.ticketNumber,
        title: c.title,
        category: c.category,
        priority: c.priority,
        status: c.status,
      })),
      activeVisitors: activeVisitors.map((v) => ({
        id: v.id,
        visitorName: v.visitorName,
        category: v.category,
        status: v.status,
        checkedInAt: v.checkedInAt?.toISOString() ?? null,
      })),
      upcomingBookings: upcomingBookings.map((b) => ({
        id: b.id,
        amenityName: b.amenity.name,
        startDateTime: b.startDateTime.toISOString(),
        status: b.status,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
