"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Package, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatINR, formatISTDate } from "@/lib/format";

interface AssetItem {
  id: string;
  name: string;
  category: string;
  serialNumber: string | null;
  location: string | null;
  purchasePrice: number | null;
  amcEndDate: string | null;
  status: string;
}

export default function AdminAssetsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", category: "Lift", serialNumber: "", location: "", purchasePrice: "", amcEndDate: "" });

  const { data } = useQuery({
    queryKey: ["admin-assets"],
    queryFn: () => apiFetch<{ assets: AssetItem[] }>("/api/v1/admin/assets"),
  });

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/assets", { method: "POST", body: JSON.stringify(form) });
      toast.success("Asset registered");
      setOpen(false);
      setForm({ name: "", category: "Lift", serialNumber: "", location: "", purchasePrice: "", amcEndDate: "" });
      await qc.invalidateQueries({ queryKey: ["admin-assets"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save asset");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, status: string) {
    await apiFetch("/api/v1/admin/assets", { method: "PATCH", body: JSON.stringify({ id, status }) });
    toast.success("Asset status updated");
    await qc.invalidateQueries({ queryKey: ["admin-assets"] });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Asset & AMC Registry</h1>
          <p className="text-sm text-slate-500">Track lifts, DG sets, pumps, CCTV, warranties, and AMC expiry.</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Register Asset</Button>
      </div>

      <Card className="overflow-hidden">
        {(data?.assets.length ?? 0) === 0 ? (
          <div className="p-6"><EmptyState icon={Package} title="No assets registered" description="Add lifts, water pumps, generators, or fire equipment." actionLabel="Register Asset" onAction={() => setOpen(true)} /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Asset</th>
                  <th className="px-5 py-3 text-left font-semibold">Category</th>
                  <th className="px-5 py-3 text-left font-semibold">Location</th>
                  <th className="px-5 py-3 text-right font-semibold">Value</th>
                  <th className="px-5 py-3 text-left font-semibold">AMC End</th>
                  <th className="px-5 py-3 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.assets.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-3 font-semibold text-navy-900">{a.name}<span className="block font-mono text-[11px] font-normal text-slate-400">{a.serialNumber ?? "—"}</span></td>
                    <td className="px-5 py-3 text-xs text-slate-600">{a.category}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{a.location ?? "—"}</td>
                    <td className="px-5 py-3 text-right text-xs">{a.purchasePrice ? formatINR(a.purchasePrice) : "—"}</td>
                    <td className="px-5 py-3 text-xs text-slate-500">{formatISTDate(a.amcEndDate)}</td>
                    <td className="px-5 py-3 text-right">
                      <Select value={a.status} onChange={(e) => updateStatus(a.id, e.target.value)} className="h-8 w-36 text-xs inline-block">
                        <option value="OPERATIONAL">Operational</option>
                        <option value="MAINTENANCE">Maintenance</option>
                        <option value="OUT_OF_SERVICE">Out of Service</option>
                        <option value="RETIRED">Retired</option>
                      </Select>
                      <Badge className="hidden" variant={statusBadgeVariant(a.status)}>{a.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} title="Register Society Asset">
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Asset Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Tower A Lift #1" required /></div>
            <div><Label>Category</Label><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required /></div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Serial Number</Label><Input value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} /></div>
            <div><Label>Location</Label><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Purchase Value (₹)</Label><Input type="number" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} /></div>
            <div><Label>AMC Expiry Date</Label><Input type="date" value={form.amcEndDate} onChange={(e) => setForm({ ...form, amcEndDate: e.target.value })} /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Save Asset</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
