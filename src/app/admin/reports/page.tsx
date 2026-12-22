"use client";

import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, Download, TrendingUp, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatINR } from "@/lib/format";

interface ReportsResponse {
  totals: {
    billed: number;
    collected: number;
    pending: number;
    expenses: number;
    surplus: number;
    collectionRate: number;
  };
  paymentModes: Array<{ mode: string; amount: number }>;
  expenseCategories: Array<{ category: string; amount: number }>;
  outstandingFlats: Array<{
    invoiceNumber: string;
    flatNumber: string;
    billingMonth: string;
    balance: number;
    status: string;
  }>;
}

const COLORS = ["#0b2545", "#0d9488", "#14b8a6", "#1d4980", "#f59e0b", "#64748b"];

export default function AdminReportsPage() {
  const { data } = useQuery({
    queryKey: ["admin-reports"],
    queryFn: () => apiFetch<ReportsResponse>("/api/v1/admin/reports"),
  });

  const t = data?.totals;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Financial Reports</h1>
          <p className="text-sm text-slate-500">
            Live income, expenditure, payment mode mix, and CSV exports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/api/v1/admin/reports?export=dues">
            <Button variant="outline"><Download className="h-4 w-4" /> Dues CSV</Button>
          </a>
          <a href="/api/v1/admin/reports?export=expenses">
            <Button variant="outline"><Download className="h-4 w-4" /> Expenses CSV</Button>
          </a>
        </div>
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Billed" value={formatINR(t?.billed)} icon={BarChart3} accent="navy" />
        <StatCard label="Total Collected" value={formatINR(t?.collected)} trend={t ? `${t.collectionRate}%` : undefined} icon={TrendingUp} accent="emerald" />
        <StatCard label="Pending Dues" value={formatINR(t?.pending)} icon={Wallet} accent="amber" />
        <StatCard label="Operating Surplus" value={formatINR(t?.surplus)} icon={Wallet} accent="teal" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Payment Mode Distribution</CardTitle>
            <CardDescription>Verified collections by channel</CardDescription>
          </CardHeader>
          <CardContent className="h-[280px]">
            {(data?.paymentModes.length ?? 0) > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data!.paymentModes} dataKey="amount" nameKey="mode" innerRadius={50} outerRadius={80} paddingAngle={3}>
                    {data!.paymentModes.map((m, i) => <Cell key={m.mode} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatINR(v)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : <div className="flex h-full items-center justify-center text-xs text-slate-400">No verified payments yet.</div>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Expenses by Category</CardTitle>
            <CardDescription>Approved and paid spend</CardDescription>
          </CardHeader>
          <CardContent className="h-[280px]">
            {(data?.expenseCategories.length ?? 0) > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data!.expenseCategories}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v: number) => formatINR(v)} />
                  <Bar dataKey="amount" fill="#0b2545" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <div className="flex h-full items-center justify-center text-xs text-slate-400">No expenses yet.</div>}
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader><CardTitle>Outstanding Dues Breakdown</CardTitle></CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-y border-slate-200">
              <tr>
                <th className="px-5 py-3 text-left font-semibold">Flat</th>
                <th className="px-5 py-3 text-left font-semibold">Invoice</th>
                <th className="px-5 py-3 text-left font-semibold">Month</th>
                <th className="px-5 py-3 text-right font-semibold">Balance</th>
                <th className="px-5 py-3 text-left font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.outstandingFlats.length ?? 0) === 0 ? (
                <tr><td colSpan={5} className="px-5 py-6 text-center text-xs text-slate-500">All invoices are settled!</td></tr>
              ) : (
                data?.outstandingFlats.map((row) => (
                  <tr key={row.invoiceNumber}>
                    <td className="px-5 py-3"><Badge variant="navy">{row.flatNumber}</Badge></td>
                    <td className="px-5 py-3 font-mono text-xs">{row.invoiceNumber}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{row.billingMonth}</td>
                    <td className="px-5 py-3 text-right font-semibold text-rose-600">{formatINR(row.balance)}</td>
                    <td className="px-5 py-3"><Badge variant={statusBadgeVariant(row.status)}>{row.status}</Badge></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
