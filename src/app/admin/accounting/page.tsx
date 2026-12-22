"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Plus, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { StatCard, EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatINR, formatISTDate } from "@/lib/format";

interface AccountingResponse {
  accountHeads: Array<{ id: string; code: string; name: string; type: string }>;
  entries: Array<{
    id: string;
    voucherType: string;
    voucherNumber: string;
    entryDate: string;
    direction: string;
    amount: number;
    description: string;
    accountName: string;
    accountType: string;
  }>;
  summary: {
    verifiedCollections: number;
    approvedExpenses: number;
    ledgerDebits: number;
    ledgerCredits: number;
  };
}

export default function AdminAccountingPage() {
  const qc = useQueryClient();
  const [headModal, setHeadModal] = useState(false);
  const [entryModal, setEntryModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [headForm, setHeadForm] = useState({ code: "", name: "", type: "INCOME" });
  const [entryForm, setEntryForm] = useState({
    accountHeadId: "",
    voucherType: "JOURNAL",
    direction: "CREDIT",
    amount: "",
    description: "",
  });

  const { data } = useQuery({
    queryKey: ["admin-accounting"],
    queryFn: () => apiFetch<AccountingResponse>("/api/v1/admin/accounting"),
  });

  async function handleAddHead(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/accounting", {
        method: "POST",
        body: JSON.stringify({ kind: "ACCOUNT_HEAD", ...headForm }),
      });
      toast.success("Account head created");
      setHeadModal(false);
      setHeadForm({ code: "", name: "", type: "INCOME" });
      await qc.invalidateQueries({ queryKey: ["admin-accounting"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create account head");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddEntry(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/accounting", {
        method: "POST",
        body: JSON.stringify({ kind: "LEDGER_ENTRY", ...entryForm }),
      });
      toast.success("Ledger entry posted (immutable)");
      setEntryModal(false);
      setEntryForm({ accountHeadId: "", voucherType: "JOURNAL", direction: "CREDIT", amount: "", description: "" });
      await qc.invalidateQueries({ queryKey: ["admin-accounting"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to post entry");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Accounting & Ledger</h1>
          <p className="text-sm text-slate-500">
            Chart of accounts and append-only general ledger vouchers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setHeadModal(true)}>
            <Plus className="h-4 w-4" />
            Account Head
          </Button>
          <Button onClick={() => setEntryModal(true)} disabled={(data?.accountHeads.length ?? 0) === 0}>
            <Plus className="h-4 w-4" />
            Post Voucher
          </Button>
        </div>
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <StatCard label="Verified Collections" value={formatINR(data?.summary.verifiedCollections)} icon={ArrowDownLeft} accent="emerald" />
        <StatCard label="Approved Expenses" value={formatINR(data?.summary.approvedExpenses)} icon={ArrowUpRight} accent="rose" />
        <StatCard label="Ledger Debits" value={formatINR(data?.summary.ledgerDebits)} icon={Wallet} accent="navy" />
        <StatCard label="Ledger Credits" value={formatINR(data?.summary.ledgerCredits)} icon={Wallet} accent="teal" />
      </div>

      <Card>
        <CardHeader><CardTitle>Chart of Accounts ({data?.accountHeads.length ?? 0})</CardTitle></CardHeader>
        <CardContent>
          {(data?.accountHeads.length ?? 0) === 0 ? (
            <p className="text-xs text-slate-500">Create your first account head (e.g., 4001 Maintenance Income) to start posting ledger vouchers.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {data?.accountHeads.map((h) => (
                <div key={h.id} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                  <span className="font-mono font-bold text-navy-900">{h.code}</span>{" "}
                  <span className="text-slate-700">{h.name}</span>{" "}
                  <Badge variant="navy" className="ml-1">{h.type}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader><CardTitle>General Ledger Entries</CardTitle></CardHeader>
        {(data?.entries.length ?? 0) === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Wallet}
              title="No manual ledger entries yet"
              description="Add an account head, then post receipt, payment, or journal vouchers."
              actionLabel="Add Account Head"
              onAction={() => setHeadModal(true)}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-y border-slate-200">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Voucher</th>
                  <th className="px-5 py-3 text-left font-semibold">Date</th>
                  <th className="px-5 py-3 text-left font-semibold">Account Head</th>
                  <th className="px-5 py-3 text-left font-semibold">Description</th>
                  <th className="px-5 py-3 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.entries.map((e) => (
                  <tr key={e.id}>
                    <td className="px-5 py-3 font-mono text-xs text-navy-900">{e.voucherNumber}</td>
                    <td className="px-5 py-3 text-xs text-slate-500">{formatISTDate(e.entryDate)}</td>
                    <td className="px-5 py-3 text-xs text-slate-700">{e.accountName}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{e.description}</td>
                    <td className="px-5 py-3 text-right font-semibold">
                      <span className={e.direction === "CREDIT" ? "text-emerald-700" : "text-rose-600"}>
                        {e.direction === "CREDIT" ? "+" : "-"}{formatINR(e.amount)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={headModal} onClose={() => setHeadModal(false)} title="Create Account Head">
        <form onSubmit={handleAddHead} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Code</Label><Input value={headForm.code} onChange={(e) => setHeadForm({ ...headForm, code: e.target.value })} placeholder="4001" required /></div>
            <div>
              <Label>Type</Label>
              <Select value={headForm.type} onChange={(e) => setHeadForm({ ...headForm, type: e.target.value })}>
                <option value="ASSET">Asset</option>
                <option value="LIABILITY">Liability</option>
                <option value="EQUITY">Equity</option>
                <option value="INCOME">Income</option>
                <option value="EXPENSE">Expense</option>
              </Select>
            </div>
          </div>
          <div><Label>Account Name</Label><Input value={headForm.name} onChange={(e) => setHeadForm({ ...headForm, name: e.target.value })} placeholder="Maintenance Income" required /></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setHeadModal(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Save</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={entryModal} onClose={() => setEntryModal(false)} title="Post Immutable Ledger Entry">
        <form onSubmit={handleAddEntry} className="space-y-4">
          <div>
            <Label>Account Head</Label>
            <Select value={entryForm.accountHeadId} onChange={(e) => setEntryForm({ ...entryForm, accountHeadId: e.target.value })} required>
              <option value="">Select account head...</option>
              {data?.accountHeads.map((h) => <option key={h.id} value={h.id}>{h.code} · {h.name}</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>Voucher</Label>
              <Select value={entryForm.voucherType} onChange={(e) => setEntryForm({ ...entryForm, voucherType: e.target.value })}>
                <option value="JOURNAL">Journal</option>
                <option value="RECEIPT">Receipt</option>
                <option value="PAYMENT">Payment</option>
              </Select>
            </div>
            <div>
              <Label>Direction</Label>
              <Select value={entryForm.direction} onChange={(e) => setEntryForm({ ...entryForm, direction: e.target.value })}>
                <option value="CREDIT">Credit</option>
                <option value="DEBIT">Debit</option>
              </Select>
            </div>
            <div>
              <Label>Amount (₹)</Label>
              <Input type="number" step="0.01" value={entryForm.amount} onChange={(e) => setEntryForm({ ...entryForm, amount: e.target.value })} required />
            </div>
          </div>
          <div><Label>Narration</Label><Input value={entryForm.description} onChange={(e) => setEntryForm({ ...entryForm, description: e.target.value })} required /></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEntryModal(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Post Entry</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
