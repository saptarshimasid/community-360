import { redirect } from "next/navigation";
import { getSessionContext } from "@/server/auth-guard";
import { GuardShell } from "@/components/layout/guard-shell";
import { hasPermission } from "@/lib/auth/permissions";

export default async function GuardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login?next=/guard/dashboard");

  if (!hasPermission(ctx.permissions, "visitors:read", ctx.isSuperAdmin)) {
    redirect("/resident/dashboard");
  }

  return (
    <GuardShell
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
    </GuardShell>
  );
}
