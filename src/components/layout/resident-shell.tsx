"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Car,
  CreditCard,
  FileText,
  Home,
  Loader2,
  LogOut,
  MessageSquare,
  Package,
  User,
  UserCheck,
  Users,
  Vote,
  Wrench,
} from "lucide-react";
import { BrandLogo } from "@/components/shared/brand-logo";
import { PageTransition } from "@/components/shared/motion";
import type { ShellUser } from "@/components/layout/admin-shell";
import { apiFetch } from "@/lib/api-client";
import { cn, getInitials } from "@/lib/utils";
import { ADMIN_PORTAL_ROLES } from "@/lib/auth/permissions";

const SIDE_LINKS = [
  { label: "Home", href: "/resident/dashboard", icon: Home },
  { label: "Visitors", href: "/resident/visitors", icon: UserCheck },
  { label: "Deliveries", href: "/resident/deliveries", icon: Package },
  { label: "Payments", href: "/resident/payments", icon: CreditCard },
  { label: "Invoices", href: "/resident/invoices", icon: FileText },
  { label: "Help Desk", href: "/resident/complaints", icon: Wrench },
  { label: "Amenities", href: "/resident/amenities", icon: CalendarDays },
  { label: "Community", href: "/resident/community", icon: MessageSquare },
  { label: "Polls", href: "/resident/polls", icon: Vote },
  { label: "Domestic Help", href: "/resident/domestic-help", icon: Users },
  { label: "Vehicles", href: "/resident/vehicles", icon: Car },
  { label: "Documents", href: "/resident/documents", icon: FileText },
  { label: "Emergency SOS", href: "/resident/emergency", icon: AlertTriangle },
  { label: "Profile", href: "/resident/profile", icon: User },
];

const BOTTOM_NAV = [
  { label: "Home", href: "/resident/dashboard", icon: Home },
  { label: "Visitors", href: "/resident/visitors", icon: UserCheck },
  { label: "Community", href: "/resident/community", icon: MessageSquare },
  { label: "Payments", href: "/resident/payments", icon: CreditCard },
  { label: "Profile", href: "/resident/profile", icon: User },
];

export function ResidentShell({
  user,
  children,
}: {
  user: ShellUser;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const canSwitchToAdmin =
    user.isSuperAdmin || user.roles.some((r) => ADMIN_PORTAL_ROLES.has(r));

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  async function handleLogout() {
    await apiFetch("/api/v1/auth/logout", { method: "POST" });
    queryClient.clear();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-canvas flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 pointer-events-auto border-r border-slate-200 bg-white">
        <div className="h-16 flex items-center px-5 border-b border-slate-100">
          <BrandLogo href="/resident/dashboard" />
        </div>
        <div className="px-4 py-3 border-b border-slate-100 bg-navy-50/50">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Active Society
          </p>
          <p className="text-xs font-semibold text-navy-900 truncate mt-0.5">
            {user.activeSocietyName ?? "Community360"}
          </p>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {SIDE_LINKS.map((item) => {
            const Icon = item.icon;
            const active = pendingHref ? pendingHref === item.href : pathname === item.href;
            const isPending = pendingHref === item.href && pathname !== item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onClick={() => {
                  if (item.href !== pathname) setPendingHref(item.href);
                }}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors select-none touch-manipulation cursor-pointer",
                  active
                    ? "bg-navy-900 text-white"
                    : item.href === "/resident/emergency"
                      ? "text-rose-600 hover:bg-rose-50"
                      : "text-slate-700 hover:bg-slate-100"
                )}
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                ) : (
                  <Icon className="h-4 w-4 shrink-0" />
                )}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-100 p-3 space-y-1">
          {canSwitchToAdmin && (
            <Link
              href="/admin/dashboard"
              className="block rounded-lg bg-teal-50 px-3 py-2 text-center text-xs font-semibold text-teal-700 hover:bg-teal-100"
            >
              Switch to Admin Console
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 lg:pl-60 pb-20 lg:pb-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 sm:px-6 backdrop-blur-sm">
          <div className="lg:hidden">
            <BrandLogo href="/resident/dashboard" />
          </div>
          <div className="hidden lg:block">
            <p className="text-xs text-slate-500">
              Welcome back, <span className="font-semibold text-navy-900">{user.fullName}</span>
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/resident/emergency"
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-rose-700"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              SOS
            </Link>
            <Link
              href="/resident/profile"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white"
              title={user.fullName}
            >
              {getInitials(user.fullName)}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          <PageTransition key={pathname}>{children}</PageTransition>
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 py-2 backdrop-blur-md lg:hidden"
      >
        {BOTTOM_NAV.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-0.5 px-2.5 py-1 text-[10px] font-medium",
                active ? "text-teal-700" : "text-slate-500"
              )}
            >
              <Icon className={cn("h-5 w-5", active && "text-teal-600")} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
