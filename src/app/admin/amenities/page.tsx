"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CalendarDays, Check, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatINR, formatISTDate } from "@/lib/format";

interface AmenitiesResponse {
  amenities: Array<{
    id: string;
    name: string;
    capacity: number | null;
    hourlyRate: number;
    depositAmount: number;
    requiresApproval: boolean;
    bookingCount: number;
  }>;
  bookings: Array<{
    id: string;
    amenityName: string;
    flatNumber: string;
    bookingDate: string;
    startDateTime: string;
    endDateTime: string;
    amount: number;
    status: string;
  }>;
  flats: Array<{ id: string; flatNumber: string }>;
}

export default function AdminAmenitiesPage() {
  const qc = useQueryClient();
  const [amenityModal, setAmenityModal] = useState(false);
  const [bookingModal, setBookingModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [aForm, setAForm] = useState({ name: "", capacity: "50", hourlyRate: "500", depositAmount: "2000", requiresApproval: true });
  const [bForm, setBForm] = useState({
    amenityId: "",
    flatId: "",
    bookingDate: new Date().toISOString().slice(0, 10),
    startHour: "10:00",
    endHour: "12:00",
  });

  const { data } = useQuery({
    queryKey: ["admin-amenities"],
    queryFn: () => apiFetch<AmenitiesResponse>("/api/v1/admin/amenities"),
  });

  async function handleAddAmenity(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/amenities", { method: "POST", body: JSON.stringify({ kind: "AMENITY", ...aForm }) });
      toast.success("Amenity added");
      setAmenityModal(false);
      await qc.invalidateQueries({ queryKey: ["admin-amenities"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save amenity");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddBooking(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/amenities", { method: "POST", body: JSON.stringify({ kind: "BOOKING", ...bForm }) });
      toast.success("Booking reserved (overlap checked!)");
      setBookingModal(false);
      await qc.invalidateQueries({ queryKey: ["admin-amenities"] });
      await qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Booking failed");
    } finally {
      setSaving(false);
    }
  }

  async function updateBooking(id: string, status: "CONFIRMED" | "CANCELLED" | "REJECTED") {
    try {
      await apiFetch("/api/v1/admin/amenities", { method: "PATCH", body: JSON.stringify({ id, status }) });
      toast.success(`Booking ${status.toLowerCase()}`);
      await qc.invalidateQueries({ queryKey: ["admin-amenities"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Amenities & Bookings</h1>
          <p className="text-sm text-slate-500">
            Configure shared facilities with automated overlap prevention and deposits.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setAmenityModal(true)}><Plus className="h-4 w-4" /> Add Amenity</Button>
          <Button variant="accent" onClick={() => setBookingModal(true)}><CalendarDays className="h-4 w-4" /> Book Slot</Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.amenities.map((a) => (
          <Card key={a.id} className="p-5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold text-navy-900">{a.name}</h3>
              <Badge variant={a.requiresApproval ? "warning" : "teal"}>
                {a.requiresApproval ? "Approval" : "Instant"}
              </Badge>
            </div>
            <p className="mt-2 text-xs text-slate-600">
              {formatINR(a.hourlyRate)}/hr · Deposit {formatINR(a.depositAmount)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Capacity {a.capacity ?? "—"} · {a.bookingCount} bookings
            </p>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <CardHeader><CardTitle>Reservations ({data?.bookings.length ?? 0})</CardTitle></CardHeader>
        {(data?.bookings.length ?? 0) === 0 ? (
          <div className="p-6"><EmptyState icon={CalendarDays} title="No bookings yet" description="Create a reservation to test slot overlap detection." actionLabel="Book Slot" onAction={() => setBookingModal(true)} /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-y border-slate-200">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Amenity</th>
                  <th className="px-5 py-3 text-left font-semibold">Flat</th>
                  <th className="px-5 py-3 text-left font-semibold">Date & Slot</th>
                  <th className="px-5 py-3 text-right font-semibold">Fee</th>
                  <th className="px-5 py-3 text-left font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="px-5 py-3 font-medium text-navy-900">{b.amenityName}</td>
                    <td className="px-5 py-3"><Badge variant="navy">{b.flatNumber}</Badge></td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {formatISTDate(b.bookingDate)} · {new Date(b.startDateTime).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}–{new Date(b.endDateTime).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold">{formatINR(b.amount)}</td>
                    <td className="px-5 py-3"><Badge variant={statusBadgeVariant(b.status)}>{b.status}</Badge></td>
                    <td className="px-5 py-3 text-right whitespace-nowrap space-x-1">
                      {b.status === "PENDING" && (
                        <>
                          <Button size="sm" variant="accent" onClick={() => updateBooking(b.id, "CONFIRMED")}><Check className="h-3.5 w-3.5" /></Button>
                          <Button size="sm" variant="outline" onClick={() => updateBooking(b.id, "REJECTED")}><X className="h-3.5 w-3.5 text-rose-600" /></Button>
                        </>
                      )}
                      {b.status === "CONFIRMED" && (
                        <Button size="sm" variant="ghost" onClick={() => updateBooking(b.id, "CANCELLED")}>Cancel</Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={amenityModal} onClose={() => setAmenityModal(false)} title="Add Shared Amenity">
        <form onSubmit={handleAddAmenity} className="space-y-4">
          <div><Label>Amenity Name</Label><Input value={aForm.name} onChange={(e) => setAForm({ ...aForm, name: e.target.value })} placeholder="Rooftop Party Deck" required /></div>
          <div className="grid grid-cols-3 gap-3">
            <div><Label>Capacity</Label><Input type="number" value={aForm.capacity} onChange={(e) => setAForm({ ...aForm, capacity: e.target.value })} /></div>
            <div><Label>Rate (₹/hr)</Label><Input type="number" value={aForm.hourlyRate} onChange={(e) => setAForm({ ...aForm, hourlyRate: e.target.value })} /></div>
            <div><Label>Deposit (₹)</Label><Input type="number" value={aForm.depositAmount} onChange={(e) => setAForm({ ...aForm, depositAmount: e.target.value })} /></div>
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={aForm.requiresApproval} onChange={(e) => setAForm({ ...aForm, requiresApproval: e.target.checked })} />
            <span>Require admin approval before confirmation</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAmenityModal(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Save</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={bookingModal} onClose={() => setBookingModal(false)} title="Reserve Amenity Slot">
        <form onSubmit={handleAddBooking} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Amenity</Label>
              <Select value={bForm.amenityId} onChange={(e) => setBForm({ ...bForm, amenityId: e.target.value })} required>
                <option value="">Select...</option>
                {data?.amenities.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            </div>
            <div>
              <Label>Flat</Label>
              <Select value={bForm.flatId} onChange={(e) => setBForm({ ...bForm, flatId: e.target.value })} required>
                <option value="">Select...</option>
                {data?.flats.map((f) => <option key={f.id} value={f.id}>{f.flatNumber}</option>)}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><Label>Date</Label><Input type="date" value={bForm.bookingDate} onChange={(e) => setBForm({ ...bForm, bookingDate: e.target.value })} required /></div>
            <div><Label>Start</Label><Input type="time" value={bForm.startHour} onChange={(e) => setBForm({ ...bForm, startHour: e.target.value })} required /></div>
            <div><Label>End</Label><Input type="time" value={bForm.endHour} onChange={(e) => setBForm({ ...bForm, endHour: e.target.value })} required /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setBookingModal(false)}>Cancel</Button>
            <Button type="submit" variant="accent" isLoading={saving}>Confirm Slot</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
