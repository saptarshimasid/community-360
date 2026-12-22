"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  Clock,
  CreditCard,
  Home,
  Receipt,
  UserCheck,
  Users,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatCard } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatINR, formatISTDateTime } from "@/lib/format";

interface DashboardResponse {
  range: { preset: string; label: string };
  summary: {
    totalFlats: number;
    occupiedFlats: number;
    vacantFlats: number;
    occupancyRate: number;
    totalResidents: number;
    ownersCount: number;
    tenantsCount: number;
    pendingApprovals: number;
    openComplaints: number;
    visitorsInside: number;
    upcomingBookings: number;
    billed: number;
    collected: number;
    pendingTotal: number;
    overdueTotal: number;
    collectionPercent: number;
    totalExpenses: number;
    netBalance: number;
  };
  charts: {
    financialTrend: Array<{
      month: string;
      label: string;
      billed: number;
      collected: number;
      expenses: number;
    }>;
    expenseCategories: Array<{ category: string; amount: number }>;
    complaintStatuses: Array<{ status: string; count: number }>;
    towersOccupancy: Array<{
      name: string;
      code: string;
      total: number;
      occupied: number;
      vacant: number;
    }>;
  };
  recentAuditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    actorName: string;
    createdAt: string;
  }>;
  pendingRegistrations: Array<{
    id: string;
    fullName: string;
    email: string;
    flatNumber: string;
    towerName: string;
    membershipType: string;
    createdAt: string;
  }>;
}

const PIE_COLORS = ["#0b2545", "#0d9488", "#1d4980", "#14b8a6", "#f59e0b", "#64748b"];

const DATE_PRESETS = [
  { key: "today", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
  { key: "prev_month", label: "Prev Month" },
  { key: "year", label: "This Year" },
];

export default function AdminDashboardPage() {
  const [range, setRange] = useState("month");
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-dashboard", range],
    queryFn: () =>
      apiFetch<DashboardResponse>(`/api/v1/admin/dashboard?range=${range}`),
  });

  async function quickDecide(membershipId: string, decision: "APPROVED" | "REJECTED") {
    try {
      await apiFetch(`/api/v1/admin/residents/approvals/${membershipId}`, {
        method: "PATCH",
        body: JSON.stringify({ decision }),
      });
      toast.success(
        decision === "APPROVED" ? "Resident approved & notified" : "Request rejected"
      );
      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-residents"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    }
  }

  if (error) {
    return (
      <Card className="p-8 text-center">
        <AlertCircle className="h-8 w-8 text-rose-500 mx-auto" />
        <h2 className="mt-3 text-base font-semibold text-navy-900">
          Could not load dashboard metrics
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          {error instanceof Error ? error.message : "Ensure PostgreSQL is running and seeded."}
        </p>
      </Card>
    );
  }

  const s = data?.summary;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            Society Overview
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Live occupancy, maintenance collections, approvals, and operational metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          {DATE_PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setRange(p.key)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                range === p.key
                  ? "bg-navy-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Flats"
          value={isLoading ? "…" : s?.totalFlats ?? 0}
          trend={s ? `${s.occupancyRate}%` : undefined}
          subtext={s ? `${s.occupiedFlats} occupied · ${s.vacantFlats} vacant` : ""}
          icon={Home}
          accent="navy"
        />
        <StatCard
          label="Active Residents"
          value={isLoading ? "…" : s?.totalResidents ?? 0}
          subtext={s ? `${s.ownersCount} owners · ${s.tenantsCount} tenants` : ""}
          icon={Users}
          accent="teal"
        />
        <StatCard
          label="Maintenance Collected"
          value={isLoading ? "…" : formatINR(s?.collected)}
          trend={s ? `${s.collectionPercent}%` : undefined}
          subtext={s ? `of ${formatINR(s.billed)} billed` : ""}
          icon={CreditCard}
          accent="emerald"
        />
        <StatCard
          label="Pending Approvals"
          value={isLoading ? "…" : s?.pendingApprovals ?? 0}
          subtext={s ? `Overdue dues: ${formatINR(s.overdueTotal)}` : ""}
          icon={Clock}
          accent={s && s.pendingApprovals > 0 ? "amber" : "navy"}
        />
      </div>

      {/* Secondary KPI strip */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={`Expenses (${data?.range.label ?? "Month"})`}
          value={isLoading ? "…" : formatINR(s?.totalExpenses)}
          icon={Receipt}
          accent="rose"
        />
        <StatCard
          label="Net Operating Balance"
          value={isLoading ? "…" : formatINR(s?.netBalance)}
          icon={Wallet}
          accent="navy"
        />
        <StatCard
          label="Open Complaints"
          value={isLoading ? "…" : s?.openComplaints ?? 0}
          icon={Wrench}
          accent="amber"
        />
        <StatCard
          label="Visitors Inside"
          value={isLoading ? "…" : s?.visitorsInside ?? 0}
          subtext={s ? `${s.upcomingBookings} upcoming bookings` : ""}
          icon={UserCheck}
          accent="teal"
        />
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>Maintenance Collection vs Expenses</CardTitle>
            <CardDescription>
              Monthly billing, verified collections, and approved society expenses (INR ₹)
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            {data && data.charts.financialTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.financialTrend} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(value: number) => formatINR(value)}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="collected" name="Collected" fill="#0d9488" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#0b2545" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No financial records yet for this society.
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Expense Categories</CardTitle>
            <CardDescription>Approved & paid spend breakdown</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            {data && data.charts.expenseCategories.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.charts.expenseCategories}
                    dataKey="amount"
                    nameKey="category"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {data.charts.expenseCategories.map((entry, idx) => (
                      <Cell key={entry.category} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => formatINR(value)} />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No expenses recorded yet.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Approvals + Tower Occupancy + Audit Feed */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Pending approvals queue */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex-row items-start justify-between gap-2">
            <div>
              <CardTitle>Pending Resident Approvals</CardTitle>
              <CardDescription>Review onboarding requests</CardDescription>
            </div>
            <Link
              href="/admin/residents?tab=approvals"
              className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1 shrink-0"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {data && data.pendingRegistrations.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {data.pendingRegistrations.map((reg) => (
                  <div key={reg.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-navy-900 truncate">
                        {reg.fullName}
                      </p>
                      <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                        <Badge variant="navy">{reg.flatNumber}</Badge>
                        <span>{reg.membershipType}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="accent"
                        onClick={() => quickDecide(reg.id, "APPROVED")}
                        title="Approve"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => quickDecide(reg.id, "REJECTED")}
                        title="Reject"
                      >
                        <X className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-slate-500">
                All resident registrations are reviewed.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Tower occupancy */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Tower Occupancy</CardTitle>
            <CardDescription>Units per block</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data && data.charts.towersOccupancy.length > 0 ? (
              data.charts.towersOccupancy.map((t) => {
                const pct = t.total > 0 ? Math.round((t.occupied / t.total) * 100) : 0;
                return (
                  <div key={t.code} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-navy-900 flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-teal-600" />
                        {t.name}
                      </span>
                      <span className="text-slate-500">
                        {t.occupied}/{t.total}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-teal-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="py-4 text-xs text-slate-400">No towers configured.</p>
            )}
            <Link href="/admin/flats" className="block pt-2">
              <Button variant="outline" size="sm" className="w-full">
                Manage Flats & Towers
              </Button>
            </Link>
          </CardContent>
        </Card>

        {/* Audit activity feed */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Recent Audit Trail</CardTitle>
            <CardDescription>Append-only governance log</CardDescription>
          </CardHeader>
          <CardContent>
            {data && data.recentAuditLogs.length > 0 ? (
              <div className="space-y-3">
                {data.recentAuditLogs.map((log) => (
                  <div key={log.id} className="flex items-start gap-2.5 text-xs">
                    <CalendarDays className="h-3.5 w-3.5 text-teal-600 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-medium text-navy-900 truncate">
                        {log.action.replace(/_/g, " ")}
                      </p>
                      <p className="text-slate-500">
                        {log.actorName} · {formatISTDateTime(log.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-slate-400">No recent audit events.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
