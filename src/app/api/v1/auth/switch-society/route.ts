import { NextRequest } from "next/server";
import { switchSocietySchema } from "@/lib/validators/auth";
import { requireAuth, switchActiveSociety } from "@/server/auth-guard";
import { writeAuditLog } from "@/server/audit";
import { handleApiError, ok } from "@/server/http";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const { societyId } = switchSocietySchema.parse(await request.json());
    const society = await switchActiveSociety(ctx, societyId);

    await writeAuditLog({
      societyId: society.id,
      actorId: ctx.userId,
      action: "SOCIETY_CONTEXT_SWITCHED",
      entityType: "Society",
      entityId: society.id,
    });

    return ok({ society });
  } catch (err) {
    return handleApiError(err);
  }
}
