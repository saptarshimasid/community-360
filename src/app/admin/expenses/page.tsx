"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check, Plus, Receipt, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatINR, formatISTDate } from "@/lib/format";

interface ExpenseRow {
  id: string;
  voucherNumber: string;
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  status: string;
  createdByName: string;
}

const CATEGORIES = [
  "Security",
  "Lift Maintenance",
  "Electricity",
  "Water",
  "Housekeeping",
  "Generator",
  "Gardening",
  "Plumbing",
  "CCTV",
  "Administrative",
  "Miscellaneous",
];

export default function AdminExpensesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    category: "Security",
    description: "",
    amount: "",
    taxAmount: "0",
    expenseDate: new Date().toISOString().slice(0, 10),
  });

  const { data, isLoading } = useQuery({
    queryKey: ["admin-expenses"],
    queryFn: () => apiFetch<{ expenses: ExpenseRow[] }>("/api/v1/admin/expenses"),
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/expenses", {
        method: "POST",
        body: JSON.stringify(form),
      });
      toast.success("Expense voucher submitted for approval");
      setOpen(false);
      setForm({ category: "Security", description: "", amount: "", taxAmount: "0", expenseDate: new Date().toISOString().slice(0, 10) });
      await qc.invalidateQueries({ queryKey: ["admin-expenses"] });
      await qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save expense");
    } finally {
      setSaving(false);
    }
  }

  async function handleDecision(id: string, decision: "APPROVED" | "REJECTED" | "PAID") {
    try {
      await apiFetch("/api/v1/admin/expenses", {
        method: "PATCH",
        body: JSON.stringify({ id, decision }),
      });
      toast.success(`Expense marked ${decision}`);
      await qc.invalidateQueries({ queryKey: ["admin-expenses"] });
      await qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Expenses</h1>
          <p className="text-sm text-slate-500">
            Track society spend, committee approvals, and payment vouchers.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Expense
        </Button>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading expenses...</div>
        ) : (data?.expenses.length ?? 0) === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Receipt}
              title="No expense vouchers yet"
              description="Submit your first vendor or utility expense for approval."
              actionLabel="Add Expense"
              onAction={() => setOpen(true)}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Voucher</th>
                  <th className="px-5 py-3 text-left font-semibold">Description</th>
                  <th className="px-5 py-3 text-left font-semibold">Category</th>
                  <th className="px-5 py-3 text-left font-semibold">Date</th>
                  <th className="px-5 py-3 text-right font-semibold">Amount</th>
                  <th className="px-5 py-3 text-left font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.expenses.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs text-navy-900">{e.voucherNumber}</td>
                    <td className="px-5 py-3">
                      <p className="font-medium text-navy-900">{e.description}</p>
                      <p className="text-[11px] text-slate-400">By {e.createdByName}</p>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">{e.category}</td>
                    <td className="px-5 py-3 text-xs text-slate-500">{formatISTDate(e.expenseDate)}</td>
                    <td className="px-5 py-3 text-right font-semibold text-navy-900">{formatINR(e.amount)}</td>
                    <td className="px-5 py-3"><Badge variant={statusBadgeVariant(e.status)}>{e.status}</Badge></td>
                    <td className="px-5 py-3 text-right whitespace-nowrap space-x-1">
                      {e.status === "SUBMITTED" && (
                        <>
                          <Button size="sm" variant="accent" onClick={() => handleDecision(e.id, "APPROVED")}><Check className="h-3.5 w-3.5" /></Button>
                          <Button size="sm" variant="outline" onClick={() => handleDecision(e.id, "REJECTED")}><X className="h-3.5 w-3.5 text-rose-600" /></Button>
                        </>
                      )}
                      {e.status === "APPROVED" && (
                        <Button size="sm" variant="outline" onClick={() => handleDecision(e.id, "PAID")}>Mark Paid</Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} title="Submit Expense Voucher">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category</Label>
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </div>
            <div>
              <Label>Date</Label>
              <Input type="date" value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} required />
            </div>
          </div>
          <div>
            <Label>Description</Label>
            <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Amount (₹)</Label>
              <Input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            </div>
            <div>
              <Label>Tax / GST (₹)</Label>
              <Input type="number" step="0.01" value={form.taxAmount} onChange={(e) => setForm({ ...form, taxAmount: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Submit Voucher</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
