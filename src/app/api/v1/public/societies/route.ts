import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { ok, handleApiError } from "@/server/http";

export async function GET(request: NextRequest) {
  try {
    const societyId = request.nextUrl.searchParams.get("societyId");
    if (societyId) {
      const flats = await prisma.flat.findMany({
        where: { societyId, deletedAt: null, isActive: true },
        orderBy: { flatNumber: "asc" },
        select: {
          id: true,
          flatNumber: true,
          flatType: true,
          tower: { select: { name: true, code: true } },
        },
      });
      return ok({ flats });
    }

    const societies = await prisma.society.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        code: true,
        city: true,
        state: true,
      },
    });
    return ok({ societies });
  } catch (err) {
    return handleApiError(err);
  }
}
