import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { safeCompare, sha256 } from "@/lib/auth/crypto";
import { resolveHomeRoute } from "@/lib/auth/permissions";
import { verifyOtpSchema } from "@/lib/validators/auth";
import { createSessionForUser } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { checkRateLimit, getClientIp } from "@/server/rate-limit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`otp-verify:${ip}`, 15, 60_000);
    if (!limit.allowed) {
      throw new ApiError(429, "Too many verification attempts.", "RATE_LIMITED");
    }

    const body = verifyOtpSchema.parse(await request.json());

    const token = await prisma.otpToken.findFirst({
      where: {
        identifier: body.phone,
        purpose: body.purpose,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!token) {
      throw new ApiError(400, "OTP expired or not found. Request a new code.", "OTP_INVALID");
    }
    if (token.attempts >= token.maxAttempts) {
      throw new ApiError(429, "Maximum OTP attempts exceeded. Request a new code.", "OTP_LOCKED");
    }

    const matches = safeCompare(sha256(body.otp), token.codeHash);
    if (!matches) {
      await prisma.otpToken.update({
        where: { id: token.id },
        data: { attempts: { increment: 1 } },
      });
      throw new ApiError(401, "Invalid OTP code.", "OTP_MISMATCH");
    }

    await prisma.otpToken.update({
      where: { id: token.id },
      data: { consumedAt: new Date() },
    });

    const user = await prisma.user.findUnique({ where: { phone: body.phone } });
    if (!user || !user.isActive || user.deletedAt) {
      throw new ApiError(404, "No active account found for this mobile number.", "USER_NOT_FOUND");
    }

    if (!user.isPhoneVerified) {
      await prisma.user.update({
        where: { id: user.id },
        data: { isPhoneVerified: true },
      });
    }

    const { activeSocietyId, roles } = await createSessionForUser({
      userId: user.id,
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
    });

    await writeAuditLog({
      societyId: activeSocietyId,
      actorId: user.id,
      action: "AUTH_LOGIN_OTP",
      entityType: "User",
      entityId: user.id,
      ipAddress: ip,
    });

    return ok({
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        roles,
        activeSocietyId,
      },
      redirectTo: resolveHomeRoute(roles, user.isSuperAdmin),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
