import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "c360_session";

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SESSION_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SESSION_SECRET must be set to a strong secret in production.");
    }
    return new TextEncoder().encode("dev-only-community360-insecure-fallback-secret-change-me");
  }
  return new TextEncoder().encode(secret);
}

export interface SessionTokenPayload {
  sid: string;
  uid: string;
  roles: string[];
  isSuperAdmin: boolean;
  activeSocietyId: string | null;
}

export async function signSessionToken(
  payload: SessionTokenPayload,
  ttlDays = Number(process.env.AUTH_SESSION_TTL_DAYS || 7)
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${ttlDays}d`)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });
    if (typeof payload.sid !== "string" || typeof payload.uid !== "string") {
      return null;
    }
    return {
      sid: payload.sid,
      uid: payload.uid,
      roles: Array.isArray(payload.roles) ? payload.roles.map(String) : [],
      isSuperAdmin: Boolean(payload.isSuperAdmin),
      activeSocietyId:
        typeof payload.activeSocietyId === "string" ? payload.activeSocietyId : null,
    };
  } catch {
    return null;
  }
}
