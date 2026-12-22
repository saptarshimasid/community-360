import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/crypto";
import { resolveHomeRoute } from "@/lib/auth/permissions";
import { loginSchema } from "@/lib/validators/auth";
import { createSessionForUser } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { checkRateLimit, getClientIp } from "@/server/rate-limit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`login:${ip}`, 15, 60_000);
    if (!limit.allowed) {
      throw new ApiError(429, "Too many login attempts. Try again in a minute.", "RATE_LIMITED");
    }

    const body = loginSchema.parse(await request.json());
    const normalized = body.identifier.trim();
    const phoneCandidate = normalized.replace(/[\s\-()]/g, "");
    const indianPhone = /^(\+91)?[6-9]\d{9}$/.test(phoneCandidate)
      ? phoneCandidate.startsWith("+91")
        ? phoneCandidate
        : `+91${phoneCandidate}`
      : null;

    const user = await prisma.user.findFirst({
      where: indianPhone
        ? { phone: indianPhone, deletedAt: null }
        : { email: normalized.toLowerCase(), deletedAt: null },
    });

    if (!user || !user.passwordHash || !verifyPassword(body.password, user.passwordHash)) {
      throw new ApiError(401, "Invalid credentials. Please check your email/mobile and password.", "INVALID_CREDENTIALS");
    }

    if (!user.isActive) {
      throw new ApiError(403, "Your account has been deactivated. Contact your society admin.", "ACCOUNT_DEACTIVATED");
    }

    const { activeSocietyId, roles } = await createSessionForUser({
      userId: user.id,
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
    });

    await writeAuditLog({
      societyId: activeSocietyId,
      actorId: user.id,
      action: "AUTH_LOGIN_PASSWORD",
      entityType: "User",
      entityId: user.id,
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
    });

    return ok({
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        isSuperAdmin: user.isSuperAdmin,
        roles,
        activeSocietyId,
      },
      redirectTo: resolveHomeRoute(roles, user.isSuperAdmin),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
