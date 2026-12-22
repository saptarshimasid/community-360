"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Shield } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatINR } from "@/lib/format";

interface StaffRow {
  id: string;
  employeeCode: string;
  fullName: string;
  phone: string;
  department: string;
  designation: string;
  shift: string | null;
  monthlySalary: number | null;
  isActive: boolean;
  todayStatus: string;
}

export default function AdminStaffPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    department: "Security",
    designation: "Security Guard",
    shift: "Morning (6AM–2PM)",
    monthlySalary: "18000",
  });

  const { data, isLoading } = useQuery({
    queryKey: ["admin-staff"],
    queryFn: () => apiFetch<{ staff: StaffRow[] }>("/api/v1/admin/staff"),
  });

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/staff", { method: "POST", body: JSON.stringify(form) });
      toast.success("Staff member added");
      setOpen(false);
      setForm({ fullName: "", phone: "", department: "Security", designation: "Security Guard", shift: "Morning (6AM–2PM)", monthlySalary: "18000" });
      await qc.invalidateQueries({ queryKey: ["admin-staff"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add staff");
    } finally {
      setSaving(false);
    }
  }

  async function markAttendance(id: string, attendanceStatus: "PRESENT" | "ABSENT" | "ON_LEAVE") {
    try {
      await apiFetch("/api/v1/admin/staff", { method: "PATCH", body: JSON.stringify({ id, attendanceStatus }) });
      toast.success(`Attendance marked ${attendanceStatus}`);
      await qc.invalidateQueries({ queryKey: ["admin-staff"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Staff & Attendance</h1>
          <p className="text-sm text-slate-500">Manage security guards, housekeeping, technicians, shifts, and daily attendance.</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Add Staff</Button>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading staff...</div>
        ) : (data?.staff.length ?? 0) === 0 ? (
          <div className="p-6"><EmptyState icon={Shield} title="No staff added yet" description="Add guards, housekeeping, or technicians to track shifts and attendance." actionLabel="Add Staff" onAction={() => setOpen(true)} /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Employee</th>
                  <th className="px-5 py-3 text-left font-semibold">Department</th>
                  <th className="px-5 py-3 text-left font-semibold">Shift</th>
                  <th className="px-5 py-3 text-right font-semibold">Salary</th>
                  <th className="px-5 py-3 text-left font-semibold">Today</th>
                  <th className="px-5 py-3 text-right font-semibold">Mark Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.staff.map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3">
                      <p className="font-semibold text-navy-900">{s.fullName}</p>
                      <p className="text-xs text-slate-500">{s.employeeCode} · {s.phone}</p>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700">{s.department}<span className="block text-slate-400">{s.designation}</span></td>
                    <td className="px-5 py-3 text-xs text-slate-600">{s.shift ?? "—"}</td>
                    <td className="px-5 py-3 text-right text-xs font-medium">{s.monthlySalary ? formatINR(s.monthlySalary) : "—"}</td>
                    <td className="px-5 py-3"><Badge variant={statusBadgeVariant(s.todayStatus === "PRESENT" ? "APPROVED" : s.todayStatus === "ABSENT" ? "REJECTED" : "PENDING")}>{s.todayStatus.replace(/_/g, " ")}</Badge></td>
                    <td className="px-5 py-3 text-right whitespace-nowrap space-x-1">
                      <Button size="sm" variant="accent" onClick={() => markAttendance(s.id, "PRESENT")}>P</Button>
                      <Button size="sm" variant="outline" onClick={() => markAttendance(s.id, "ABSENT")}>A</Button>
                      <Button size="sm" variant="ghost" onClick={() => markAttendance(s.id, "ON_LEAVE")}>L</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} title="Add Staff Member">
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Full Name</Label><Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required /></div>
            <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Department</Label>
              <Select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
                <option value="Security">Security</option>
                <option value="Housekeeping">Housekeeping</option>
                <option value="Engineering">Engineering / Electrician</option>
                <option value="Gardening">Gardening</option>
                <option value="Administration">Administration</option>
              </Select>
            </div>
            <div><Label>Designation</Label><Input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} required /></div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Shift</Label><Input value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value })} /></div>
            <div><Label>Monthly Salary (₹)</Label><Input type="number" value={form.monthlySalary} onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })} /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Save Staff</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
