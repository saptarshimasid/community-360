import { redirect } from "next/navigation";
import { getSessionContext } from "@/server/auth-guard";
import { AdminShell } from "@/components/layout/admin-shell";
import { ADMIN_PORTAL_ROLES } from "@/lib/auth/permissions";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login?next=/admin/dashboard");

  const allowed =
    ctx.isSuperAdmin || ctx.roles.some((r) => ADMIN_PORTAL_ROLES.has(r));
  if (!allowed) {
    redirect(ctx.roles.includes("SECURITY_GUARD") ? "/guard/dashboard" : "/resident/dashboard");
  }

  return (
    <AdminShell
      user={{
        userId: ctx.userId,
        fullName: ctx.fullName,
        email: ctx.email,
        phone: ctx.phone,
        isSuperAdmin: ctx.isSuperAdmin,
        roles: ctx.roles,
        permissions: ctx.permissions,
        activeSocietyId: ctx.activeSocietyId,
        activeSocietyName: ctx.activeSocietyName,
        activeSocietyCode: ctx.activeSocietyCode,
        accessibleSocieties: ctx.accessibleSocieties,
      }}
    >
      {children}
    </AdminShell>
  );
}
