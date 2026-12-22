"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check, CreditCard, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatINR, formatISTDate } from "@/lib/format";

interface PaymentsResponse {
  payments: Array<{
    id: string;
    amount: number;
    mode: string;
    status: string;
    referenceNumber: string | null;
    paidAt: string;
    invoiceNumber: string;
    billingMonth: string;
    flatNumber: string;
    receiptNumber: string | null;
  }>;
  pendingInvoices: Array<{
    id: string;
    invoiceNumber: string;
    flatNumber: string;
    billingMonth: string;
    balance: number;
  }>;
}

export default function AdminPaymentsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    invoiceId: "",
    amount: "",
    mode: "UPI",
    referenceNumber: "",
    notes: "",
    verifyNow: true,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["admin-payments"],
    queryFn: () => apiFetch<PaymentsResponse>("/api/v1/admin/payments"),
  });

  async function handleRecord(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/payments", {
        method: "POST",
        body: JSON.stringify(form),
      });
      toast.success("Payment recorded and receipt issued!");
      setOpen(false);
      setForm({ invoiceId: "", amount: "", mode: "UPI", referenceNumber: "", notes: "", verifyNow: true });
      await qc.invalidateQueries({ queryKey: ["admin-payments"] });
      await qc.invalidateQueries({ queryKey: ["admin-maintenance"] });
      await qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to record payment");
    } finally {
      setSaving(false);
    }
  }

  async function decide(id: string, decision: "VERIFIED" | "REJECTED") {
    try {
      await apiFetch("/api/v1/admin/payments", {
        method: "PATCH",
        body: JSON.stringify({ id, decision }),
      });
      toast.success(`Payment ${decision.toLowerCase()}`);
      await qc.invalidateQueries({ queryKey: ["admin-payments"] });
      await qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Payments & Receipts</h1>
          <p className="text-sm text-slate-500">
            Record offline collections, verify pending transfers, and issue official receipts.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          Record Payment
        </Button>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading payments...</div>
        ) : (data?.payments.length ?? 0) === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={CreditCard}
              title="No payments recorded"
              description="Record a cash, cheque, UPI, or bank transfer payment against an invoice."
              actionLabel="Record Payment"
              onAction={() => setOpen(true)}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Receipt / Ref</th>
                  <th className="px-5 py-3 text-left font-semibold">Flat & Invoice</th>
                  <th className="px-5 py-3 text-left font-semibold">Mode</th>
                  <th className="px-5 py-3 text-left font-semibold">Date</th>
                  <th className="px-5 py-3 text-right font-semibold">Amount</th>
                  <th className="px-5 py-3 text-left font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <p className="font-mono text-xs font-semibold text-navy-900">{p.receiptNumber ?? "Pending"}</p>
                      <p className="text-[11px] text-slate-400">{p.referenceNumber ?? "—"}</p>
                    </td>
                    <td className="px-5 py-3 text-xs">
                      <Badge variant="navy">{p.flatNumber}</Badge>
                      <span className="block text-slate-400 mt-0.5">{p.invoiceNumber}</span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700">{p.mode}</td>
                    <td className="px-5 py-3 text-xs text-slate-500">{formatISTDate(p.paidAt)}</td>
                    <td className="px-5 py-3 text-right font-semibold text-emerald-700">{formatINR(p.amount)}</td>
                    <td className="px-5 py-3"><Badge variant={statusBadgeVariant(p.status)}>{p.status.replace(/_/g, " ")}</Badge></td>
                    <td className="px-5 py-3 text-right whitespace-nowrap space-x-1">
                      {p.status === "PENDING_VERIFICATION" && (
                        <>
                          <Button size="sm" variant="accent" onClick={() => decide(p.id, "VERIFIED")}><Check className="h-3.5 w-3.5" /></Button>
                          <Button size="sm" variant="outline" onClick={() => decide(p.id, "REJECTED")}><X className="h-3.5 w-3.5 text-rose-600" /></Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} title="Record Payment">
        <form onSubmit={handleRecord} className="space-y-4">
          <div>
            <Label>Pending Invoice</Label>
            <Select
              value={form.invoiceId}
              onChange={(e) => {
                const inv = data?.pendingInvoices.find((i) => i.id === e.target.value);
                setForm({ ...form, invoiceId: e.target.value, amount: inv ? String(inv.balance) : "" });
              }}
              required
            >
              <option value="">Select unpaid invoice...</option>
              {data?.pendingInvoices.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.flatNumber} — {i.invoiceNumber} (Due: {formatINR(i.balance)})
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Amount (₹)</Label>
              <Input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            </div>
            <div>
              <Label>Payment Mode</Label>
              <Select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                <option value="CHEQUE">Cheque</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="NET_BANKING">Net Banking</option>
              </Select>
            </div>
          </div>
          <div>
            <Label>UTR / Reference No.</Label>
            <Input value={form.referenceNumber} onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })} placeholder="UTR123456789" />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input type="checkbox" checked={form.verifyNow} onChange={(e) => setForm({ ...form, verifyNow: e.target.checked })} />
            <span>Verify immediately & issue official receipt</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Save Payment</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
