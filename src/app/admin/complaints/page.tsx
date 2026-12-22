"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatISTDateTime } from "@/lib/format";

interface ComplaintsResponse {
  complaints: Array<{
    id: string;
    ticketNumber: string;
    category: string;
    priority: string;
    title: string;
    description: string;
    status: string;
    flatNumber: string;
    reporterName: string;
    createdAt: string;
  }>;
  flats: Array<{ id: string; flatNumber: string }>;
}

export default function AdminComplaintsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    flatId: "",
    category: "PLUMBING",
    priority: "MEDIUM",
    title: "",
    description: "",
  });

  const { data, isLoading } = useQuery({
    queryKey: ["admin-complaints"],
    queryFn: () => apiFetch<ComplaintsResponse>("/api/v1/admin/complaints"),
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/complaints", {
        method: "POST",
        body: JSON.stringify({ ...form, flatId: form.flatId || null }),
      });
      toast.success("Complaint ticket created");
      setOpen(false);
      setForm({ flatId: "", category: "PLUMBING", priority: "MEDIUM", title: "", description: "" });
      await qc.invalidateQueries({ queryKey: ["admin-complaints"] });
      await qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create ticket");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, status: string) {
    try {
      await apiFetch("/api/v1/admin/complaints", {
        method: "PATCH",
        body: JSON.stringify({ id, status }),
      });
      toast.success(`Ticket updated to ${status}`);
      await qc.invalidateQueries({ queryKey: ["admin-complaints"] });
      await qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Help Desk & Complaints</h1>
          <p className="text-sm text-slate-500">
            Track maintenance issues, priorities, and resolution statuses.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> New Ticket</Button>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading tickets...</div>
        ) : (data?.complaints.length ?? 0) === 0 ? (
          <div className="p-6">
            <EmptyState icon={Wrench} title="No complaints" description="All quiet across the society." actionLabel="Create Ticket" onAction={() => setOpen(true)} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Ticket</th>
                  <th className="px-5 py-3 text-left font-semibold">Issue</th>
                  <th className="px-5 py-3 text-left font-semibold">Flat</th>
                  <th className="px-5 py-3 text-left font-semibold">Priority</th>
                  <th className="px-5 py-3 text-left font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.complaints.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs text-navy-900">
                      {c.ticketNumber}
                      <span className="block text-[10px] text-slate-400 font-sans">{formatISTDateTime(c.createdAt)}</span>
                    </td>
                    <td className="px-5 py-3 max-w-xs">
                      <p className="font-semibold text-navy-900 truncate">{c.title}</p>
                      <p className="text-xs text-slate-500 truncate">{c.category} · {c.reporterName}</p>
                    </td>
                    <td className="px-5 py-3"><Badge variant="navy">{c.flatNumber}</Badge></td>
                    <td className="px-5 py-3">
                      <Badge variant={c.priority === "HIGH" || c.priority === "URGENT" ? "danger" : "neutral"}>{c.priority}</Badge>
                    </td>
                    <td className="px-5 py-3"><Badge variant={statusBadgeVariant(c.status)}>{c.status.replace(/_/g, " ")}</Badge></td>
                    <td className="px-5 py-3 text-right">
                      <Select
                        value={c.status}
                        onChange={(e) => updateStatus(c.id, e.target.value)}
                        className="h-8 w-36 text-xs inline-block"
                      >
                        <option value="SUBMITTED">Submitted</option>
                        <option value="ACKNOWLEDGED">Acknowledged</option>
                        <option value="ASSIGNED">Assigned</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="ON_HOLD">On Hold</option>
                        <option value="RESOLVED">Resolved</option>
                        <option value="CLOSED">Closed</option>
                      </Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} title="Create Help Desk Ticket">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>Flat</Label>
              <Select value={form.flatId} onChange={(e) => setForm({ ...form, flatId: e.target.value })}>
                <option value="">Common Area</option>
                {data?.flats.map((f) => <option key={f.id} value={f.id}>{f.flatNumber}</option>)}
              </Select>
            </div>
            <div>
              <Label>Category</Label>
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="LIFT">Lift</option>
                <option value="ELECTRICITY">Electricity</option>
                <option value="WATER_SUPPLY">Water Supply</option>
                <option value="PLUMBING">Plumbing</option>
                <option value="SECURITY">Security</option>
                <option value="HOUSEKEEPING">Housekeeping</option>
                <option value="GARBAGE">Garbage</option>
                <option value="PARKING">Parking</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>
            <div>
              <Label>Priority</Label>
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </Select>
            </div>
          </div>
          <div><Label>Title</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
          <div><Label>Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required /></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Create Ticket</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
