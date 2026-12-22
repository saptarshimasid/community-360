import { prisma } from "@/lib/db";

export type DateRangePreset =
  | "today"
  | "week"
  | "month"
  | "prev_month"
  | "year";

export function resolveDateRange(preset: DateRangePreset): {
  from: Date;
  to: Date;
  label: string;
} {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (preset) {
    case "today":
      return { from: startOfDay, to: now, label: "Today" };
    case "week": {
      const from = new Date(startOfDay);
      from.setDate(from.getDate() - 6);
      return { from, to: now, label: "Last 7 Days" };
    }
    case "prev_month": {
      const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const to = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return { from, to, label: "Previous Month" };
    }
    case "year": {
      const from = new Date(now.getFullYear(), 0, 1);
      return { from, to: now, label: "This Year" };
    }
    case "month":
    default: {
      const from = new Date(now.getFullYear(), now.getMonth(), 1);
      return { from, to: now, label: "This Month" };
    }
  }
}

export async function getAdminDashboardMetrics(
  societyId: string,
  preset: DateRangePreset = "month"
) {
  const { from, to, label } = resolveDateRange(preset);

  const [
    totalFlats,
    occupiedFlats,
    vacantFlats,
    totalResidents,
    pendingApprovals,
    ownersCount,
    tenantsCount,
    openComplaints,
    visitorsInside,
    upcomingBookings,
    invoiceAgg,
    pendingInvoiceAgg,
    overdueInvoiceAgg,
    expenseAgg,
    expenseByCat,
    complaintsByStatus,
    recentAuditLogs,
    recentRegistrations,
    towersSummary,
  ] = await Promise.all([
    prisma.flat.count({ where: { societyId, deletedAt: null } }),
    prisma.flat.count({
      where: {
        societyId,
        deletedAt: null,
        occupancyStatus: { in: ["OWNER_OCCUPIED", "TENANT_OCCUPIED"] },
      },
    }),
    prisma.flat.count({
      where: { societyId, deletedAt: null, occupancyStatus: "VACANT" },
    }),
    prisma.resident.count({
      where: { societyId, deletedAt: null, isActive: true, status: "APPROVED" },
    }),
    prisma.residentFlatMembership.count({
      where: { societyId, approvalStatus: "PENDING" },
    }),
    prisma.residentFlatMembership.count({
      where: {
        societyId,
        approvalStatus: "APPROVED",
        isActive: true,
        membershipType: { in: ["OWNER", "CO_OWNER"] },
      },
    }),
    prisma.residentFlatMembership.count({
      where: {
        societyId,
        approvalStatus: "APPROVED",
        isActive: true,
        membershipType: "TENANT",
      },
    }),
    prisma.complaint.count({
      where: {
        societyId,
        status: {
          in: ["SUBMITTED", "ACKNOWLEDGED", "ASSIGNED", "IN_PROGRESS", "ON_HOLD", "REOPENED"],
        },
      },
    }),
    prisma.visitorLog.count({
      where: { societyId, status: "CHECKED_IN" },
    }),
    prisma.amenityBooking.count({
      where: {
        societyId,
        status: "CONFIRMED",
        startDateTime: { gte: new Date() },
      },
    }),
    prisma.invoice.aggregate({
      where: { societyId, status: { not: "CANCELLED" } },
      _sum: { totalAmount: true, paidAmount: true },
    }),
    prisma.invoice.aggregate({
      where: {
        societyId,
        status: { in: ["PENDING", "PARTIALLY_PAID", "OVERDUE"] },
      },
      _sum: { totalAmount: true, paidAmount: true },
    }),
    prisma.invoice.aggregate({
      where: { societyId, status: "OVERDUE" },
      _sum: { totalAmount: true, paidAmount: true },
    }),
    prisma.expense.aggregate({
      where: {
        societyId,
        status: { in: ["APPROVED", "PAID"] },
        expenseDate: { gte: from, lte: to },
      },
      _sum: { amount: true },
    }),
    prisma.expense.groupBy({
      by: ["category"],
      where: { societyId, status: { in: ["APPROVED", "PAID"] } },
      _sum: { amount: true },
      orderBy: { _sum: { amount: "desc" } },
      take: 6,
    }),
    prisma.complaint.groupBy({
      by: ["status"],
      where: { societyId },
      _count: { id: true },
    }),
    prisma.auditLog.findMany({
      where: { societyId },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { actor: { select: { fullName: true, email: true } } },
    }),
    prisma.residentFlatMembership.findMany({
      where: { societyId, approvalStatus: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        resident: { include: { user: { select: { fullName: true, email: true, phone: true } } } },
        flat: { include: { tower: { select: { name: true, code: true } } } },
      },
    }),
    prisma.tower.findMany({
      where: { societyId, deletedAt: null },
      orderBy: { code: "asc" },
      include: {
        flats: {
          where: { deletedAt: null },
          select: { occupancyStatus: true },
        },
      },
    }),
  ]);

  const billed = Number(invoiceAgg._sum.totalAmount ?? 0);
  const collected = Number(invoiceAgg._sum.paidAmount ?? 0);
  const pendingTotal =
    Number(pendingInvoiceAgg._sum.totalAmount ?? 0) -
    Number(pendingInvoiceAgg._sum.paidAmount ?? 0);
  const overdueTotal =
    Number(overdueInvoiceAgg._sum.totalAmount ?? 0) -
    Number(overdueInvoiceAgg._sum.paidAmount ?? 0);
  const totalExpenses = Number(expenseAgg._sum.amount ?? 0);
  const collectionPercent = billed > 0 ? Math.round((collected / billed) * 100) : 0;

  // Monthly collection vs expense trend (real invoices & expenses grouped by month)
  const [monthlyInvoices, monthlyExpenses] = await Promise.all([
    prisma.invoice.findMany({
      where: { societyId, status: { not: "CANCELLED" } },
      select: { billingMonth: true, totalAmount: true, paidAmount: true },
      orderBy: { billingMonth: "asc" },
    }),
    prisma.expense.findMany({
      where: { societyId, status: { in: ["APPROVED", "PAID"] } },
      select: { expenseDate: true, amount: true },
      orderBy: { expenseDate: "asc" },
    }),
  ]);

  const trendMap = new Map<
    string,
    { month: string; billed: number; collected: number; expenses: number }
  >();
  for (const inv of monthlyInvoices) {
    const key = inv.billingMonth;
    const row = trendMap.get(key) ?? { month: key, billed: 0, collected: 0, expenses: 0 };
    row.billed += Number(inv.totalAmount);
    row.collected += Number(inv.paidAmount);
    trendMap.set(key, row);
  }
  for (const exp of monthlyExpenses) {
    const d = exp.expenseDate;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const row = trendMap.get(key) ?? { month: key, billed: 0, collected: 0, expenses: 0 };
    row.expenses += Number(exp.amount);
    trendMap.set(key, row);
  }

  const financialTrend = Array.from(trendMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-6)
    .map((item) => {
      const [y, m] = item.month.split("-");
      const labelDate = new Date(Number(y), Number(m) - 1, 1);
      return {
        ...item,
        label: labelDate.toLocaleString("en-IN", { month: "short", year: "2-digit" }),
      };
    });

  return {
    range: { preset, label },
    summary: {
      totalFlats,
      occupiedFlats,
      vacantFlats,
      occupancyRate: totalFlats > 0 ? Math.round((occupiedFlats / totalFlats) * 100) : 0,
      totalResidents,
      ownersCount,
      tenantsCount,
      pendingApprovals,
      openComplaints,
      visitorsInside,
      upcomingBookings,
      billed,
      collected,
      pendingTotal: Math.max(pendingTotal, 0),
      overdueTotal: Math.max(overdueTotal, 0),
      collectionPercent,
      totalExpenses,
      netBalance: collected - totalExpenses,
    },
    charts: {
      financialTrend,
      expenseCategories: expenseByCat.map((e) => ({
        category: e.category,
        amount: Number(e._sum.amount ?? 0),
      })),
      complaintStatuses: complaintsByStatus.map((c) => ({
        status: c.status,
        count: c._count.id,
      })),
      towersOccupancy: towersSummary.map((t) => {
        const total = t.flats.length;
        const occupied = t.flats.filter(
          (f) => f.occupancyStatus === "OWNER_OCCUPIED" || f.occupancyStatus === "TENANT_OCCUPIED"
        ).length;
        return {
          name: t.name,
          code: t.code,
          total,
          occupied,
          vacant: total - occupied,
        };
      }),
    },
    recentAuditLogs: recentAuditLogs.map((log) => ({
      id: log.id,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      actorName: log.actor?.fullName ?? "System",
      createdAt: log.createdAt.toISOString(),
    })),
    pendingRegistrations: recentRegistrations.map((reg) => ({
      id: reg.id,
      residentId: reg.residentId,
      fullName: reg.resident.user.fullName,
      email: reg.resident.user.email,
      phone: reg.resident.user.phone,
      flatNumber: reg.flat.flatNumber,
      towerName: reg.flat.tower.name,
      membershipType: reg.membershipType,
      createdAt: reg.createdAt.toISOString(),
    })),
  };
}
