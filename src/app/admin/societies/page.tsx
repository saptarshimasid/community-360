"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Building2, MapPin, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";

interface SocietyItem {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
  pincode: string;
  addressLine1: string;
  registrationNumber: string | null;
  isActive: boolean;
  _count: {
    towers: number;
    flats: number;
    residents: number;
    gates: number;
  };
}

export default function AdminSocietiesPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    code: "",
    registrationNumber: "",
    addressLine1: "",
    city: "",
    state: "",
    pincode: "",
    phone: "",
    email: "",
  });

  const { data: me } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => apiFetch<{ user: { isSuperAdmin: boolean } }>("/api/v1/auth/me"),
  });

  const { data, isLoading } = useQuery({
    queryKey: ["admin-societies"],
    queryFn: () => apiFetch<{ societies: SocietyItem[] }>("/api/v1/admin/societies"),
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/societies", {
        method: "POST",
        body: JSON.stringify(form),
      });
      toast.success("Society created with default Main Gate and settings!");
      setOpen(false);
      setForm({
        name: "",
        code: "",
        registrationNumber: "",
        addressLine1: "",
        city: "",
        state: "",
        pincode: "",
        phone: "",
        email: "",
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-societies"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create society");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(soc: SocietyItem) {
    try {
      await apiFetch("/api/v1/admin/societies", {
        method: "PATCH",
        body: JSON.stringify({ id: soc.id, isActive: !soc.isActive }),
      });
      toast.success(soc.isActive ? "Society deactivated" : "Society activated");
      await queryClient.invalidateQueries({ queryKey: ["admin-societies"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Societies</h1>
          <p className="text-sm text-slate-500">
            Multi-society communities with isolated tenants, gates, flats, and accounting.
          </p>
        </div>
        {me?.user.isSuperAdmin && (
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Society
          </Button>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading societies...</p>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {data?.societies.map((soc) => (
            <Card key={soc.id} className="overflow-hidden">
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-navy-900 p-2.5 text-white">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle>{soc.name}</CardTitle>
                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {soc.addressLine1}, {soc.city}, {soc.state} {soc.pincode}
                    </p>
                  </div>
                </div>
                <Badge variant={soc.isActive ? "success" : "danger"}>
                  {soc.isActive ? "Active" : "Inactive"}
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-4 gap-1.5 sm:gap-2 rounded-xl bg-slate-50 p-2.5 sm:p-3 text-center">
                  <div>
                    <p className="text-base sm:text-lg font-bold text-navy-900">{soc._count.towers}</p>
                    <p className="text-[10px] text-slate-500">Towers</p>
                  </div>
                  <div>
                    <p className="text-base sm:text-lg font-bold text-navy-900">{soc._count.flats}</p>
                    <p className="text-[10px] text-slate-500">Flats</p>
                  </div>
                  <div>
                    <p className="text-base sm:text-lg font-bold text-navy-900">{soc._count.residents}</p>
                    <p className="text-[10px] text-slate-500">Residents</p>
                  </div>
                  <div>
                    <p className="text-base sm:text-lg font-bold text-navy-900">{soc._count.gates}</p>
                    <p className="text-[10px] text-slate-500">Gates</p>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-500">
                    Code: {soc.code}
                    {soc.registrationNumber ? ` · Reg: ${soc.registrationNumber}` : ""}
                  </span>
                  {me?.user.isSuperAdmin && (
                    <Button variant="outline" size="sm" onClick={() => toggleStatus(soc)}>
                      {soc.isActive ? "Deactivate" : "Activate"}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Register New Society"
        description="Creates an isolated community tenant with default settings and Main Gate."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Society Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Emerald Residency"
                required
              />
            </div>
            <div>
              <Label>Unique Code</Label>
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="EMR-MUM"
                required
              />
            </div>
          </div>
          <div>
            <Label>Address Line 1</Label>
            <Input
              value={form.addressLine1}
              onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>City</Label>
              <Input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>State</Label>
              <Input
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>Pincode</Label>
              <Input
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                placeholder="400001"
                required
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Registration No. (Optional)</Label>
              <Input
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
              />
            </div>
            <div>
              <Label>Office Email (Optional)</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              Create Society
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
