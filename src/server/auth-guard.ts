import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
} from "@/lib/auth/jwt";
import { generateSecureToken, sha256 } from "@/lib/auth/crypto";
import { hasPermission, type PermissionKey } from "@/lib/auth/permissions";
import { ApiError } from "@/server/http";

export interface AuthenticatedContext {
  sessionId: string;
  userId: string;
  email: string;
  phone: string;
  fullName: string;
  avatarUrl: string | null;
  preferredLang: string;
  isSuperAdmin: boolean;
  activeSocietyId: string | null;
  activeSocietyName: string | null;
  activeSocietyCode: string | null;
  roles: string[];
  permissions: string[];
  accessibleSocieties: Array<{ id: string; name: string; code: string; city: string }>;
}

const TTL_DAYS = Number(process.env.AUTH_SESSION_TTL_DAYS || 7);

export async function createSessionForUser(params: {
  userId: string;
  preferredSocietyId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    include: {
      userRoles: {
        include: {
          role: true,
          society: { select: { id: true, name: true, code: true, isActive: true } },
        },
      },
      resident: { select: { societyId: true } },
      staffProfile: { select: { societyId: true } },
    },
  });

  if (!user || !user.isActive || user.deletedAt) {
    throw new ApiError(403, "Account is inactive or unavailable.", "ACCOUNT_INACTIVE");
  }

  let activeSocietyId = params.preferredSocietyId ?? null;
  if (!activeSocietyId) {
    if (user.isSuperAdmin) {
      const firstSociety = await prisma.society.findFirst({
        where: { isActive: true, deletedAt: null },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      activeSocietyId = firstSociety?.id ?? null;
    } else {
      activeSocietyId =
        user.userRoles.find((ur) => ur.societyId)?.societyId ??
        user.resident?.societyId ??
        user.staffProfile?.societyId ??
        null;
    }
  }

  const rawToken = generateSecureToken(32);
  const tokenHash = sha256(rawToken);
  const expiresAt = new Date(Date.now() + TTL_DAYS * 24 * 60 * 60 * 1000);

  const session = await prisma.session.create({
    data: {
      userId: user.id,
      activeSocietyId,
      tokenHash,
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
      expiresAt,
    },
  });

  const scopedRoles = user.userRoles
    .filter((ur) => !ur.societyId || ur.societyId === activeSocietyId)
    .map((ur) => ur.role.key);

  const jwt = await signSessionToken(
    {
      sid: session.id,
      uid: user.id,
      roles: Array.from(new Set(scopedRoles)),
      isSuperAdmin: user.isSuperAdmin,
      activeSocietyId,
    },
    TTL_DAYS
  );

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, jwt, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  return { session, activeSocietyId, roles: Array.from(new Set(scopedRoles)) };
}

export async function getSessionContext(): Promise<AuthenticatedContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const session = await prisma.session.findUnique({
    where: { id: payload.sid },
    include: {
      user: {
        include: {
          userRoles: {
            include: {
              role: {
                include: {
                  permissions: {
                    include: { permission: true },
                  },
                },
              },
              society: {
                select: { id: true, name: true, code: true, city: true, isActive: true },
              },
            },
          },
          resident: { select: { societyId: true } },
          staffProfile: { select: { societyId: true } },
        },
      },
    },
  });

  if (
    !session ||
    session.expiresAt < new Date() ||
    !session.user.isActive ||
    session.user.deletedAt
  ) {
    return null;
  }

  let accessibleSocieties: Array<{ id: string; name: string; code: string; city: string }>;
  if (session.user.isSuperAdmin) {
    accessibleSocieties = await prisma.society.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true, code: true, city: true },
    });
  } else {
    const map = new Map<string, { id: string; name: string; code: string; city: string }>();
    for (const ur of session.user.userRoles) {
      if (ur.society && ur.society.isActive) {
        map.set(ur.society.id, {
          id: ur.society.id,
          name: ur.society.name,
          code: ur.society.code,
          city: ur.society.city,
        });
      }
    }
    if (map.size === 0 && (session.user.resident?.societyId || session.user.staffProfile?.societyId)) {
      const sid = session.user.resident?.societyId ?? session.user.staffProfile?.societyId;
      if (sid) {
        const soc = await prisma.society.findUnique({
          where: { id: sid },
          select: { id: true, name: true, code: true, city: true },
        });
        if (soc) map.set(soc.id, soc);
      }
    }
    accessibleSocieties = Array.from(map.values());
  }

  let activeSocietyId = session.activeSocietyId;
  if (
    activeSocietyId &&
    !session.user.isSuperAdmin &&
    !accessibleSocieties.some((s) => s.id === activeSocietyId)
  ) {
    activeSocietyId = accessibleSocieties[0]?.id ?? null;
  }
  if (!activeSocietyId) {
    activeSocietyId = accessibleSocieties[0]?.id ?? null;
  }

  const activeSociety = accessibleSocieties.find((s) => s.id === activeSocietyId) ?? null;

  const relevantUserRoles = session.user.userRoles.filter(
    (ur) => !ur.societyId || ur.societyId === activeSocietyId
  );

  const roles = Array.from(new Set(relevantUserRoles.map((ur) => ur.role.key)));
  const permissionsSet = new Set<string>();
  for (const ur of relevantUserRoles) {
    for (const rp of ur.role.permissions) {
      permissionsSet.add(rp.permission.key);
    }
  }

  return {
    sessionId: session.id,
    userId: session.user.id,
    email: session.user.email,
    phone: session.user.phone,
    fullName: session.user.fullName,
    avatarUrl: session.user.avatarUrl,
    preferredLang: session.user.preferredLang,
    isSuperAdmin: session.user.isSuperAdmin,
    activeSocietyId,
    activeSocietyName: activeSociety?.name ?? null,
    activeSocietyCode: activeSociety?.code ?? null,
    roles,
    permissions: Array.from(permissionsSet),
    accessibleSocieties,
  };
}

export async function requireAuth(): Promise<AuthenticatedContext> {
  const ctx = await getSessionContext();
  if (!ctx) {
    throw new ApiError(401, "Authentication required. Please sign in.", "UNAUTHORIZED");
  }
  return ctx;
}

export async function requirePermission(
  permission: PermissionKey
): Promise<AuthenticatedContext> {
  const ctx = await requireAuth();
  if (!hasPermission(ctx.permissions, permission, ctx.isSuperAdmin)) {
    throw new ApiError(
      403,
      `Forbidden: missing required permission (${permission}).`,
      "FORBIDDEN"
    );
  }
  return ctx;
}

export function requireSocietyId(ctx: AuthenticatedContext): string {
  if (!ctx.activeSocietyId) {
    throw new ApiError(
      400,
      "No active society selected for this session.",
      "SOCIETY_REQUIRED"
    );
  }
  return ctx.activeSocietyId;
}

export function assertSocietyAccess(
  ctx: AuthenticatedContext,
  targetSocietyId: string
): void {
  if (ctx.isSuperAdmin) return;
  if (!ctx.accessibleSocieties.some((s) => s.id === targetSocietyId)) {
    throw new ApiError(
      403,
      "Access denied: you do not belong to the requested society.",
      "CROSS_SOCIETY_FORBIDDEN"
    );
  }
}

export async function switchActiveSociety(
  ctx: AuthenticatedContext,
  societyId: string
) {
  assertSocietyAccess(ctx, societyId);
  const society = await prisma.society.findFirst({
    where: { id: societyId, isActive: true, deletedAt: null },
    select: { id: true, name: true, code: true },
  });
  if (!society) {
    throw new ApiError(404, "Society not found or inactive.", "NOT_FOUND");
  }

  await prisma.session.update({
    where: { id: ctx.sessionId },
    data: { activeSocietyId: society.id },
  });

  const freshUserRoles = await prisma.userRole.findMany({
    where: {
      userId: ctx.userId,
      OR: [{ societyId: null }, { societyId: society.id }],
    },
    include: { role: true },
  });
  const roles = Array.from(new Set(freshUserRoles.map((ur) => ur.role.key)));

  const jwt = await signSessionToken(
    {
      sid: ctx.sessionId,
      uid: ctx.userId,
      roles,
      isSuperAdmin: ctx.isSuperAdmin,
      activeSocietyId: society.id,
    },
    TTL_DAYS
  );

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, jwt, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(Date.now() + TTL_DAYS * 24 * 60 * 60 * 1000),
  });

  return society;
}

export async function destroyCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const payload = await verifySessionToken(token);
    if (payload?.sid) {
      await prisma.session.deleteMany({ where: { id: payload.sid } });
    }
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}
