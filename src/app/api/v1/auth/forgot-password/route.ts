import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { generateSecureToken, sha256 } from "@/lib/auth/crypto";
import { forgotPasswordSchema } from "@/lib/validators/auth";
import { writeAuditLog } from "@/server/audit";
import { checkRateLimit, getClientIp } from "@/server/rate-limit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`forgot:${ip}`, 5, 10 * 60_000);
    if (!limit.allowed) {
      throw new ApiError(429, "Too many reset requests. Please try later.", "RATE_LIMITED");
    }

    const { identifier } = forgotPasswordSchema.parse(await request.json());
    const cleaned = identifier.trim();
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: cleaned.toLowerCase() }, { phone: cleaned }],
        deletedAt: null,
        isActive: true,
      },
      select: { id: true, email: true },
    });

    // Always return generic response to prevent account enumeration
    let devResetToken: string | undefined;
    if (user) {
      const rawToken = generateSecureToken(24);
      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: sha256(rawToken),
          expiresAt: new Date(Date.now() + 30 * 60_000),
        },
      });
      await writeAuditLog({
        actorId: user.id,
        action: "AUTH_PASSWORD_RESET_REQUESTED",
        entityType: "User",
        entityId: user.id,
        ipAddress: ip,
      });
      if (process.env.NODE_ENV !== "production" && process.env.ENABLE_DEV_OTP_PREVIEW !== "false") {
        devResetToken = rawToken;
      }
    }

    return ok({
      message: "If an account matches those details, password reset instructions have been issued.",
      ...(devResetToken ? { devResetToken } : {}),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
