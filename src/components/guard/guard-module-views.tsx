"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { AlertTriangle, Car, LogIn, LogOut, Package, PackageCheck, QrCode, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";
import { formatISTDateTime } from "@/lib/format";

export function GuardModuleView({ section }: { section: string }) {
  switch (section) {
    case "visitors":
      return <GuardVisitorsView />;
    case "deliveries":
      return <GuardDeliveriesView />;
    case "domestic-help":
      return <GuardHelpersView />;
    case "vehicles":
      return <GuardVehiclesView />;
    case "emergency":
      return <GuardEmergencyView />;
    default:
      return <GuardVisitorsView />;
  }
}

function GuardVisitorsView() {
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [flatId, setFlatId] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("GUEST");
  const [busy, setBusy] = useState(false);

  const { data } = useQuery({
    queryKey: ["admin-visitors"],
    queryFn: () =>
      apiFetch<{
        visitors: Array<{ id: string; visitorName: string; category: string; flatNumber: string; status: string; checkedInAt: string | null }>;
        flats: Array<{ id: string; flatNumber: string }>;
      }>("/api/v1/admin/visitors"),
  });

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ flatNumber: string }>("/api/v1/guard/ops", { method: "POST", body: JSON.stringify({ action: "VERIFY_CODE", code }) });
      toast.success(`Verified! Visitor checked into Flat ${res.flatNumber}`);
      setCode("");
      await qc.invalidateQueries({ queryKey: ["admin-visitors"] });
      await qc.invalidateQueries({ queryKey: ["guard-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid code");
    } finally {
      setBusy(false);
    }
  }

  async function quickEntry(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch("/api/v1/admin/visitors", { method: "POST", body: JSON.stringify({ flatId, visitorName: name, category, checkInNow: true }) });
      toast.success("Visitor checked in!");
      setName("");
      await qc.invalidateQueries({ queryKey: ["admin-visitors"] });
      await qc.invalidateQueries({ queryKey: ["guard-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Entry failed");
    } finally {
      setBusy(false);
    }
  }

  async function checkOut(id: string) {
    await apiFetch("/api/v1/admin/visitors", { method: "PATCH", body: JSON.stringify({ id, action: "CHECK_OUT" }) });
    toast.success("Checked out");
    await qc.invalidateQueries({ queryKey: ["admin-visitors"] });
    await qc.invalidateQueries({ queryKey: ["guard-dashboard"] });
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <h2 className="font-bold text-navy-900 flex items-center gap-2 mb-3"><QrCode className="h-5 w-5 text-teal-600" /> Verify 6-Digit Pass Code</h2>
        <form onSubmit={verifyCode} className="flex gap-2">
          <Input value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} placeholder="123456" className="font-mono text-lg tracking-widest min-w-0 flex-1" required />
          <Button type="submit" variant="accent" size="lg" isLoading={busy} className="shrink-0">Verify & In</Button>
        </form>
      </Card>

      <Card className="p-4">
        <h2 className="font-bold text-navy-900 flex items-center gap-2 mb-3"><LogIn className="h-5 w-5 text-navy-900" /> Quick Visitor Check-In</h2>
        <form onSubmit={quickEntry} className="grid sm:grid-cols-2 gap-3">
          <div>
            <Label>Flat</Label>
            <Select value={flatId} onChange={(e) => setFlatId(e.target.value)} required>
              <option value="">Select flat...</option>
              {data?.flats.map((f) => <option key={f.id} value={f.id}>{f.flatNumber}</option>)}
            </Select>
          </div>
          <div>
            <Label>Category</Label>
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="GUEST">Guest</option><option value="FOOD_DELIVERY">Food Delivery</option><option value="COURIER">Courier</option><option value="CAB">Cab</option><option value="TECHNICIAN">Technician</option>
            </Select>
          </div>
          <div className="sm:col-span-2 flex gap-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Visitor name" className="min-w-0 flex-1" required />
            <Button type="submit" size="lg" isLoading={busy} className="shrink-0">Check In</Button>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader><CardTitle>Currently Inside</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {data?.visitors.filter((v) => v.status === "CHECKED_IN").map((v) => (
            <div key={v.id} className="py-3 flex items-center justify-between gap-2">
              <div><p className="font-bold text-navy-900 text-sm">{v.visitorName}</p><p className="text-xs text-slate-500">Flat {v.flatNumber} · {v.category}</p></div>
              <Button size="sm" variant="outline" onClick={() => checkOut(v.id)}><LogOut className="h-4 w-4" /> Out</Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function GuardDeliveriesView() {
  const qc = useQueryClient();
  const [flatId, setFlatId] = useState("");
  const [carrier, setCarrier] = useState("Swiggy");
  const { data } = useQuery({
    queryKey: ["admin-visitors"],
    queryFn: () =>
      apiFetch<{
        deliveries: Array<{ id: string; carrier: string; flatNumber: string; collectionOtp: string | null; collectedAt: string | null }>;
        flats: Array<{ id: string; flatNumber: string }>;
      }>("/api/v1/admin/visitors"),
  });

  async function logParcel(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/v1/admin/deliveries", { method: "POST", body: JSON.stringify({ flatId, carrier, leaveAtGate: true }) });
    toast.success("Parcel logged with OTP");
    await qc.invalidateQueries({ queryKey: ["admin-visitors"] });
    await qc.invalidateQueries({ queryKey: ["guard-dashboard"] });
  }

  async function collect(id: string) {
    await apiFetch("/api/v1/admin/deliveries", { method: "PATCH", body: JSON.stringify({ id }) });
    toast.success("Marked collected");
    await qc.invalidateQueries({ queryKey: ["admin-visitors"] });
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <h2 className="font-bold text-navy-900 flex items-center gap-2 mb-3"><Package className="h-5 w-5 text-teal-600" /> Log Parcel at Gate</h2>
        <form onSubmit={logParcel} className="grid sm:grid-cols-3 gap-2">
          <Select value={flatId} onChange={(e) => setFlatId(e.target.value)} required>
            <option value="">Select flat...</option>
            {data?.flats.map((f) => <option key={f.id} value={f.id}>{f.flatNumber}</option>)}
          </Select>
          <Input value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="Amazon / Swiggy" required />
          <Button type="submit" variant="accent">Log Parcel</Button>
        </form>
      </Card>
      <Card className="divide-y divide-slate-100">
        {data?.deliveries.map((d) => (
          <div key={d.id} className="p-4 flex items-center justify-between gap-2">
            <div><p className="font-bold text-navy-900 text-sm">{d.carrier} → Flat {d.flatNumber}</p><p className="text-xs font-mono text-teal-700">OTP: {d.collectionOtp ?? "—"}</p></div>
            {d.collectedAt ? <Badge variant="success">Collected</Badge> : <Button size="sm" variant="accent" onClick={() => collect(d.id)}><PackageCheck className="h-4 w-4" /> Handover</Button>}
          </div>
        ))}
      </Card>
    </div>
  );
}

function GuardHelpersView() {
  const { data } = useQuery({
    queryKey: ["guard-helpers"],
    queryFn: () => apiFetch<{ helpers: Array<{ id: string; fullName: string; category: string; passCode: string; phone: string }> }>("/api/v1/guard/ops?section=helpers"),
  });
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-5 w-5 text-teal-600" /> Domestic Help Pass Lookup</CardTitle></CardHeader>
      <CardContent className="divide-y divide-slate-100">
        {(data?.helpers.length ?? 0) === 0 ? <p className="text-xs text-slate-500 py-4">No domestic helpers registered yet.</p> : data?.helpers.map((h) => (
          <div key={h.id} className="py-3 flex items-center justify-between">
            <div><p className="font-bold text-sm text-navy-900">{h.fullName}</p><p className="text-xs text-slate-500">{h.category} · {h.phone}</p></div>
            <Badge variant="teal">{h.passCode}</Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function GuardVehiclesView() {
  const { data } = useQuery({
    queryKey: ["guard-vehicles"],
    queryFn: () => apiFetch<{ vehicles: Array<{ id: string; regNumber: string; vehicleType: string; flat: { flatNumber: string }; stickerCode: string | null }> }>("/api/v1/guard/ops?section=vehicles"),
  });
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><Car className="h-5 w-5 text-navy-900" /> Vehicle Registry</CardTitle></CardHeader>
      <CardContent className="divide-y divide-slate-100">
        {(data?.vehicles.length ?? 0) === 0 ? <p className="text-xs text-slate-500 py-4">No vehicles registered yet.</p> : data?.vehicles.map((v) => (
          <div key={v.id} className="py-3 flex items-center justify-between">
            <div><p className="font-mono font-bold text-sm text-navy-900">{v.regNumber}</p><p className="text-xs text-slate-500">{v.vehicleType} · Sticker {v.stickerCode ?? "—"}</p></div>
            <Badge variant="navy">{v.flat.flatNumber}</Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function GuardEmergencyView() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["guard-sos"],
    queryFn: () => apiFetch<{ alerts: Array<{ id: string; type: string; flatNumber: string | null; message: string | null; status: string; createdAt: string }> }>("/api/v1/guard/ops?section=emergency"),
  });

  async function raise(type: "FIRE" | "MEDICAL" | "SECURITY") {
    await apiFetch("/api/v1/guard/ops", { method: "POST", body: JSON.stringify({ action: "SOS", type }) });
    toast.success(`${type} alert broadcast`);
    await qc.invalidateQueries({ queryKey: ["guard-sos"] });
  }

  async function resolve(id: string) {
    await apiFetch("/api/v1/guard/ops", { method: "POST", body: JSON.stringify({ action: "RESOLVE_SOS", id, status: "RESOLVED" }) });
    toast.success("Alert marked resolved");
    await qc.invalidateQueries({ queryKey: ["guard-sos"] });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {(["FIRE", "MEDICAL", "SECURITY"] as const).map((t) => (
          <Button key={t} variant="danger" className="h-16 font-bold" onClick={() => raise(t)}>
            <AlertTriangle className="h-4 w-4" /> {t}
          </Button>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>Emergency Alerts</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {(data?.alerts.length ?? 0) === 0 ? <p className="text-xs text-slate-500 py-4">No active alerts.</p> : data?.alerts.map((a) => (
            <div key={a.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
              <div><p className="font-bold text-sm text-rose-700">{a.type}{a.flatNumber ? ` · Flat ${a.flatNumber}` : ""}</p><p className="text-xs text-slate-500">{formatISTDateTime(a.createdAt)}</p></div>
              <div className="flex items-center gap-2">
                <Badge variant={statusBadgeVariant(a.status === "ACTIVE" ? "EMERGENCY" : a.status)}>{a.status}</Badge>
                {a.status !== "RESOLVED" && <Button size="sm" variant="accent" onClick={() => resolve(a.id)}>Resolve</Button>}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
