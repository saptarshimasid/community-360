import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/server/auth-guard";
import { handleApiError, ok } from "@/server/http";

export async function GET() {
  try {
    const ctx = await requireAuth();
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: ctx.userId },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
      prisma.notification.count({
        where: { userId: ctx.userId, isRead: false },
      }),
    ]);
    return ok({ notifications, unreadCount });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const body = (await request.json().catch(() => ({}))) as { id?: string; all?: boolean };

    if (body.all) {
      await prisma.notification.updateMany({
        where: { userId: ctx.userId, isRead: false },
        data: { isRead: true, readAt: new Date() },
      });
    } else if (body.id) {
      await prisma.notification.updateMany({
        where: { id: body.id, userId: ctx.userId },
        data: { isRead: true, readAt: new Date() },
      });
    }
    return ok({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
