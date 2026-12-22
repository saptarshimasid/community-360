"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Megaphone, Pin, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { apiFetch } from "@/lib/api-client";
import { formatISTDateTime } from "@/lib/format";

interface Announcement {
  id: string;
  type: string;
  title: string;
  body: string;
  isPinned: boolean;
  publishedAt: string;
  authorName: string;
  readCount: number;
}

export default function AdminAnnouncementsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    type: "GENERAL",
    body: "",
    isPinned: false,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["admin-announcements"],
    queryFn: () => apiFetch<{ announcements: Announcement[] }>("/api/v1/admin/announcements"),
  });

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/announcements", {
        method: "POST",
        body: JSON.stringify(form),
      });
      toast.success("Notice published");
      setOpen(false);
      setForm({ title: "", type: "GENERAL", body: "", isPinned: false });
      await qc.invalidateQueries({ queryKey: ["admin-announcements"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to publish notice");
    } finally {
      setSaving(false);
    }
  }

  async function togglePin(item: Announcement) {
    try {
      await apiFetch("/api/v1/admin/announcements", {
        method: "PATCH",
        body: JSON.stringify({ id: item.id, isPinned: !item.isPinned }),
      });
      toast.success(item.isPinned ? "Notice unpinned" : "Notice pinned");
      await qc.invalidateQueries({ queryKey: ["admin-announcements"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    setSaving(true);
    try {
      await apiFetch(`/api/v1/admin/announcements?id=${deleteId}`, { method: "DELETE" });
      toast.success("Notice deleted");
      setDeleteId(null);
      await qc.invalidateQueries({ queryKey: ["admin-announcements"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Notices & Announcements</h1>
          <p className="text-sm text-slate-500">
            Broadcast society updates, AGM alerts, and maintenance schedules.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          Publish Notice
        </Button>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading notices...</p>
      ) : (data?.announcements.length ?? 0) === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No notices published"
          description="Create your first community announcement."
          actionLabel="Publish Notice"
          onAction={() => setOpen(true)}
        />
      ) : (
        <div className="space-y-4">
          {data?.announcements.map((a) => (
            <Card key={a.id}>
              <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <Badge variant={a.type === "EMERGENCY" ? "danger" : a.isPinned ? "teal" : "navy"}>
                      {a.type.replace(/_/g, " ")}
                    </Badge>
                    {a.isPinned && <Badge variant="warning">Pinned</Badge>}
                    <span className="text-xs text-slate-400">{formatISTDateTime(a.publishedAt)}</span>
                  </div>
                  <CardTitle>{a.title}</CardTitle>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button size="sm" variant="ghost" onClick={() => togglePin(a)} title={a.isPinned ? "Unpin" : "Pin"}>
                    <Pin className={`h-4 w-4 ${a.isPinned ? "text-teal-600" : "text-slate-400"}`} />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setDeleteId(a.id)} title="Delete">
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{a.body}</p>
                <p className="mt-3 text-xs text-slate-400">
                  Posted by {a.authorName} · {a.readCount} read receipts
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="Publish Society Notice">
        <form onSubmit={handlePublish} className="space-y-4">
          <div>
            <Label>Title</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div>
            <Label>Category</Label>
            <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="GENERAL">General</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="MEETING">Meeting / AGM</option>
              <option value="UTILITY_OUTAGE">Water / Electricity Outage</option>
              <option value="EVENT">Community Event</option>
              <option value="EMERGENCY">Emergency</option>
            </Select>
          </div>
          <div>
            <Label>Message</Label>
            <Textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input type="checkbox" checked={form.isPinned} onChange={(e) => setForm({ ...form, isPinned: e.target.checked })} />
            <span>Pin this notice to the top</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Publish</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        isLoading={saving}
        title="Delete Notice?"
        description="This announcement will be permanently removed from resident feeds."
        confirmLabel="Delete"
      />
    </div>
  );
}
