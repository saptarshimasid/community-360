import { destroyCurrentSession, getSessionContext } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { handleApiError, ok } from "@/server/http";

export async function POST() {
  try {
    const ctx = await getSessionContext();
    await destroyCurrentSession();
    if (ctx) {
      await writeAuditLog({
        societyId: ctx.activeSocietyId,
        actorId: ctx.userId,
        action: "AUTH_LOGOUT",
        entityType: "User",
        entityId: ctx.userId,
      });
    }
    return ok({ loggedOut: true });
  } catch (err) {
    return handleApiError(err);
  }
}
