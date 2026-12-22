import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { generateOtp, sha256 } from "@/lib/auth/crypto";
import { sendOtpSchema } from "@/lib/validators/auth";
import { checkRateLimit, getClientIp } from "@/server/rate-limit";
import { ApiError, handleApiError, ok } from "@/server/http";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const body = sendOtpSchema.parse(await request.json());

    const limit = checkRateLimit(`otp:${ip}:${body.phone}`, 5, 10 * 60_000);
    if (!limit.allowed) {
      throw new ApiError(429, "Too many OTP requests. Please wait before retrying.", "RATE_LIMITED");
    }

    const user = await prisma.user.findUnique({
      where: { phone: body.phone },
      select: { id: true, isActive: true, deletedAt: true },
    });

    if (body.purpose === "LOGIN" && (!user || !user.isActive || user.deletedAt)) {
      throw new ApiError(404, "No active account found for this mobile number.", "USER_NOT_FOUND");
    }

    const otp = generateOtp(6);
    const expiresAt = new Date(Date.now() + 5 * 60_000);

    await prisma.otpToken.create({
      data: {
        userId: user?.id ?? null,
        identifier: body.phone,
        purpose: body.purpose,
        codeHash: sha256(otp),
        expiresAt,
      },
    });

    // In production, integrate SMS gateway (MSG91/Twilio) via env-configured provider.
    const exposeDevOtp =
      process.env.NODE_ENV !== "production" &&
      process.env.ENABLE_DEV_OTP_PREVIEW !== "false";

    return ok({
      sent: true,
      expiresInSeconds: 300,
      ...(exposeDevOtp ? { devOtpPreview: otp } : {}),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
