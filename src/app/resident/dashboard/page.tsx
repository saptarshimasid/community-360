"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarDays,
  CreditCard,
  Home,
  Megaphone,
  Receipt,
  UserCheck,
  Users,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api-client";
import { formatINR, formatISTDate } from "@/lib/format";

interface ResidentDashboardData {
  society: { name: string; city: string; phone: string | null; email: string | null } | null;
  resident: {
    status: string;
    familyCount: number;
    memberships: Array<{
      id: string;
      flatNumber: string;
      towerName: string;
      membershipType: string;
      approvalStatus: string;
    }>;
  } | null;
  outstandingAmount: number;
  recentReceipts: Array<{
    id: string;
    receiptNumber: string;
    amount: number;
    issuedAt: string;
    billingMonth: string;
  }>;
  announcements: Array<{
    id: string;
    type: string;
    title: string;
    body: string;
    isPinned: boolean;
    publishedAt: string;
  }>;
  openComplaints: Array<{
    id: string;
    ticketNumber: string;
    title: string;
    status: string;
  }>;
  activeVisitors: Array<{
    id: string;
    visitorName: string;
    category: string;
    status: string;
  }>;
  upcomingBookings: Array<{
    id: string;
    amenityName: string;
    startDateTime: string;
    status: string;
  }>;
}

export default function ResidentDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["resident-dashboard"],
    queryFn: () => apiFetch<ResidentDashboardData>("/api/v1/resident/dashboard"),
  });

  const primaryFlat = data?.resident?.memberships[0];

  return (
    <div className="space-y-6">
      {/* Hero banner */}
      <div className="rounded-2xl bg-gradient-to-r from-navy-950 via-navy-900 to-navy-800 p-6 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-300 uppercase tracking-wider">
            {data?.society?.name ?? "Community360"}
          </p>
          <h1 className="mt-1 text-2xl font-bold">
            {primaryFlat
              ? `Flat ${primaryFlat.flatNumber} · ${primaryFlat.towerName}`
              : "Welcome Home"}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-300">
            {primaryFlat && (
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-medium">
                {primaryFlat.membershipType} · {primaryFlat.approvalStatus}
              </span>
            )}
            <span>{data?.resident?.familyCount ?? 0} family members registered</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/resident/visitors">
            <Button variant="accent" size="sm">
              <UserCheck className="h-4 w-4" />
              Pre-Approve Visitor
            </Button>
          </Link>
          <Link href="/resident/emergency">
            <Button variant="danger" size="sm">
              <AlertTriangle className="h-4 w-4" />
              Emergency SOS
            </Button>
          </Link>
        </div>
      </div>

      {/* Dues + Quick actions */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Outstanding Maintenance</p>
            <p className="mt-1.5 text-3xl font-bold text-navy-900">
              {isLoading ? "…" : formatINR(data?.outstandingAmount)}
            </p>
          </div>
          <Link href="/resident/payments" className="mt-4">
            <Button className="w-full" size="sm">
              <CreditCard className="h-4 w-4" />
              {data && data.outstandingAmount > 0 ? "Pay Maintenance" : "View Payment Ledger"}
            </Button>
          </Link>
        </Card>

        <Card className="p-5 md:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
            Quick Actions
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: "Family & Privacy", href: "/resident/profile", icon: Users },
              { label: "Raise Ticket", href: "/resident/complaints", icon: Wrench },
              { label: "Book Amenity", href: "/resident/amenities", icon: CalendarDays },
              { label: "Invoices", href: "/resident/invoices", icon: Receipt },
            ].map((act) => {
              const Icon = act.icon;
              return (
                <Link
                  key={act.href}
                  href={act.href}
                  className="flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-center hover:border-teal-500 hover:bg-teal-50/40 transition-colors"
                >
                  <Icon className="h-5 w-5 text-navy-900" />
                  <span className="text-xs font-medium text-navy-900">{act.label}</span>
                </Link>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Notices & Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-teal-600" />
              Latest Society Notices
            </CardTitle>
            <CardDescription>Updates from your management committee</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {(data?.announcements.length ?? 0) === 0 ? (
              <p className="text-xs text-slate-400 py-4">No active notices.</p>
            ) : (
              data?.announcements.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-slate-200/80 p-4 hover:bg-slate-50/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={a.isPinned ? "teal" : "navy"}>{a.type}</Badge>
                    <span className="text-[11px] text-slate-400">
                      {formatISTDate(a.publishedAt)}
                    </span>
                  </div>
                  <h4 className="mt-2 text-sm font-semibold text-navy-900">{a.title}</h4>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{a.body}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Recent Payment Receipts</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-slate-100">
              {(data?.recentReceipts.length ?? 0) === 0 ? (
                <p className="text-xs text-slate-400 py-3">No payment receipts yet.</p>
              ) : (
                data?.recentReceipts.map((r) => (
                  <div key={r.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-navy-900">{r.receiptNumber}</p>
                      <p className="text-slate-500">Billing {r.billingMonth}</p>
                    </div>
                    <span className="font-bold text-emerald-700">{formatINR(r.amount)}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Open Help Desk Tickets</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {(data?.openComplaints.length ?? 0) === 0 ? (
                <p className="text-xs text-slate-400 py-2">No open complaints.</p>
              ) : (
                data?.openComplaints.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-navy-900 truncate">{c.title}</span>
                    <Badge variant={statusBadgeVariant(c.status)}>{c.status}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {data?.society && (
            <Card className="p-4 bg-navy-50/50 border-navy-100">
              <p className="text-xs font-semibold text-navy-900 flex items-center gap-1.5">
                <Home className="h-3.5 w-3.5 text-teal-600" />
                Society Office Contact
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {data.society.phone ?? "—"} · {data.society.email ?? "—"}
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
