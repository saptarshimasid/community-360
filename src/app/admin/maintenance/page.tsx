"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ClipboardList, Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatINR, formatISTDate } from "@/lib/format";

interface MaintenanceResponse {
  flatCount: number;
  rules: Array<{
    id: string;
    name: string;
    chargeType: string;
    calcMethod: string;
    amount: number;
    ratePerSqFt: number | null;
    frequency: string;
    isActive: boolean;
  }>;
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    billingMonth: string;
    flatNumber: string;
    dueDate: string;
    totalAmount: number;
    paidAmount: number;
    status: string;
  }>;
}

export default function AdminMaintenancePage() {
  const qc = useQueryClient();
  const [ruleModal, setRuleModal] = useState(false);
  const [genModal, setGenModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [ruleForm, setRuleForm] = useState({
    name: "",
    chargeType: "MAINTENANCE",
    calcMethod: "FIXED",
    amount: "4500",
    ratePerSqFt: "3.5",
    frequency: "MONTHLY",
  });

  const nextMonth = new Date();
  const defaultBillingMonth = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 2 > 12 ? 1 : nextMonth.getMonth() + 2).padStart(2, "0")}`;
  const [genForm, setGenForm] = useState({
    billingMonth: defaultBillingMonth,
    dueDay: "10",
    flatAmountFallback: "4500",
  });

  const { data, isLoading } = useQuery({
    queryKey: ["admin-maintenance"],
    queryFn: () => apiFetch<MaintenanceResponse>("/api/v1/admin/maintenance"),
  });

  async function handleAddRule(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/maintenance", {
        method: "POST",
        body: JSON.stringify({ kind: "RULE", ...ruleForm }),
      });
      toast.success("Maintenance billing rule created");
      setRuleModal(false);
      await qc.invalidateQueries({ queryKey: ["admin-maintenance"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save rule");
    } finally {
      setSaving(false);
    }
  }

  async function handleGenerateBatch(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ generated: number; billingMonth: string }>("/api/v1/admin/maintenance", {
        method: "POST",
        body: JSON.stringify({ kind: "GENERATE_INVOICES", ...genForm }),
      });
      toast.success(`Generated ${res.generated} invoices for ${res.billingMonth}!`);
      setGenModal(false);
      await qc.invalidateQueries({ queryKey: ["admin-maintenance"] });
      await qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invoice generation failed");
    } finally {
      setSaving(false);
    }
  }

  async function toggleRule(id: string, isActive: boolean) {
    try {
      await apiFetch("/api/v1/admin/maintenance", {
        method: "PATCH",
        body: JSON.stringify({ id, isActive: !isActive }),
      });
      await qc.invalidateQueries({ queryKey: ["admin-maintenance"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Maintenance Billing</h1>
          <p className="text-sm text-slate-500">
            Configure fixed or area-based charge rules and generate bulk monthly invoices (INR ₹).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setRuleModal(true)}>
            <Plus className="h-4 w-4" />
            Add Rule
          </Button>
          <Button variant="accent" onClick={() => setGenModal(true)}>
            <Sparkles className="h-4 w-4" />
            Generate Monthly Invoices
          </Button>
        </div>
      </div>

      {/* Rules */}
      <Card>
        <CardHeader>
          <CardTitle>Active Billing Rules</CardTitle>
        </CardHeader>
        <CardContent>
          {(data?.rules.length ?? 0) === 0 ? (
            <p className="text-xs text-slate-500 py-3">
              No custom rules yet. Batch generation will use the fallback flat amount.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data?.rules.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <Badge variant={r.isActive ? "success" : "neutral"}>{r.isActive ? "Active" : "Paused"}</Badge>
                      <span className="text-[11px] text-slate-400">{r.frequency}</span>
                    </div>
                    <p className="mt-2 font-semibold text-navy-900 text-sm">{r.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {r.calcMethod === "PER_SQFT" ? `₹${r.ratePerSqFt}/sq.ft` : formatINR(r.amount)} · {r.chargeType}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => toggleRule(r.id, r.isActive)}>
                    {r.isActive ? "Pause Rule" : "Activate Rule"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Invoices Table */}
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Recent Invoices ({data?.invoices.length ?? 0})</CardTitle>
        </CardHeader>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading invoices...</div>
        ) : (data?.invoices.length ?? 0) === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ClipboardList}
              title="No invoices generated"
              description="Run a monthly invoice batch to bill all active flats."
              actionLabel="Generate Invoices"
              onAction={() => setGenModal(true)}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-y border-slate-200">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Invoice</th>
                  <th className="px-5 py-3 text-left font-semibold">Flat</th>
                  <th className="px-5 py-3 text-left font-semibold">Month</th>
                  <th className="px-5 py-3 text-left font-semibold">Due Date</th>
                  <th className="px-5 py-3 text-right font-semibold">Total</th>
                  <th className="px-5 py-3 text-right font-semibold">Paid</th>
                  <th className="px-5 py-3 text-left font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs text-navy-900">{inv.invoiceNumber}</td>
                    <td className="px-5 py-3"><Badge variant="navy">{inv.flatNumber}</Badge></td>
                    <td className="px-5 py-3 text-xs text-slate-600">{inv.billingMonth}</td>
                    <td className="px-5 py-3 text-xs text-slate-500">{formatISTDate(inv.dueDate)}</td>
                    <td className="px-5 py-3 text-right font-semibold text-navy-900">{formatINR(inv.totalAmount)}</td>
                    <td className="px-5 py-3 text-right text-emerald-700">{formatINR(inv.paidAmount)}</td>
                    <td className="px-5 py-3"><Badge variant={statusBadgeVariant(inv.status)}>{inv.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Rule Modal */}
      <Dialog open={ruleModal} onClose={() => setRuleModal(false)} title="Create Maintenance Rule">
        <form onSubmit={handleAddRule} className="space-y-4">
          <div>
            <Label>Charge Name</Label>
            <Input value={ruleForm.name} onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })} placeholder="Monthly Sinking Fund" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Method</Label>
              <Select value={ruleForm.calcMethod} onChange={(e) => setRuleForm({ ...ruleForm, calcMethod: e.target.value })}>
                <option value="FIXED">Fixed Amount</option>
                <option value="PER_SQFT">Per Sq.Ft</option>
              </Select>
            </div>
            <div>
              <Label>{ruleForm.calcMethod === "PER_SQFT" ? "Rate (₹/sq.ft)" : "Amount (₹)"}</Label>
              <Input
                type="number"
                step="0.01"
                value={ruleForm.calcMethod === "PER_SQFT" ? ruleForm.ratePerSqFt : ruleForm.amount}
                onChange={(e) =>
                  ruleForm.calcMethod === "PER_SQFT"
                    ? setRuleForm({ ...ruleForm, ratePerSqFt: e.target.value })
                    : setRuleForm({ ...ruleForm, amount: e.target.value })
                }
                required
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setRuleModal(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Save Rule</Button>
          </div>
        </form>
      </Dialog>

      {/* Batch Generate Modal */}
      <Dialog open={genModal} onClose={() => setGenModal(false)} title="Generate Monthly Invoices" description={`Creates invoices for unbilled flats (${data?.flatCount ?? 0} total flats).`}>
        <form onSubmit={handleGenerateBatch} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Billing Month (YYYY-MM)</Label>
              <Input value={genForm.billingMonth} onChange={(e) => setGenForm({ ...genForm, billingMonth: e.target.value })} placeholder="2027-01" required />
            </div>
            <div>
              <Label>Due Day</Label>
              <Input type="number" min={1} max={28} value={genForm.dueDay} onChange={(e) => setGenForm({ ...genForm, dueDay: e.target.value })} required />
            </div>
          </div>
          <div>
            <Label>Fallback Amount (used if no monthly rules exist)</Label>
            <Input type="number" value={genForm.flatAmountFallback} onChange={(e) => setGenForm({ ...genForm, flatAmountFallback: e.target.value })} required />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setGenModal(false)}>Cancel</Button>
            <Button type="submit" variant="accent" isLoading={saving}>Generate Batch</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
