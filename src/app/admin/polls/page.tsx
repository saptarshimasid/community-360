"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Trash2, Vote } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatISTDate } from "@/lib/format";

interface PollItem {
  id: string;
  title: string;
  description: string | null;
  isAnonymous: boolean;
  isElection: boolean;
  closesAt: string;
  totalVotes: number;
  options: Array<{ id: string; label: string; votes: number }>;
}

export default function AdminPollsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [closesAt, setClosesAt] = useState("2027-01-31");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [optionsText, setOptionsText] = useState("Yes\nNo\nAbstain");

  const { data } = useQuery({
    queryKey: ["admin-polls"],
    queryFn: () => apiFetch<{ polls: PollItem[] }>("/api/v1/admin/polls"),
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const options = optionsText.split("\n").map((s) => s.trim()).filter(Boolean);
    if (options.length < 2) {
      toast.error("Enter at least 2 poll options (one per line).");
      return;
    }
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/polls", {
        method: "POST",
        body: JSON.stringify({ title, description, closesAt, isAnonymous, options }),
      });
      toast.success("Poll published!");
      setOpen(false);
      setTitle("");
      setDescription("");
      await qc.invalidateQueries({ queryKey: ["admin-polls"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create poll");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await apiFetch(`/api/v1/admin/polls?id=${id}`, { method: "DELETE" });
      toast.success("Poll deleted");
      await qc.invalidateQueries({ queryKey: ["admin-polls"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Polls & Surveys</h1>
          <p className="text-sm text-slate-500">
            Run society-wide votes, anonymous surveys, and committee elections.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Create Poll</Button>
      </div>

      {(data?.polls.length ?? 0) === 0 ? (
        <EmptyState icon={Vote} title="No polls created yet" description="Launch a poll to gather decisions from eligible flats." actionLabel="Create Poll" onAction={() => setOpen(true)} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data?.polls.map((p) => (
            <Card key={p.id}>
              <CardHeader className="flex-row items-start justify-between gap-2">
                <div>
                  <div className="flex gap-1.5 mb-1.5">
                    <Badge variant={p.isAnonymous ? "teal" : "navy"}>{p.isAnonymous ? "Anonymous" : "Public"}</Badge>
                    <Badge variant="neutral">Closes {formatISTDate(p.closesAt)}</Badge>
                  </div>
                  <CardTitle>{p.title}</CardTitle>
                  {p.description && <CardDescription>{p.description}</CardDescription>}
                </div>
                <Button size="sm" variant="ghost" onClick={() => handleDelete(p.id)}><Trash2 className="h-4 w-4 text-rose-500" /></Button>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {p.options.map((o) => {
                  const pct = p.totalVotes > 0 ? Math.round((o.votes / p.totalVotes) * 100) : 0;
                  return (
                    <div key={o.id} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-navy-900">{o.label}</span>
                        <span className="text-slate-500">{o.votes} ({pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-teal-600 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
                <p className="text-xs text-slate-400 pt-1">{p.totalVotes} total votes recorded</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="Launch Community Poll">
        <form onSubmit={handleCreate} className="space-y-4">
          <div><Label>Question / Title</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} required /></div>
          <div><Label>Context (Optional)</Label><Input value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <div><Label>Options (one per line)</Label><Textarea value={optionsText} onChange={(e) => setOptionsText(e.target.value)} required /></div>
          <div><Label>Voting Deadline</Label><Input type="date" value={closesAt} onChange={(e) => setClosesAt(e.target.value)} required /></div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
            <span>Anonymous poll (hide voter identities)</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Publish Poll</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
