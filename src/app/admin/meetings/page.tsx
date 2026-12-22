"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Briefcase, FileText, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatISTDateTime } from "@/lib/format";

interface MeetingItem {
  id: string;
  title: string;
  agenda: string | null;
  location: string | null;
  scheduledAt: string;
  minutes: Array<{ id: string; summary: string; attendees: number | null; createdAt: string }>;
}

export default function AdminMeetingsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [minuteTarget, setMinuteTarget] = useState<MeetingItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({ title: "", location: "Clubhouse Hall", scheduledAt: "", agenda: "" });
  const [minForm, setMinForm] = useState({ summary: "", attendees: "" });

  const { data } = useQuery({
    queryKey: ["admin-meetings"],
    queryFn: () => apiFetch<{ meetings: MeetingItem[] }>("/api/v1/admin/meetings"),
  });

  async function handleSchedule(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/meetings", { method: "POST", body: JSON.stringify(form) });
      toast.success("Meeting scheduled");
      setOpen(false);
      setForm({ title: "", location: "Clubhouse Hall", scheduledAt: "", agenda: "" });
      await qc.invalidateQueries({ queryKey: ["admin-meetings"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to schedule meeting");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddMinutes(e: React.FormEvent) {
    e.preventDefault();
    if (!minuteTarget) return;
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/meetings", {
        method: "PATCH",
        body: JSON.stringify({
          meetingId: minuteTarget.id,
          summary: minForm.summary,
          attendees: minForm.attendees ? Number(minForm.attendees) : undefined,
        }),
      });
      toast.success("Meeting minutes archived");
      setMinuteTarget(null);
      setMinForm({ summary: "", attendees: "" });
      await qc.invalidateQueries({ queryKey: ["admin-meetings"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save minutes");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Society Meetings & Minutes</h1>
          <p className="text-sm text-slate-500">Schedule AGM/committee meetings and maintain permanent minutes.</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Schedule Meeting</Button>
      </div>

      {(data?.meetings.length ?? 0) === 0 ? (
        <EmptyState icon={Briefcase} title="No meetings scheduled" description="Schedule an AGM or committee review." actionLabel="Schedule Meeting" onAction={() => setOpen(true)} />
      ) : (
        <div className="space-y-4">
          {data?.meetings.map((m) => (
            <Card key={m.id}>
              <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
                <div>
                  <Badge variant="navy">{formatISTDateTime(m.scheduledAt)}</Badge>
                  <CardTitle className="mt-2">{m.title}</CardTitle>
                  <CardDescription>{m.location ?? "Clubhouse"}</CardDescription>
                </div>
                <Button size="sm" variant="outline" onClick={() => setMinuteTarget(m)}>
                  <FileText className="h-3.5 w-3.5" /> Record Minutes
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {m.agenda && <p className="text-sm text-slate-600">{m.agenda}</p>}
                {m.minutes.length > 0 && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Recorded Minutes</p>
                    {m.minutes.map((min) => (
                      <div key={min.id} className="text-xs text-slate-700 border-t border-slate-200 pt-2 first:border-t-0 first:pt-0">
                        <p className="whitespace-pre-line">{min.summary}</p>
                        {min.attendees !== null && <p className="text-slate-400 mt-1">Attendees: {min.attendees}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="Schedule Meeting">
        <form onSubmit={handleSchedule} className="space-y-4">
          <div><Label>Title</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Monthly Committee Review" required /></div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Date & Time</Label><Input type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} required /></div>
            <div><Label>Location</Label><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
          </div>
          <div><Label>Agenda</Label><Textarea value={form.agenda} onChange={(e) => setForm({ ...form, agenda: e.target.value })} /></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Schedule</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={Boolean(minuteTarget)} onClose={() => setMinuteTarget(null)} title={`Minutes: ${minuteTarget?.title ?? ""}`}>
        <form onSubmit={handleAddMinutes} className="space-y-4">
          <div><Label>Attendee Count</Label><Input type="number" min={0} value={minForm.attendees} onChange={(e) => setMinForm({ ...minForm, attendees: e.target.value })} /></div>
          <div><Label>Summary & Decisions</Label><Textarea value={minForm.summary} onChange={(e) => setMinForm({ ...minForm, summary: e.target.value })} required /></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setMinuteTarget(null)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Save Minutes</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
