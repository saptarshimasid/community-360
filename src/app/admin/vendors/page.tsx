"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Building2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatISTDate } from "@/lib/format";

interface VendorItem {
  id: string;
  name: string;
  category: string;
  contactPerson: string | null;
  phone: string;
  gstNumber: string | null;
  contractEnd: string | null;
  rating: number | null;
  isActive: boolean;
  expenseCount: number;
}

export default function AdminVendorsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", category: "Security Agency", contactPerson: "", phone: "", gstNumber: "", contractEnd: "" });

  const { data } = useQuery({
    queryKey: ["admin-vendors"],
    queryFn: () => apiFetch<{ vendors: VendorItem[] }>("/api/v1/admin/vendors"),
  });

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/vendors", { method: "POST", body: JSON.stringify(form) });
      toast.success("Vendor registered");
      setOpen(false);
      setForm({ name: "", category: "Security Agency", contactPerson: "", phone: "", gstNumber: "", contractEnd: "" });
      await qc.invalidateQueries({ queryKey: ["admin-vendors"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add vendor");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(v: VendorItem) {
    await apiFetch("/api/v1/admin/vendors", { method: "PATCH", body: JSON.stringify({ id: v.id, isActive: !v.isActive }) });
    toast.success(v.isActive ? "Vendor paused" : "Vendor reactivated");
    await qc.invalidateQueries({ queryKey: ["admin-vendors"] });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Vendor Management</h1>
          <p className="text-sm text-slate-500">Track service providers, GST info, contracts, and expiry dates.</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Add Vendor</Button>
      </div>

      <Card className="overflow-hidden">
        {(data?.vendors.length ?? 0) === 0 ? (
          <div className="p-6"><EmptyState icon={Building2} title="No vendors registered" description="Add AMC, security, housekeeping, or water tanker vendors." actionLabel="Add Vendor" onAction={() => setOpen(true)} /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Vendor</th>
                  <th className="px-5 py-3 text-left font-semibold">Category</th>
                  <th className="px-5 py-3 text-left font-semibold">GSTIN</th>
                  <th className="px-5 py-3 text-left font-semibold">Contract End</th>
                  <th className="px-5 py-3 text-left font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.vendors.map((v) => (
                  <tr key={v.id}>
                    <td className="px-5 py-3 font-semibold text-navy-900">{v.name}<span className="block text-xs font-normal text-slate-500">{v.phone}</span></td>
                    <td className="px-5 py-3 text-xs text-slate-600">{v.category}</td>
                    <td className="px-5 py-3 font-mono text-xs">{v.gstNumber ?? "—"}</td>
                    <td className="px-5 py-3 text-xs text-slate-500">{formatISTDate(v.contractEnd)}</td>
                    <td className="px-5 py-3"><Badge variant={v.isActive ? "success" : "neutral"}>{v.isActive ? "Active" : "Inactive"}</Badge></td>
                    <td className="px-5 py-3 text-right"><Button size="sm" variant="outline" onClick={() => toggleActive(v)}>{v.isActive ? "Pause" : "Activate"}</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} title="Register Vendor">
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Vendor Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div><Label>Service Category</Label><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required /></div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></div>
            <div><Label>GST Number</Label><Input value={form.gstNumber} onChange={(e) => setForm({ ...form, gstNumber: e.target.value })} placeholder="29AABCU9603R1ZM" /></div>
          </div>
          <div><Label>Contract Expiry (Optional)</Label><Input type="date" value={form.contractEnd} onChange={(e) => setForm({ ...form, contractEnd: e.target.value })} /></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Save Vendor</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
