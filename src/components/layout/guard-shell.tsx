"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Car,
  Home,
  LogOut,
  Package,
  UserCheck,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { BrandLogo } from "@/components/shared/brand-logo";
import { PageTransition } from "@/components/shared/motion";
import type { ShellUser } from "@/components/layout/admin-shell";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

const GUARD_LINKS = [
  { label: "Home", href: "/guard/dashboard", icon: Home },
  { label: "Visitors", href: "/guard/visitors", icon: UserCheck },
  { label: "Deliveries", href: "/guard/deliveries", icon: Package },
  { label: "Help", href: "/guard/domestic-help", icon: Users },
  { label: "Vehicles", href: "/guard/vehicles", icon: Car },
  { label: "SOS", href: "/guard/emergency", icon: AlertTriangle },
];

export function GuardShell({
  user,
  children,
}: {
  user: ShellUser;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [online, setOnline] = useState(true);

  useEffect(() => {
    setOnline(navigator.onLine);
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  async function handleLogout() {
    await apiFetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col pb-20">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between bg-navy-950 px-4 text-white shadow-md">
        <div className="flex items-center gap-3">
          <BrandLogo href="/guard/dashboard" light />
          <span className="hidden sm:inline-block rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-teal-300">
            Gate Terminal · {user.activeSocietyCode ?? "MAIN"}
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold",
              online ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"
            )}
          >
            {online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {online ? "Online" : "Offline Queue"}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg bg-white/10 p-2 hover:bg-white/20 cursor-pointer"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 max-w-4xl w-full mx-auto">
        <PageTransition key={pathname}>{children}</PageTransition>
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-30 grid grid-cols-6 border-t border-slate-200 bg-white shadow-lg">
        {GUARD_LINKS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 px-1 py-2.5 text-[9px] sm:text-[10px] font-semibold min-w-0",
                active
                  ? "text-teal-700 bg-teal-50/70"
                  : item.href === "/guard/emergency"
                    ? "text-rose-600"
                    : "text-slate-600"
              )}
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span className="truncate max-w-full">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
