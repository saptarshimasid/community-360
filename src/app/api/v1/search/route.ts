import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { hasPermission } from "@/lib/auth/permissions";
import { requireAuth, requireSocietyId } from "@/server/auth-guard";
import { handleApiError, ok } from "@/server/http";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const societyId = requireSocietyId(ctx);
    const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";

    if (q.length < 2) {
      return ok({ flats: [], residents: [], complaints: [], invoices: [] });
    }

    const canReadResidents = hasPermission(ctx.permissions, "residents:read", ctx.isSuperAdmin);
    const canReadBilling = hasPermission(ctx.permissions, "billing:read", ctx.isSuperAdmin);
    const canReadComplaints = hasPermission(ctx.permissions, "complaints:read", ctx.isSuperAdmin);

    const [flats, residents, complaints, invoices] = await Promise.all([
      prisma.flat.findMany({
        where: {
          societyId,
          deletedAt: null,
          flatNumber: { contains: q, mode: "insensitive" },
        },
        take: 5,
        include: { tower: { select: { name: true } } },
      }),
      canReadResidents
        ? prisma.resident.findMany({
            where: {
              societyId,
              deletedAt: null,
              user: { fullName: { contains: q, mode: "insensitive" } },
            },
            take: 5,
            include: {
              user: { select: { fullName: true } },
              memberships: {
                take: 1,
                include: { flat: { select: { flatNumber: true } } },
              },
            },
          })
        : Promise.resolve([]),
      canReadComplaints
        ? prisma.complaint.findMany({
            where: {
              societyId,
              OR: [
                { ticketNumber: { contains: q, mode: "insensitive" } },
                { title: { contains: q, mode: "insensitive" } },
              ],
            },
            take: 5,
            select: { id: true, ticketNumber: true, title: true, status: true },
          })
        : Promise.resolve([]),
      canReadBilling
        ? prisma.invoice.findMany({
            where: {
              societyId,
              invoiceNumber: { contains: q, mode: "insensitive" },
            },
            take: 5,
            select: { id: true, invoiceNumber: true, totalAmount: true, status: true },
          })
        : Promise.resolve([]),
    ]);

    return ok({
      flats: flats.map((f) => ({
        id: f.id,
        label: `Flat ${f.flatNumber}`,
        meta: `${f.tower.name} · ${f.occupancyStatus.replace(/_/g, " ")}`,
        href: `/admin/flats?search=${encodeURIComponent(f.flatNumber)}`,
      })),
      residents: residents.map((r) => ({
        id: r.id,
        label: r.user.fullName,
        meta: r.memberships[0]?.flat.flatNumber
          ? `Flat ${r.memberships[0].flat.flatNumber}`
          : "Unassigned",
        href: `/admin/residents?search=${encodeURIComponent(r.user.fullName)}`,
      })),
      complaints: complaints.map((c) => ({
        id: c.id,
        label: `${c.ticketNumber} — ${c.title}`,
        meta: c.status,
        href: `/admin/complaints`,
      })),
      invoices: invoices.map((i) => ({
        id: i.id,
        label: i.invoiceNumber,
        meta: `₹${Number(i.totalAmount)} · ${i.status}`,
        href: `/admin/payments`,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
