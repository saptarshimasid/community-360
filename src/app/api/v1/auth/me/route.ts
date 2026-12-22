import { getSessionContext } from "@/server/auth-guard";
import { fail, handleApiError, ok } from "@/server/http";

export async function GET() {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return fail("Unauthenticated", 401, "UNAUTHORIZED");
    return ok({
      user: {
        id: ctx.userId,
        fullName: ctx.fullName,
        email: ctx.email,
        phone: ctx.phone,
        avatarUrl: ctx.avatarUrl,
        preferredLang: ctx.preferredLang,
        isSuperAdmin: ctx.isSuperAdmin,
        roles: ctx.roles,
        permissions: ctx.permissions,
        activeSocietyId: ctx.activeSocietyId,
        activeSocietyName: ctx.activeSocietyName,
        activeSocietyCode: ctx.activeSocietyCode,
        accessibleSocieties: ctx.accessibleSocieties,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
