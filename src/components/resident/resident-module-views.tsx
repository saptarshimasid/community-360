"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Car,
  Check,
  CreditCard,
  FileText,
  Megaphone,
  Package,
  Phone,
  Plus,
  UserCheck,
  Users,
  Vote,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatINR, formatISTDate, formatISTDateTime } from "@/lib/format";

export function ResidentModuleView({ section }: { section: string }) {
  switch (section) {
    case "visitors":
      return <ResidentVisitorsView />;
    case "deliveries":
      return <ResidentDeliveriesView />;
    case "payments":
    case "invoices":
      return <ResidentBillingView mode={section} />;
    case "complaints":
      return <ResidentComplaintsView />;
    case "amenities":
      return <ResidentAmenitiesView />;
    case "community":
      return <ResidentCommunityView />;
    case "polls":
      return <ResidentPollsView />;
    case "domestic-help":
      return <ResidentHelpersView />;
    case "vehicles":
      return <ResidentVehiclesView />;
    case "documents":
      return <ResidentDocumentsView />;
    case "emergency":
      return <ResidentEmergencyView />;
    default:
      return (
        <EmptyState
          icon={AlertTriangle}
          title="Module not found"
          description="Select an option from the menu."
        />
      );
  }
}

function ResidentVisitorsView() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ visitorName: "", visitorPhone: "", category: "GUEST", validHours: "24", vehicleNo: "" });

  const { data } = useQuery({
    queryKey: ["res-visitors"],
    queryFn: () =>
      apiFetch<{
        invites: Array<{ id: string; visitorName: string; category: string; accessCode: string; flatNumber: string; validUntil: string; status: string }>;
        logs: Array<{ id: string; visitorName: string; category: string; status: string; flatNumber: string; checkedInAt: string | null }>;
      }>("/api/v1/resident/visitors"),
  });

  async function createInvite(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ invite: { accessCode: string } }>("/api/v1/resident/visitors", {
        method: "POST",
        body: JSON.stringify(form),
      });
      toast.success(`Invite created! Gate code: ${res.invite.accessCode}`);
      setOpen(false);
      setForm({ visitorName: "", visitorPhone: "", category: "GUEST", validHours: "24", vehicleNo: "" });
      await qc.invalidateQueries({ queryKey: ["res-visitors"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create invite");
    } finally {
      setSaving(false);
    }
  }

  async function decide(id: string, decision: "APPROVED" | "REJECTED") {
    await apiFetch("/api/v1/resident/visitors", { method: "PATCH", body: JSON.stringify({ id, decision }) });
    toast.success(`Visitor ${decision.toLowerCase()}`);
    await qc.invalidateQueries({ queryKey: ["res-visitors"] });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Visitors & Pre-Approvals</h1>
          <p className="text-sm text-slate-500">Generate 6-digit gate pass codes and approve arrivals.</p>
        </div>
        <Button variant="accent" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Pre-Approve Visitor</Button>
      </div>

      <Card>
        <CardHeader><CardTitle>Active Invites & Gate Codes</CardTitle></CardHeader>
        <CardContent className="space-y-2.5">
          {(data?.invites.length ?? 0) === 0 ? (
            <EmptyState icon={UserCheck} title="No active invites" description="Create a pre-approved visitor code for quick gate entry." actionLabel="Pre-Approve Visitor" onAction={() => setOpen(true)} />
          ) : (
            data?.invites.map((i) => (
              <div key={i.id} className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-navy-900">{i.visitorName}</p>
                  <p className="text-xs text-slate-500">{i.category} · Valid until {formatISTDateTime(i.validUntil)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-lg bg-navy-900 px-3 py-1.5 font-mono text-sm font-bold tracking-widest text-teal-300">
                    {i.accessCode}
                  </span>
                  <Badge variant={statusBadgeVariant(i.status)}>{i.status}</Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recent Gate Activity</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {(data?.logs.length ?? 0) === 0 ? (
            <p className="text-xs text-slate-400 py-3">No visitor activity for your flat yet.</p>
          ) : (
            data?.logs.map((l) => (
              <div key={l.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-navy-900">{l.visitorName}</p>
                  <p className="text-xs text-slate-500">{l.category} · {l.checkedInAt ? formatISTDateTime(l.checkedInAt) : "Pending"}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={statusBadgeVariant(l.status)}>{l.status}</Badge>
                  {l.status === "PENDING_APPROVAL" && (
                    <>
                      <Button size="sm" variant="accent" onClick={() => decide(l.id, "APPROVED")}><Check className="h-3.5 w-3.5" /></Button>
                      <Button size="sm" variant="outline" onClick={() => decide(l.id, "REJECTED")}><X className="h-3.5 w-3.5 text-rose-600" /></Button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} title="Pre-Approve Visitor">
        <form onSubmit={createInvite} className="space-y-4">
          <div><Label>Visitor Name</Label><Input value={form.visitorName} onChange={(e) => setForm({ ...form, visitorName: e.target.value })} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category</Label>
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="GUEST">Guest</option>
                <option value="CAB">Cab</option>
                <option value="FOOD_DELIVERY">Food Delivery</option>
                <option value="COURIER">Courier</option>
                <option value="TECHNICIAN">Technician</option>
              </Select>
            </div>
            <div><Label>Valid Hours</Label><Input type="number" min={1} max={168} value={form.validHours} onChange={(e) => setForm({ ...form, validHours: e.target.value })} required /></div>
          </div>
          <div><Label>Vehicle No. (Optional)</Label><Input value={form.vehicleNo} onChange={(e) => setForm({ ...form, vehicleNo: e.target.value })} /></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent" isLoading={saving}>Generate Gate Code</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

function ResidentDeliveriesView() {
  const { data } = useQuery({
    queryKey: ["res-visitors"],
    queryFn: () =>
      apiFetch<{
        deliveries: Array<{ id: string; carrier: string; recipientName: string | null; flatNumber: string; collectionOtp: string | null; receivedAt: string; collectedAt: string | null }>;
      }>("/api/v1/resident/visitors"),
  });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-navy-900">Deliveries & Parcels</h1>
      {(data?.deliveries.length ?? 0) === 0 ? (
        <EmptyState icon={Package} title="No deliveries yet" description="Parcels received at the gate will appear here with your pickup OTP." />
      ) : (
        <div className="space-y-3">
          {data?.deliveries.map((d) => (
            <Card key={d.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-navy-900">{d.carrier}</p>
                <p className="text-xs text-slate-500">Received {formatISTDateTime(d.receivedAt)}</p>
              </div>
              <div className="flex items-center gap-3">
                {d.collectionOtp && !d.collectedAt && (
                  <span className="rounded-lg bg-teal-50 px-3 py-1 font-mono text-sm font-bold text-teal-700">
                    OTP: {d.collectionOtp}
                  </span>
                )}
                <Badge variant={d.collectedAt ? "success" : "warning"}>{d.collectedAt ? "Collected" : "At Gate"}</Badge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ResidentBillingView({ mode }: { mode: "payments" | "invoices" }) {
  const qc = useQueryClient();
  const [payModal, setPayModal] = useState<{ id: string; invoiceNumber: string; balance: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ mode: "UPI", referenceNumber: "", amount: "" });

  const { data } = useQuery({
    queryKey: ["res-billing"],
    queryFn: () =>
      apiFetch<{
        paymentInfo: { bankName: string | null; bankAccountMasked: string | null; bankIfsc: string | null; upiId: string | null } | null;
        invoices: Array<{ id: string; invoiceNumber: string; billingMonth: string; flatNumber: string; dueDate: string; totalAmount: number; paidAmount: number; balance: number; status: string }>;
        payments: Array<{ id: string; amount: number; mode: string; status: string; referenceNumber: string | null; receiptNumber: string | null; invoiceNumber: string; createdAt: string }>;
      }>("/api/v1/resident/billing"),
  });

  async function submitOffline(e: React.FormEvent) {
    e.preventDefault();
    if (!payModal) return;
    setSaving(true);
    try {
      await apiFetch("/api/v1/resident/billing", {
        method: "POST",
        body: JSON.stringify({ invoiceId: payModal.id, amount: Number(form.amount), mode: form.mode, referenceNumber: form.referenceNumber }),
      });
      toast.success("Payment proof submitted! Treasurer will verify & issue receipt.");
      setPayModal(null);
      await qc.invalidateQueries({ queryKey: ["res-billing"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">{mode === "invoices" ? "Monthly Invoices" : "Maintenance Payments"}</h1>
        <p className="text-sm text-slate-500">Invoices are marked paid only after verified gateway webhook or treasurer confirmation.</p>
      </div>

      {data?.paymentInfo?.upiId && (
        <Card className="p-4 bg-navy-50/60 border-navy-100">
          <p className="text-xs font-semibold text-navy-900">Society Payment Details (Offline / UPI Transfer)</p>
          <p className="text-xs text-slate-600 mt-1">
            UPI: <strong className="font-mono">{data.paymentInfo.upiId}</strong>
            {data.paymentInfo.bankName && ` · ${data.paymentInfo.bankName} (${data.paymentInfo.bankAccountMasked ?? ""}) IFSC: ${data.paymentInfo.bankIfsc ?? ""}`}
          </p>
        </Card>
      )}

      <Card className="overflow-hidden">
        <CardHeader><CardTitle>Invoices</CardTitle></CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-y border-slate-200">
              <tr>
                <th className="px-5 py-3 text-left font-semibold">Invoice</th>
                <th className="px-5 py-3 text-left font-semibold">Month</th>
                <th className="px-5 py-3 text-right font-semibold">Total</th>
                <th className="px-5 py-3 text-right font-semibold">Balance</th>
                <th className="px-5 py-3 text-left font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.invoices.length ?? 0) === 0 ? (
                <tr><td colSpan={6} className="px-5 py-6 text-center text-xs text-slate-400">No invoices billed yet.</td></tr>
              ) : (
                data?.invoices.map((i) => (
                  <tr key={i.id}>
                    <td className="px-5 py-3 font-mono text-xs">{i.invoiceNumber}</td>
                    <td className="px-5 py-3 text-xs">{i.billingMonth}</td>
                    <td className="px-5 py-3 text-right font-semibold">{formatINR(i.totalAmount)}</td>
                    <td className="px-5 py-3 text-right">{formatINR(i.balance)}</td>
                    <td className="px-5 py-3"><Badge variant={statusBadgeVariant(i.status)}>{i.status}</Badge></td>
                    <td className="px-5 py-3 text-right">
                      {i.balance > 0 && (
                        <Button size="sm" variant="accent" onClick={() => { setPayModal({ id: i.id, invoiceNumber: i.invoiceNumber, balance: i.balance }); setForm({ mode: "UPI", referenceNumber: "", amount: String(i.balance) }); }}>
                          <CreditCard className="h-3.5 w-3.5" /> Submit Payment
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader><CardTitle>Receipts & Transaction History</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {(data?.payments.length ?? 0) === 0 ? (
            <p className="text-xs text-slate-400 py-2">No transactions yet.</p>
          ) : (
            data?.payments.map((p) => (
              <div key={p.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-navy-900">{p.receiptNumber ?? "Awaiting Verification"} · {p.mode}</p>
                  <p className="text-slate-500">Ref: {p.referenceNumber ?? "—"} · {formatISTDate(p.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold">{formatINR(p.amount)}</span>
                  <Badge variant={statusBadgeVariant(p.status)}>{p.status.replace(/_/g, " ")}</Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(payModal)} onClose={() => setPayModal(null)} title="Submit Offline Payment Details">
        <form onSubmit={submitOffline} className="space-y-4">
          <p className="text-xs text-slate-500">Invoice: <strong>{payModal?.invoiceNumber}</strong></p>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Amount (₹)</Label><Input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required /></div>
            <div>
              <Label>Mode</Label>
              <Select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="CHEQUE">Cheque</option>
                <option value="CASH">Cash</option>
              </Select>
            </div>
          </div>
          <div><Label>UTR / Reference No.</Label><Input value={form.referenceNumber} onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })} placeholder="421098765432" required /></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setPayModal(null)}>Cancel</Button>
            <Button type="submit" variant="accent" isLoading={saving}>Submit for Verification</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

function ResidentComplaintsView() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ category: "PLUMBING", priority: "MEDIUM", title: "", description: "" });

  const { data } = useQuery({
    queryKey: ["res-complaints"],
    queryFn: () => apiFetch<{ complaints: Array<{ id: string; ticketNumber: string; title: string; category: string; status: string; createdAt: string }> }>("/api/v1/resident/services?section=complaints"),
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/resident/services", { method: "POST", body: JSON.stringify({ action: "COMPLAINT", ...form }) });
      toast.success("Complaint ticket submitted");
      setOpen(false);
      setForm({ category: "PLUMBING", priority: "MEDIUM", title: "", description: "" });
      await qc.invalidateQueries({ queryKey: ["res-complaints"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">Help Desk Tickets</h1>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Raise Complaint</Button>
      </div>
      {(data?.complaints.length ?? 0) === 0 ? (
        <EmptyState icon={Wrench} title="No tickets raised" description="Need plumbing, lift, or electrical help? Raise a ticket." actionLabel="Raise Complaint" onAction={() => setOpen(true)} />
      ) : (
        <div className="space-y-3">
          {data?.complaints.map((c) => (
            <Card key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-navy-900">{c.title}</p>
                <p className="text-xs text-slate-500">{c.ticketNumber} · {c.category} · {formatISTDate(c.createdAt)}</p>
              </div>
              <Badge variant={statusBadgeVariant(c.status)}>{c.status}</Badge>
            </Card>
          ))}
        </div>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} title="Submit Complaint">
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category</Label>
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="PLUMBING">Plumbing</option>
                <option value="ELECTRICITY">Electricity</option>
                <option value="LIFT">Lift</option>
                <option value="HOUSEKEEPING">Housekeeping</option>
                <option value="SECURITY">Security</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>
            <div>
              <Label>Priority</Label>
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option>
              </Select>
            </div>
          </div>
          <div><Label>Title</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
          <div><Label>Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required /></div>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" isLoading={saving}>Submit</Button></div>
        </form>
      </Dialog>
    </div>
  );
}

function ResidentAmenitiesView() {
  const qc = useQueryClient();
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [bForm, setBForm] = useState({ bookingDate: new Date().toISOString().slice(0, 10), startHour: "17:00", endHour: "19:00" });

  const { data } = useQuery({
    queryKey: ["res-amenities"],
    queryFn: () =>
      apiFetch<{
        amenities: Array<{ id: string; name: string; capacity: number | null; hourlyRate: number; requiresApproval: boolean }>;
        bookings: Array<{ id: string; amenityName: string; bookingDate: string; amount: number; status: string }>;
      }>("/api/v1/resident/services?section=amenities"),
  });

  async function book(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return;
    setSaving(true);
    try {
      await apiFetch("/api/v1/resident/services", { method: "POST", body: JSON.stringify({ action: "BOOK_AMENITY", amenityId: target.id, ...bForm }) });
      toast.success("Booking submitted!");
      setTarget(null);
      await qc.invalidateQueries({ queryKey: ["res-amenities"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Slot unavailable");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-navy-900">Amenities & Booking</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.amenities.map((a) => (
          <Card key={a.id} className="p-5 flex flex-col justify-between gap-4">
            <div>
              <h3 className="font-semibold text-navy-900">{a.name}</h3>
              <p className="text-xs text-slate-500 mt-1">{formatINR(a.hourlyRate)}/hr · Cap {a.capacity ?? "—"}</p>
            </div>
            <Button size="sm" variant="accent" onClick={() => setTarget({ id: a.id, name: a.name })}><CalendarDays className="h-4 w-4" /> Book Slot</Button>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>My Bookings</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {(data?.bookings.length ?? 0) === 0 ? <p className="text-xs text-slate-400">No bookings yet.</p> : data?.bookings.map((b) => (
            <div key={b.id} className="py-2.5 flex items-center justify-between text-xs">
              <span><strong>{b.amenityName}</strong> · {formatISTDate(b.bookingDate)}</span>
              <div className="flex items-center gap-2"><span>{formatINR(b.amount)}</span><Badge variant={statusBadgeVariant(b.status)}>{b.status}</Badge></div>
            </div>
          ))}
        </CardContent>
      </Card>
      <Dialog open={Boolean(target)} onClose={() => setTarget(null)} title={`Book ${target?.name ?? ""}`}>
        <form onSubmit={book} className="space-y-4">
          <div><Label>Date</Label><Input type="date" value={bForm.bookingDate} onChange={(e) => setBForm({ ...bForm, bookingDate: e.target.value })} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Start</Label><Input type="time" value={bForm.startHour} onChange={(e) => setBForm({ ...bForm, startHour: e.target.value })} required /></div>
            <div><Label>End</Label><Input type="time" value={bForm.endHour} onChange={(e) => setBForm({ ...bForm, endHour: e.target.value })} required /></div>
          </div>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setTarget(null)}>Cancel</Button><Button type="submit" variant="accent" isLoading={saving}>Reserve</Button></div>
        </form>
      </Dialog>
    </div>
  );
}

function ResidentCommunityView() {
  const { data } = useQuery({
    queryKey: ["res-community"],
    queryFn: () =>
      apiFetch<{ announcements: Array<{ id: string; type: string; title: string; body: string; isPinned: boolean; publishedAt: string }> }>("/api/v1/resident/services?section=community"),
  });
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-navy-900">Community Noticeboard</h1>
      {(data?.announcements.length ?? 0) === 0 ? (
        <EmptyState icon={Megaphone} title="No notices yet" description="Society updates and event notices appear here." />
      ) : (
        <div className="space-y-3">
          {data?.announcements.map((a) => (
            <Card key={a.id} className="p-5">
              <div className="flex items-center gap-2 mb-2">
                <Badge variant={a.isPinned ? "teal" : "navy"}>{a.type}</Badge>
                <span className="text-xs text-slate-400">{formatISTDateTime(a.publishedAt)}</span>
              </div>
              <h3 className="font-semibold text-navy-900">{a.title}</h3>
              <p className="mt-1.5 text-sm text-slate-600 whitespace-pre-line">{a.body}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ResidentPollsView() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["res-polls"],
    queryFn: () =>
      apiFetch<{
        polls: Array<{ id: string; title: string; description: string | null; closesAt: string; totalVotes: number; hasVoted: boolean; options: Array<{ id: string; label: string; votes: number }> }>;
      }>("/api/v1/resident/services?section=polls"),
  });

  async function vote(pollId: string, optionId: string) {
    try {
      await apiFetch("/api/v1/resident/services", { method: "POST", body: JSON.stringify({ action: "VOTE", pollId, optionId }) });
      toast.success("Your flat's vote has been recorded!");
      await qc.invalidateQueries({ queryKey: ["res-polls"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not vote");
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-navy-900">Polls & Surveys</h1>
      {(data?.polls.length ?? 0) === 0 ? (
        <EmptyState icon={Vote} title="No active polls" description="Check back when the committee opens a community poll." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data?.polls.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <CardTitle>{p.title}</CardTitle>
                <CardDescription>Closes {formatISTDate(p.closesAt)} · {p.totalVotes} votes</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {p.options.map((o) => {
                  const pct = p.totalVotes > 0 ? Math.round((o.votes / p.totalVotes) * 100) : 0;
                  return p.hasVoted ? (
                    <div key={o.id} className="space-y-1 text-xs">
                      <div className="flex justify-between"><span>{o.label}</span><span>{pct}% ({o.votes})</span></div>
                      <div className="h-2 bg-slate-100 rounded-full"><div className="h-full bg-teal-600 rounded-full" style={{ width: `${pct}%` }} /></div>
                    </div>
                  ) : (
                    <Button key={o.id} variant="outline" className="w-full justify-start" onClick={() => vote(p.id, o.id)}>
                      {o.label}
                    </Button>
                  );
                })}
                {p.hasVoted && <Badge variant="success" className="mt-2">Voted</Badge>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ResidentHelpersView() {
  const { data } = useQuery({
    queryKey: ["res-helpers"],
    queryFn: () => apiFetch<{ helpers: Array<{ id: string; fullName: string; category: string; passCode: string; isVerified: boolean }> }>("/api/v1/resident/services?section=helpers"),
  });
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-navy-900">Domestic Help Directory</h1>
      {(data?.helpers.length ?? 0) === 0 ? (
        <EmptyState icon={Users} title="No registered helpers yet" description="Verified maids, cooks, drivers, and cleaners registered by the society will appear here." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {data?.helpers.map((h) => (
            <Card key={h.id} className="p-4 flex items-center justify-between">
              <div><p className="font-semibold text-navy-900">{h.fullName}</p><p className="text-xs text-slate-500">{h.category} · Pass {h.passCode}</p></div>
              <Badge variant={h.isVerified ? "success" : "warning"}>{h.isVerified ? "Verified" : "Pending"}</Badge>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ResidentVehiclesView() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ regNumber: "", vehicleType: "CAR", makeModel: "", color: "" });

  const { data } = useQuery({
    queryKey: ["res-vehicles"],
    queryFn: () => apiFetch<{ vehicles: Array<{ id: string; regNumber: string; vehicleType: string; makeModel: string | null; stickerCode: string | null; parkingSlot: { slotCode: string } | null }> }>("/api/v1/resident/services?section=vehicles"),
  });

  async function addVehicle(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/resident/services", { method: "POST", body: JSON.stringify({ action: "ADD_VEHICLE", ...form }) });
      toast.success("Vehicle registered with sticker code");
      setOpen(false);
      setForm({ regNumber: "", vehicleType: "CAR", makeModel: "", color: "" });
      await qc.invalidateQueries({ queryKey: ["res-vehicles"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to register");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">My Vehicles & Parking</h1>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Add Vehicle</Button>
      </div>
      {(data?.vehicles.length ?? 0) === 0 ? (
        <EmptyState icon={Car} title="No vehicles registered" description="Register your car or two-wheeler for gate sticker verification." actionLabel="Add Vehicle" onAction={() => setOpen(true)} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {data?.vehicles.map((v) => (
            <Card key={v.id} className="p-4 flex items-center justify-between">
              <div><p className="font-mono font-bold text-navy-900">{v.regNumber}</p><p className="text-xs text-slate-500">{v.vehicleType} · {v.makeModel ?? "—"}</p></div>
              <Badge variant="teal">{v.stickerCode ?? v.parkingSlot?.slotCode ?? "Active"}</Badge>
            </Card>
          ))}
        </div>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} title="Register Vehicle">
        <form onSubmit={addVehicle} className="space-y-4">
          <div><Label>Registration Number</Label><Input value={form.regNumber} onChange={(e) => setForm({ ...form, regNumber: e.target.value })} placeholder="KA01AB1234" required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Type</Label>
              <Select value={form.vehicleType} onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}>
                <option value="CAR">Car</option><option value="TWO_WHEELER">Two Wheeler</option><option value="EV_CAR">EV Car</option><option value="EV_TWO_WHEELER">EV Two Wheeler</option>
              </Select>
            </div>
            <div><Label>Make / Model</Label><Input value={form.makeModel} onChange={(e) => setForm({ ...form, makeModel: e.target.value })} placeholder="Honda City" /></div>
          </div>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" isLoading={saving}>Save</Button></div>
        </form>
      </Dialog>
    </div>
  );
}

function ResidentDocumentsView() {
  const { data } = useQuery({
    queryKey: ["res-docs"],
    queryFn: () => apiFetch<{ documents: Array<{ id: string; title: string; category: string; createdAt: string }> }>("/api/v1/resident/services?section=documents"),
  });
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-navy-900">Society Documents</h1>
      {(data?.documents.length ?? 0) === 0 ? (
        <EmptyState icon={FileText} title="No shared documents" description="Published society bylaws, circulars, and safety certificates appear here." />
      ) : (
        <div className="space-y-3">
          {data?.documents.map((d) => (
            <Card key={d.id} className="p-4 flex items-center justify-between">
              <div><p className="font-semibold text-navy-900">{d.title}</p><p className="text-xs text-slate-500">{d.category} · {formatISTDate(d.createdAt)}</p></div>
              <Badge variant="navy">Available</Badge>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ResidentEmergencyView() {
  const qc = useQueryClient();
  const [sending, setSending] = useState(false);

  const { data } = useQuery({
    queryKey: ["res-emergency"],
    queryFn: () =>
      apiFetch<{
        society: { name: string; phone: string | null } | null;
        alerts: Array<{ id: string; type: string; status: string; createdAt: string }>;
      }>("/api/v1/resident/services?section=emergency"),
  });

  async function trigger(type: "FIRE" | "MEDICAL" | "SECURITY" | "LIFT_TRAP") {
    setSending(true);
    try {
      await apiFetch("/api/v1/resident/services", { method: "POST", body: JSON.stringify({ action: "SOS", type }) });
      toast.success(`${type} alert sent to security & admins!`);
      await qc.invalidateQueries({ queryKey: ["res-emergency"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send alert");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
        <h1 className="text-xl font-bold text-rose-800 flex items-center gap-2"><AlertTriangle className="h-5 w-5" /> Emergency SOS Assistance</h1>
        <p className="text-xs text-rose-700 mt-1">
          Sends an immediate alert to society security guards and admins. This does <strong>not</strong> replace national emergency services — dial <strong>112</strong> (India), <strong>100</strong> (Police), <strong>101</strong> (Fire), or <strong>108</strong> (Ambulance).
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {(["FIRE", "MEDICAL", "SECURITY", "LIFT_TRAP"] as const).map((t) => (
          <Button key={t} variant="danger" size="lg" className="h-20 text-base font-bold" disabled={sending} onClick={() => trigger(t)}>
            <AlertTriangle className="h-5 w-5" /> {t.replace("_", " ")}
          </Button>
        ))}
      </div>

      <Card className="p-4 flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-navy-900">{data?.society?.name ?? "Society"} Office</p>
          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5"><Phone className="h-3.5 w-3.5" /> {data?.society?.phone ?? "—"}</p>
        </div>
        <Badge variant="navy">24×7 Security Desk</Badge>
      </Card>

      {(data?.alerts.length ?? 0) > 0 && (
        <Card>
          <CardHeader><CardTitle>My Recent Alerts</CardTitle></CardHeader>
          <CardContent className="divide-y divide-slate-100">
            {data?.alerts.map((a) => (
              <div key={a.id} className="py-2 flex items-center justify-between text-xs">
                <span><strong>{a.type}</strong> · {formatISTDateTime(a.createdAt)}</span>
                <Badge variant={statusBadgeVariant(a.status === "ACTIVE" ? "EMERGENCY" : a.status)}>{a.status}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
