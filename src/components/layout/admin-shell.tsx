"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CreditCard,
  FileText,
  Home,
  LayoutDashboard,
  Loader2,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Receipt,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  UserCheck,
  Users,
  Vote,
  Wallet,
  Wrench,
  X,
  Briefcase,
} from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/shared/brand-logo";
import { PageTransition } from "@/components/shared/motion";
import { apiFetch } from "@/lib/api-client";
import { cn, getInitials } from "@/lib/utils";
import { formatISTDateTime } from "@/lib/format";

export interface ShellUser {
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  isSuperAdmin: boolean;
  roles: string[];
  permissions: string[];
  activeSocietyId: string | null;
  activeSocietyName: string | null;
  activeSocietyCode: string | null;
  accessibleSocieties: Array<{ id: string; name: string; code: string; city: string }>;
}

interface NavGroup {
  label: string;
  items: Array<{ label: string; href: string; icon: typeof LayoutDashboard; phase?: number }>;
}

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
      { label: "Societies", href: "/admin/societies", icon: Building2 },
    ],
  },
  {
    label: "Properties & People",
    items: [
      { label: "Flats & Towers", href: "/admin/flats", icon: Home },
      { label: "Residents", href: "/admin/residents", icon: Users },
      { label: "Visitors & Gate", href: "/admin/visitors", icon: UserCheck },
      { label: "Staff", href: "/admin/staff", icon: Shield },
    ],
  },
  {
    label: "Finance & Billing",
    items: [
      { label: "Maintenance", href: "/admin/maintenance", icon: ClipboardList },
      { label: "Payments", href: "/admin/payments", icon: CreditCard },
      { label: "Accounting", href: "/admin/accounting", icon: Wallet },
      { label: "Expenses", href: "/admin/expenses", icon: Receipt },
      { label: "Reports", href: "/admin/reports", icon: BarChart3 },
    ],
  },
  {
    label: "Community",
    items: [
      { label: "Help Desk", href: "/admin/complaints", icon: Wrench },
      { label: "Amenities", href: "/admin/amenities", icon: CalendarDays },
      { label: "Notices", href: "/admin/announcements", icon: Megaphone },
      { label: "Polls & Surveys", href: "/admin/polls", icon: Vote },
      { label: "Meetings", href: "/admin/meetings", icon: Briefcase },
    ],
  },
  {
    label: "Operations & Governance",
    items: [
      { label: "Vendors", href: "/admin/vendors", icon: Building2 },
      { label: "Assets", href: "/admin/assets", icon: Package },
      { label: "Inventory", href: "/admin/inventory", icon: Package },
      { label: "Documents", href: "/admin/documents", icon: FileText },
      { label: "Roles & RBAC", href: "/admin/roles", icon: ShieldCheck },
      { label: "Settings", href: "/admin/settings", icon: Settings },
    ],
  },
];

interface SearchResult {
  flats: Array<{ id: string; label: string; meta: string; href: string }>;
  residents: Array<{ id: string; label: string; meta: string; href: string }>;
  complaints: Array<{ id: string; label: string; meta: string; href: string }>;
  invoices: Array<{ id: string; label: string; meta: string; href: string }>;
}

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export function AdminShell({
  user,
  children,
}: {
  user: ShellUser;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [switchingSociety, setSwitchingSociety] = useState(false);

  // Close mobile drawer and clear pending highlight AFTER route change completes,
  // so clicking a sidebar <Link> never unmounts itself before Next.js handles navigation.
  useEffect(() => {
    setMobileOpen(false);
    setPendingHref(null);
  }, [pathname]);

  const { data: notifData, refetch: refetchNotifs } = useQuery({
    queryKey: ["notifications"],
    queryFn: () =>
      apiFetch<{ notifications: NotificationItem[]; unreadCount: number }>(
        "/api/v1/notifications"
      ),
    staleTime: 20_000,
  });

  const { data: searchData } = useQuery({
    queryKey: ["global-search", searchTerm],
    queryFn: () =>
      apiFetch<SearchResult>(
        `/api/v1/search?q=${encodeURIComponent(searchTerm.trim())}`
      ),
    enabled: searchTerm.trim().length >= 2,
  });

  const breadcrumbs = pathname
    .split("/")
    .filter(Boolean)
    .map((seg, idx, arr) => ({
      label: seg.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      href: "/" + arr.slice(0, idx + 1).join("/"),
      isLast: idx === arr.length - 1,
    }));

  async function handleSocietySwitch(societyId: string) {
    if (societyId === user.activeSocietyId) return;
    setSwitchingSociety(true);
    try {
      await apiFetch("/api/v1/auth/switch-society", {
        method: "POST",
        body: JSON.stringify({ societyId }),
      });
      await queryClient.invalidateQueries();
      toast.success("Switched society workspace");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to switch society");
    } finally {
      setSwitchingSociety(false);
    }
  }

  async function handleMarkAllRead() {
    await apiFetch("/api/v1/notifications", {
      method: "PATCH",
      body: JSON.stringify({ all: true }),
    });
    await refetchNotifs();
  }

  async function handleLogout() {
    await apiFetch("/api/v1/auth/logout", { method: "POST" });
    queryClient.clear();
    router.push("/login");
    router.refresh();
  }

  const totalSearchHits =
    (searchData?.flats.length ?? 0) +
    (searchData?.residents.length ?? 0) +
    (searchData?.complaints.length ?? 0) +
    (searchData?.invoices.length ?? 0);

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-navy-950 text-slate-200">
      <div className="flex h-16 items-center justify-between px-4 border-b border-white/10">
        <BrandLogo href="/admin/dashboard" light collapsed={!isMobile && collapsed} />
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      <nav className="scrollbar-dark flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {ADMIN_NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {(!collapsed || isMobile) && (
              <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400/80">
                {group.label}
              </p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  pendingHref
                    ? pendingHref === item.href
                    : pathname === item.href ||
                      (item.href !== "/admin/dashboard" && pathname.startsWith(item.href));
                const isPending = pendingHref === item.href && pathname !== item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={true}
                      onClick={() => {
                        if (item.href !== pathname) {
                          setPendingHref(item.href);
                        } else if (isMobile) {
                          setMobileOpen(false);
                        }
                      }}
                      title={collapsed && !isMobile ? item.label : undefined}
                      className={cn(
                        "relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-sm font-medium transition-colors select-none touch-manipulation cursor-pointer",
                        active
                          ? "bg-teal-600 text-white shadow-sm"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      )}
                    >
                      {isPending ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                      ) : (
                        <Icon className="h-4 w-4 shrink-0" />
                      )}
                      {(!collapsed || isMobile) && (
                        <>
                          <span className="truncate flex-1">{item.label}</span>
                          {item.phase && (
                            <span className="text-[10px] rounded px-1.5 py-0.5 bg-white/10 text-slate-300">
                              P{item.phase}
                            </span>
                          )}
                        </>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        {(!collapsed || isMobile) && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-2 text-xs">
            <Link href="/resident/dashboard" className="text-teal-300 hover:underline">
              Resident View
            </Link>
            <span className="text-white/20">|</span>
            <Link href="/guard/dashboard" className="text-slate-300 hover:text-white hover:underline">
              Guard View
            </Link>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:flex-col pointer-events-auto transition-all duration-200",
          collapsed ? "lg:w-[72px]" : "lg:w-[256px]"
        )}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-navy-950/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 w-[268px] shadow-2xl">
            {sidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main area */}
      <div
        className={cn(
          "flex flex-1 flex-col min-w-0 transition-all duration-200",
          collapsed ? "lg:pl-[72px]" : "lg:pl-[256px]"
        )}
      >
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 sm:px-6 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Society selector */}
            <div className="relative min-w-0 shrink">
              <select
                aria-label="Select society"
                value={user.activeSocietyId ?? ""}
                disabled={switchingSociety || user.accessibleSocieties.length === 0}
                onChange={(e) => handleSocietySwitch(e.target.value)}
                className="h-9 w-full max-w-[165px] sm:max-w-[240px] truncate rounded-lg border border-slate-200 bg-slate-50 pl-2.5 pr-6 text-xs sm:text-sm font-medium text-navy-900 focus:border-teal-600 focus:outline-none cursor-pointer"
              >
                {user.accessibleSocieties.map((soc) => (
                  <option key={soc.id} value={soc.id}>
                    {soc.name} ({soc.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Global search */}
            <div className="relative hidden md:block flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                placeholder="Search flats, residents, tickets, invoices..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
              {searchFocused && searchTerm.trim().length >= 2 && (
                <div className="absolute left-0 right-0 top-11 z-40 rounded-xl border border-slate-200 bg-white shadow-xl p-2 max-h-80 overflow-y-auto">
                  {totalSearchHits === 0 ? (
                    <p className="px-3 py-4 text-center text-xs text-slate-500">
                      No matching records for &ldquo;{searchTerm}&rdquo;
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {(
                        [
                          ["Flats", searchData?.flats],
                          ["Residents", searchData?.residents],
                          ["Complaints", searchData?.complaints],
                          ["Invoices", searchData?.invoices],
                        ] as const
                      ).map(
                        ([heading, items]) =>
                          items &&
                          items.length > 0 && (
                            <div key={heading}>
                              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                {heading}
                              </p>
                              {items.map((item) => (
                                <Link
                                  key={item.id}
                                  href={item.href}
                                  className="flex items-center justify-between rounded-lg px-2.5 py-2 text-xs hover:bg-slate-50"
                                >
                                  <span className="font-medium text-navy-900 truncate">
                                    {item.label}
                                  </span>
                                  <span className="text-slate-400 ml-2 shrink-0">
                                    {item.meta}
                                  </span>
                                </Link>
                              ))}
                            </div>
                          )
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4.5 w-4.5" />
                {(notifData?.unreadCount ?? 0) > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white">
                    {notifData!.unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="fixed left-4 right-4 top-[4.25rem] sm:absolute sm:left-auto sm:right-0 sm:top-11 z-40 sm:w-80 rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <p className="text-sm font-semibold text-navy-900">Notifications</p>
                    {(notifData?.unreadCount ?? 0) > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {(notifData?.notifications ?? []).length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-slate-500">
                        You are all caught up.
                      </p>
                    ) : (
                      notifData!.notifications.map((n) => (
                        <Link
                          key={n.id}
                          href={n.linkUrl || "#"}
                          onClick={() => setNotifOpen(false)}
                          className={cn(
                            "block px-4 py-3 hover:bg-slate-50",
                            !n.isRead && "bg-teal-50/40"
                          )}
                        >
                          <p className="text-xs font-semibold text-navy-900">{n.title}</p>
                          <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{n.body}</p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {formatISTDateTime(n.createdAt)}
                          </p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg pl-1.5 pr-2 py-1 hover:bg-slate-100 cursor-pointer"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white">
                  {getInitials(user.fullName)}
                </span>
                <span className="hidden sm:flex flex-col text-left leading-tight">
                  <span className="text-xs font-semibold text-navy-900 max-w-[120px] truncate">
                    {user.fullName}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {user.isSuperAdmin
                      ? "Super Admin"
                      : (user.roles[0] ?? "Member").replace(/_/g, " ")}
                  </span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400 hidden sm:block" />
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-11 z-40 w-56 rounded-xl border border-slate-200 bg-white shadow-xl p-1.5">
                  <div className="px-3 py-2 border-b border-slate-100 mb-1">
                    <p className="text-xs font-semibold text-navy-900 truncate">
                      {user.fullName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                  </div>
                  <Link
                    href="/resident/profile"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <Users className="h-3.5 w-3.5" />
                    My Profile & Privacy
                  </Link>
                  <Link
                    href="/admin/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    Society Settings
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Breadcrumbs */}
        <div className="border-b border-slate-200/60 bg-white px-4 sm:px-6 py-2 overflow-x-auto">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap">
            <Link href="/admin/dashboard" className="hover:text-navy-900">
              {user.activeSocietyName ?? "Community360"}
            </Link>
            {breadcrumbs.map((bc) => (
              <span key={bc.href} className="flex items-center gap-1.5">
                <ChevronRight className="h-3 w-3 text-slate-300" />
                {bc.isLast ? (
                  <span className="font-medium text-navy-900">{bc.label}</span>
                ) : (
                  <Link href={bc.href} className="hover:text-navy-900">
                    {bc.label}
                  </Link>
                )}
              </span>
            ))}
          </nav>
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <PageTransition key={pathname}>{children}</PageTransition>
        </main>
      </div>
    </div>
  );
}
