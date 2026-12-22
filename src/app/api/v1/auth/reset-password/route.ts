import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, sha256 } from "@/lib/auth/crypto";
import { resetPasswordSchema } from "@/lib/validators/auth";
import { writeAuditLog } from "@/server/audit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function POST(request: NextRequest) {
  try {
    const body = resetPasswordSchema.parse(await request.json());
    const tokenRecord = await prisma.passwordResetToken.findFirst({
      where: {
        tokenHash: sha256(body.token),
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    if (!tokenRecord) {
      throw new ApiError(400, "Reset token is invalid or expired.", "TOKEN_INVALID");
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: tokenRecord.userId },
        data: { passwordHash: hashPassword(body.password) },
      }),
      prisma.passwordResetToken.update({
        where: { id: tokenRecord.id },
        data: { consumedAt: new Date() },
      }),
      prisma.session.deleteMany({
        where: { userId: tokenRecord.userId },
      }),
    ]);

    await writeAuditLog({
      actorId: tokenRecord.userId,
      action: "AUTH_PASSWORD_RESET_COMPLETED",
      entityType: "User",
      entityId: tokenRecord.userId,
    });

    return ok({ reset: true, message: "Password updated successfully. Please sign in." });
  } catch (err) {
    return handleApiError(err);
  }
}
