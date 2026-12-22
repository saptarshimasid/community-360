"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { FileText, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatISTDate } from "@/lib/format";

interface DocItem {
  id: string;
  title: string;
  category: string;
  visibility: string;
  version: number;
  expiresAt: string | null;
  uploadedByName: string;
  createdAt: string;
}

export default function AdminDocumentsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: "", category: "Society Registration", visibility: "RESIDENTS", expiresAt: "" });

  const { data } = useQuery({
    queryKey: ["admin-documents"],
    queryFn: () => apiFetch<{ documents: DocItem[] }>("/api/v1/admin/documents"),
  });

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/documents", { method: "POST", body: JSON.stringify({ ...form, expiresAt: form.expiresAt || null }) });
      toast.success("Document record added");
      setOpen(false);
      setForm({ title: "", category: "Society Registration", visibility: "RESIDENTS", expiresAt: "" });
      await qc.invalidateQueries({ queryKey: ["admin-documents"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save document");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await apiFetch(`/api/v1/admin/documents?id=${id}`, { method: "DELETE" });
    toast.success("Document removed");
    await qc.invalidateQueries({ queryKey: ["admin-documents"] });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Society Documents</h1>
          <p className="text-sm text-slate-500">Organize bylaws, fire safety certificates, lift AMCs, and audit reports with expiry tracking.</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Register Document</Button>
      </div>

      <Card className="overflow-hidden">
        {(data?.documents.length ?? 0) === 0 ? (
          <div className="p-6"><EmptyState icon={FileText} title="No documents registered" description="Add registration deeds, insurance, or AMC certificates." actionLabel="Register Document" onAction={() => setOpen(true)} /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Title</th>
                  <th className="px-5 py-3 text-left font-semibold">Category</th>
                  <th className="px-5 py-3 text-left font-semibold">Visibility</th>
                  <th className="px-5 py-3 text-left font-semibold">Expires</th>
                  <th className="px-5 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.documents.map((d) => (
                  <tr key={d.id}>
                    <td className="px-5 py-3 font-semibold text-navy-900">{d.title}<span className="block text-xs font-normal text-slate-400">v{d.version} · By {d.uploadedByName}</span></td>
                    <td className="px-5 py-3 text-xs text-slate-600">{d.category}</td>
                    <td className="px-5 py-3"><Badge variant="navy">{d.visibility}</Badge></td>
                    <td className="px-5 py-3 text-xs text-slate-500">{formatISTDate(d.expiresAt)}</td>
                    <td className="px-5 py-3 text-right"><Button size="sm" variant="ghost" onClick={() => handleDelete(d.id)}><Trash2 className="h-4 w-4 text-rose-500" /></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} title="Register Society Document">
        <form onSubmit={handleAdd} className="space-y-4">
          <div><Label>Document Title</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Fire NOC Certificate 2026-27" required /></div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Category</Label><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required /></div>
            <div>
              <Label>Visibility</Label>
              <Select value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })}>
                <option value="RESIDENTS">All Residents</option>
                <option value="COMMITTEE">Committee Only</option>
                <option value="ADMIN">Admin Only</option>
                <option value="PUBLIC">Public</option>
              </Select>
            </div>
          </div>
          <div><Label>Expiry Date (Optional)</Label><Input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} /></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Save</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
