"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Car,
  LogIn,
  Package,
  PackageCheck,
  QrCode,
  UserCheck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api-client";
import { formatISTDateTime } from "@/lib/format";

interface GuardDashboardData {
  society: { name: string; code: string } | null;
  stats: {
    insideCount: number;
    pendingApprovals: number;
    uncollectedDeliveries: number;
    totalFlats: number;
  };
  activeVisitors: Array<{
    id: string;
    visitorName: string;
    category: string;
    flatNumber: string;
    vehicleNumber: string | null;
    checkedInAt: string | null;
  }>;
}

const BIG_ACTIONS = [
  { label: "New Visitor", href: "/guard/visitors", icon: LogIn, color: "bg-navy-900 text-white" },
  { label: "Expected / QR", href: "/guard/visitors", icon: QrCode, color: "bg-teal-600 text-white" },
  { label: "Delivery Entry", href: "/guard/deliveries", icon: Package, color: "bg-sky-700 text-white" },
  { label: "Parcel Pickup", href: "/guard/deliveries", icon: PackageCheck, color: "bg-emerald-700 text-white" },
  { label: "Domestic Help", href: "/guard/domestic-help", icon: Users, color: "bg-indigo-700 text-white" },
  { label: "Vehicle Log", href: "/guard/vehicles", icon: Car, color: "bg-slate-800 text-white" },
];

export default function GuardDashboardPage() {
  const { data } = useQuery({
    queryKey: ["guard-dashboard"],
    queryFn: () => apiFetch<GuardDashboardData>("/api/v1/guard/dashboard"),
  });

  return (
    <div className="space-y-5">
      {/* Live counters */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white p-4 text-center shadow-xs border border-slate-200">
          <p className="text-3xl font-bold text-navy-900">{data?.stats.insideCount ?? 0}</p>
          <p className="text-xs font-medium text-slate-500 mt-0.5">Inside Now</p>
        </div>
        <div className="rounded-2xl bg-white p-4 text-center shadow-xs border border-slate-200">
          <p className="text-3xl font-bold text-amber-600">{data?.stats.pendingApprovals ?? 0}</p>
          <p className="text-xs font-medium text-slate-500 mt-0.5">Pending</p>
        </div>
        <div className="rounded-2xl bg-white p-4 text-center shadow-xs border border-slate-200">
          <p className="text-3xl font-bold text-teal-700">{data?.stats.uncollectedDeliveries ?? 0}</p>
          <p className="text-xs font-medium text-slate-500 mt-0.5">Parcels</p>
        </div>
      </div>

      {/* Large touch buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {BIG_ACTIONS.map((a) => {
          const Icon = a.icon;
          return (
            <Link
              key={a.label}
              href={a.href}
              className={`${a.color} flex flex-col items-center justify-center gap-2.5 rounded-2xl p-6 shadow-sm active:scale-[0.97] transition-transform`}
            >
              <Icon className="h-8 w-8" />
              <span className="text-sm font-bold tracking-wide">{a.label}</span>
            </Link>
          );
        })}
      </div>

      <Link
        href="/guard/emergency"
        className="flex items-center justify-center gap-3 rounded-2xl bg-rose-600 p-4 text-white font-bold shadow-md hover:bg-rose-700"
      >
        <AlertTriangle className="h-6 w-6" />
        TRIGGER EMERGENCY ALERT
      </Link>

      {/* Currently inside */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-teal-600" />
            Visitors Currently Inside
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {(data?.activeVisitors.length ?? 0) === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">No active visitors inside.</p>
          ) : (
            data?.activeVisitors.map((v) => (
              <div key={v.id} className="py-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-navy-900">{v.visitorName}</p>
                  <p className="text-xs text-slate-500">
                    {v.category.replace(/_/g, " ")}
                    {v.vehicleNumber ? ` · ${v.vehicleNumber}` : ""} ·{" "}
                    {formatISTDateTime(v.checkedInAt)}
                  </p>
                </div>
                <Badge variant="navy">{v.flatNumber}</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
