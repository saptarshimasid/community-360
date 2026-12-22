import { prisma } from "@/lib/db";
import { ok, fail } from "@/server/http";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return ok({
      status: "ok",
      service: "community360",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[health] db check failed:", err);
    return fail("Database unavailable", 503, "DB_UNAVAILABLE");
  }
}
