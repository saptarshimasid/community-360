import { NextRequest } from "next/server";
import { requirePermission, requireSocietyId } from "@/server/auth-guard";
import {
  getAdminDashboardMetrics,
  type DateRangePreset,
} from "@/server/services/dashboard";
import { handleApiError, ok } from "@/server/http";

const VALID_PRESETS = new Set<DateRangePreset>([
  "today",
  "week",
  "month",
  "prev_month",
  "year",
]);

export async function GET(request: NextRequest) {
  try {
    const ctx = await requirePermission("societies:read");
    const societyId = requireSocietyId(ctx);
    const rawRange = request.nextUrl.searchParams.get("range") as DateRangePreset | null;
    const preset: DateRangePreset =
      rawRange && VALID_PRESETS.has(rawRange) ? rawRange : "month";

    const metrics = await getAdminDashboardMetrics(societyId, preset);
    return ok(metrics);
  } catch (err) {
    return handleApiError(err);
  }
}
