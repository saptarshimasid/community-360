"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowDown, ArrowUp, Package, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";

interface InvItem {
  id: string;
  name: string;
  sku: string;
  unit: string;
  quantity: number;
  minThreshold: number;
  isLowStock: boolean;
}

export default function AdminInventoryPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", sku: "", unit: "pcs", quantity: "10", minThreshold: "5" });

  const { data } = useQuery({
    queryKey: ["admin-inventory"],
    queryFn: () => apiFetch<{ items: InvItem[] }>("/api/v1/admin/inventory"),
  });

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/inventory", { method: "POST", body: JSON.stringify({ kind: "ITEM", ...form }) });
      toast.success("Inventory item added");
      setOpen(false);
      setForm({ name: "", sku: "", unit: "pcs", quantity: "10", minThreshold: "5" });
      await qc.invalidateQueries({ queryKey: ["admin-inventory"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save item");
    } finally {
      setSaving(false);
    }
  }

  async function adjust(itemId: string, txnType: "IN" | "OUT") {
    try {
      await apiFetch("/api/v1/admin/inventory", { method: "POST", body: JSON.stringify({ kind: "TXN", itemId, txnType, quantity: 1 }) });
      toast.success(txnType === "IN" ? "Stock increased (+1)" : "Stock issued (-1)");
      await qc.invalidateQueries({ queryKey: ["admin-inventory"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Stock update failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Inventory & Stock</h1>
          <p className="text-sm text-slate-500">Track consumables, diesel, LED bulbs, cleaning stock, and low-stock alerts.</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Add Item</Button>
      </div>

      <Card className="overflow-hidden">
        {(data?.items.length ?? 0) === 0 ? (
          <div className="p-6"><EmptyState icon={Package} title="No inventory items" description="Add maintenance consumables to track issue/purchase levels." actionLabel="Add Item" onAction={() => setOpen(true)} /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Item</th>
                  <th className="px-5 py-3 text-left font-semibold">SKU</th>
                  <th className="px-5 py-3 text-right font-semibold">Available</th>
                  <th className="px-5 py-3 text-left font-semibold">Alert</th>
                  <th className="px-5 py-3 text-right font-semibold">Quick Move</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-3 font-semibold text-navy-900">{item.name}</td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">{item.sku}</td>
                    <td className="px-5 py-3 text-right font-bold">{item.quantity} {item.unit}</td>
                    <td className="px-5 py-3"><Badge variant={item.isLowStock ? "danger" : "success"}>{item.isLowStock ? "Low Stock" : "Healthy"}</Badge></td>
                    <td className="px-5 py-3 text-right whitespace-nowrap space-x-1">
                      <Button size="sm" variant="accent" onClick={() => adjust(item.id, "IN")} title="Stock In +1"><ArrowUp className="h-3.5 w-3.5" /></Button>
                      <Button size="sm" variant="outline" onClick={() => adjust(item.id, "OUT")} title="Issue -1"><ArrowDown className="h-3.5 w-3.5" /></Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} title="Add Inventory Item">
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Item Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="LED Tube Light 20W" required /></div>
            <div><Label>SKU</Label><Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="ELC-LED20" required /></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><Label>Unit</Label><Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} required /></div>
            <div><Label>Opening Qty</Label><Input type="number" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required /></div>
            <div><Label>Min Alert</Label><Input type="number" value={form.minThreshold} onChange={(e) => setForm({ ...form, minThreshold: e.target.value })} required /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Save Item</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
