import { redirect } from "next/navigation";
import { getSessionContext } from "@/server/auth-guard";
import { ResidentShell } from "@/components/layout/resident-shell";

export default async function ResidentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login?next=/resident/dashboard");

  return (
    <ResidentShell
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
    </ResidentShell>
  );
}
