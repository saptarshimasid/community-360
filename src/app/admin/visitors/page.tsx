"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check, LogIn, LogOut, Package, PackageCheck, Plus, Search, UserCheck, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatISTDateTime } from "@/lib/format";

interface VisitorsResponse {
  visitors: Array<{
    id: string;
    visitorName: string;
    visitorPhone: string | null;
    category: string;
    vehicleNumber: string | null;
    status: string;
    flatNumber: string;
    gateName: string;
    checkedInAt: string | null;
    checkedOutAt: string | null;
  }>;
  deliveries: Array<{
    id: string;
    carrier: string;
    recipientName: string | null;
    flatNumber: string;
    leaveAtGate: boolean;
    collectionOtp: string | null;
    receivedAt: string;
    collectedAt: string | null;
  }>;
  flats: Array<{ id: string; flatNumber: string }>;
}

export default function AdminVisitorsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<"visitors" | "deliveries">("visitors");
  const [search, setSearch] = useState("");
  const [visitorModal, setVisitorModal] = useState(false);
  const [deliveryModal, setDeliveryModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [vForm, setVForm] = useState({
    flatId: "",
    visitorName: "",
    visitorPhone: "",
    category: "GUEST",
    vehicleNumber: "",
    purpose: "",
    checkInNow: true,
  });

  const [dForm, setDForm] = useState({
    flatId: "",
    carrier: "Amazon",
    recipientName: "",
    leaveAtGate: true,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["admin-visitors", search],
    queryFn: () =>
      apiFetch<VisitorsResponse>(
        `/api/v1/admin/visitors${search ? `?search=${encodeURIComponent(search)}` : ""}`
      ),
  });

  async function handleAddVisitor(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/visitors", {
        method: "POST",
        body: JSON.stringify(vForm),
      });
      toast.success("Visitor entry recorded");
      setVisitorModal(false);
      setVForm({ flatId: "", visitorName: "", visitorPhone: "", category: "GUEST", vehicleNumber: "", purpose: "", checkInNow: true });
      await qc.invalidateQueries({ queryKey: ["admin-visitors"] });
      await qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add visitor");
    } finally {
      setSaving(false);
    }
  }

  async function handleVisitorAction(id: string, action: "CHECK_IN" | "CHECK_OUT" | "APPROVE" | "REJECT") {
    try {
      await apiFetch("/api/v1/admin/visitors", {
        method: "PATCH",
        body: JSON.stringify({ id, action }),
      });
      toast.success(`Visitor ${action.replace("_", " ").toLowerCase()} complete`);
      await qc.invalidateQueries({ queryKey: ["admin-visitors"] });
      await qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    }
  }

  async function handleAddDelivery(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/deliveries", {
        method: "POST",
        body: JSON.stringify(dForm),
      });
      toast.success("Delivery logged with collection OTP");
      setDeliveryModal(false);
      setDForm({ flatId: "", carrier: "Amazon", recipientName: "", leaveAtGate: true });
      await qc.invalidateQueries({ queryKey: ["admin-visitors"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to log delivery");
    } finally {
      setSaving(false);
    }
  }

  async function markCollected(id: string) {
    try {
      await apiFetch("/api/v1/admin/deliveries", {
        method: "PATCH",
        body: JSON.stringify({ id }),
      });
      toast.success("Parcel marked collected");
      await qc.invalidateQueries({ queryKey: ["admin-visitors"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Visitors & Gate</h1>
          <p className="text-sm text-slate-500">
            Manage gate check-ins, approvals, check-outs, and parcel deliveries with OTPs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setDeliveryModal(true)}>
            <Package className="h-4 w-4" />
            Log Parcel
          </Button>
          <Button onClick={() => setVisitorModal(true)}>
            <Plus className="h-4 w-4" />
            New Visitor
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab("visitors")}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
            tab === "visitors" ? "bg-navy-900 text-white" : "bg-white border border-slate-200 text-slate-600"
          }`}
        >
          Visitor Log ({data?.visitors.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setTab("deliveries")}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
            tab === "deliveries" ? "bg-navy-900 text-white" : "bg-white border border-slate-200 text-slate-600"
          }`}
        >
          Deliveries & Parcels ({data?.deliveries.length ?? 0})
        </button>
      </div>

      {tab === "visitors" ? (
        <>
          <Card className="p-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search visitor name, flat, or vehicle..."
                className="pl-9"
              />
            </div>
          </Card>

          <Card className="overflow-hidden">
            {isLoading ? (
              <div className="p-10 text-center text-sm text-slate-500">Loading visitors...</div>
            ) : (data?.visitors.length ?? 0) === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={UserCheck}
                  title="No visitor records yet"
                  description="Log a new visitor entry or delivery at the gate."
                  actionLabel="New Visitor"
                  onAction={() => setVisitorModal(true)}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3 text-left font-semibold">Visitor</th>
                      <th className="px-5 py-3 text-left font-semibold">Flat</th>
                      <th className="px-5 py-3 text-left font-semibold">Category</th>
                      <th className="px-5 py-3 text-left font-semibold">Time</th>
                      <th className="px-5 py-3 text-left font-semibold">Status</th>
                      <th className="px-5 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data?.visitors.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-navy-900">{v.visitorName}</p>
                          <p className="text-xs text-slate-500">
                            {v.visitorPhone ?? "—"}
                            {v.vehicleNumber ? ` · ${v.vehicleNumber}` : ""}
                          </p>
                        </td>
                        <td className="px-5 py-3.5"><Badge variant="navy">{v.flatNumber}</Badge></td>
                        <td className="px-5 py-3.5 text-xs text-slate-700">{v.category.replace(/_/g, " ")}</td>
                        <td className="px-5 py-3.5 text-xs text-slate-500">
                          {v.checkedInAt ? `In: ${formatISTDateTime(v.checkedInAt)}` : "Awaiting entry"}
                          {v.checkedOutAt && <span className="block">Out: {formatISTDateTime(v.checkedOutAt)}</span>}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge variant={statusBadgeVariant(v.status)}>{v.status.replace(/_/g, " ")}</Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-1">
                          {v.status === "PENDING_APPROVAL" && (
                            <>
                              <Button size="sm" variant="accent" onClick={() => handleVisitorAction(v.id, "APPROVE")} title="Approve">
                                <Check className="h-3.5 w-3.5" />
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => handleVisitorAction(v.id, "REJECT")} title="Reject">
                                <X className="h-3.5 w-3.5 text-rose-600" />
                              </Button>
                            </>
                          )}
                          {(v.status === "APPROVED" || v.status === "PENDING_APPROVAL") && (
                            <Button size="sm" variant="outline" onClick={() => handleVisitorAction(v.id, "CHECK_IN")}>
                              <LogIn className="h-3.5 w-3.5" /> In
                            </Button>
                          )}
                          {v.status === "CHECKED_IN" && (
                            <Button size="sm" variant="outline" onClick={() => handleVisitorAction(v.id, "CHECK_OUT")}>
                              <LogOut className="h-3.5 w-3.5" /> Out
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      ) : (
        <Card className="overflow-hidden">
          {(data?.deliveries.length ?? 0) === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Package}
                title="No deliveries logged"
                description="Log parcels left at the gate with automatic 4-digit collection OTPs."
                actionLabel="Log Parcel"
                onAction={() => setDeliveryModal(true)}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3 text-left font-semibold">Carrier</th>
                    <th className="px-5 py-3 text-left font-semibold">Flat</th>
                    <th className="px-5 py-3 text-left font-semibold">Collection OTP</th>
                    <th className="px-5 py-3 text-left font-semibold">Received</th>
                    <th className="px-5 py-3 text-left font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data?.deliveries.map((d) => (
                    <tr key={d.id}>
                      <td className="px-5 py-3.5 font-semibold text-navy-900">
                        {d.carrier}
                        {d.recipientName && <span className="block text-xs font-normal text-slate-500">{d.recipientName}</span>}
                      </td>
                      <td className="px-5 py-3.5"><Badge variant="navy">{d.flatNumber}</Badge></td>
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-teal-700">{d.collectionOtp ?? "—"}</td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">{formatISTDateTime(d.receivedAt)}</td>
                      <td className="px-5 py-3.5">
                        <Badge variant={d.collectedAt ? "success" : "warning"}>
                          {d.collectedAt ? "Collected" : "At Gate"}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {!d.collectedAt && (
                          <Button size="sm" variant="accent" onClick={() => markCollected(d.id)}>
                            <PackageCheck className="h-3.5 w-3.5" /> Mark Collected
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* New Visitor Modal */}
      <Dialog open={visitorModal} onClose={() => setVisitorModal(false)} title="Log Gate Visitor">
        <form onSubmit={handleAddVisitor} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Flat</Label>
              <Select value={vForm.flatId} onChange={(e) => setVForm({ ...vForm, flatId: e.target.value })} required>
                <option value="">Select flat...</option>
                {data?.flats.map((f) => <option key={f.id} value={f.id}>{f.flatNumber}</option>)}
              </Select>
            </div>
            <div>
              <Label>Category</Label>
              <Select value={vForm.category} onChange={(e) => setVForm({ ...vForm, category: e.target.value })}>
                <option value="GUEST">Guest</option>
                <option value="FOOD_DELIVERY">Food Delivery</option>
                <option value="COURIER">Courier</option>
                <option value="CAB">Cab</option>
                <option value="DRIVER">Driver</option>
                <option value="DOMESTIC_HELP">Domestic Help</option>
                <option value="TECHNICIAN">Technician</option>
                <option value="VENDOR">Vendor</option>
              </Select>
            </div>
          </div>
          <div>
            <Label>Visitor Name</Label>
            <Input value={vForm.visitorName} onChange={(e) => setVForm({ ...vForm, visitorName: e.target.value })} required />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Mobile (Optional)</Label>
              <Input value={vForm.visitorPhone} onChange={(e) => setVForm({ ...vForm, visitorPhone: e.target.value })} />
            </div>
            <div>
              <Label>Vehicle No. (Optional)</Label>
              <Input value={vForm.vehicleNumber} onChange={(e) => setVForm({ ...vForm, vehicleNumber: e.target.value })} placeholder="KA01AB1234" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input type="checkbox" checked={vForm.checkInNow} onChange={(e) => setVForm({ ...vForm, checkInNow: e.target.checked })} />
            <span>Check in immediately</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setVisitorModal(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Save Visitor</Button>
          </div>
        </form>
      </Dialog>

      {/* Log Parcel Modal */}
      <Dialog open={deliveryModal} onClose={() => setDeliveryModal(false)} title="Log Parcel Delivery">
        <form onSubmit={handleAddDelivery} className="space-y-4">
          <div>
            <Label>Flat</Label>
            <Select value={dForm.flatId} onChange={(e) => setDForm({ ...dForm, flatId: e.target.value })} required>
              <option value="">Select flat...</option>
              {data?.flats.map((f) => <option key={f.id} value={f.id}>{f.flatNumber}</option>)}
            </Select>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Carrier</Label>
              <Input value={dForm.carrier} onChange={(e) => setDForm({ ...dForm, carrier: e.target.value })} required />
            </div>
            <div>
              <Label>Recipient Name (Optional)</Label>
              <Input value={dForm.recipientName} onChange={(e) => setDForm({ ...dForm, recipientName: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setDeliveryModal(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Generate OTP & Save</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
