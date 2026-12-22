"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";

interface SocietySettingsResponse {
  society: {
    name: string;
    code: string;
    addressLine1: string;
    city: string;
    state: string;
    pincode: string;
    phone: string | null;
    email: string | null;
    settings: {
      defaultLanguage: string;
      maintenanceDueDay: number;
      gracePeriodDays: number;
      lateFeePercent: string;
      gstRegistered: boolean;
      gstNumber: string | null;
      requireVisitorPhoto: boolean;
      allowResidentDirectory: boolean;
      requireTenantApproval: boolean;
      bankAccountName: string | null;
      bankName: string | null;
      bankAccountMasked: string | null;
      bankIfsc: string | null;
      upiId: string | null;
    } | null;
  };
}

export default function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    addressLine1: "",
    city: "",
    state: "",
    pincode: "",
    phone: "",
    email: "",
    defaultLanguage: "en",
    maintenanceDueDay: "10",
    gracePeriodDays: "5",
    lateFeePercent: "1.5",
    gstRegistered: false,
    gstNumber: "",
    requireVisitorPhoto: false,
    allowResidentDirectory: true,
    requireTenantApproval: true,
    bankAccountName: "",
    bankName: "",
    bankAccountMasked: "",
    bankIfsc: "",
    upiId: "",
  });

  const { data } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: () => apiFetch<SocietySettingsResponse>("/api/v1/admin/settings"),
  });

  useEffect(() => {
    if (!data?.society) return;
    const s = data.society;
    const st = s.settings;
    setForm({
      name: s.name,
      addressLine1: s.addressLine1,
      city: s.city,
      state: s.state,
      pincode: s.pincode,
      phone: s.phone ?? "",
      email: s.email ?? "",
      defaultLanguage: st?.defaultLanguage ?? "en",
      maintenanceDueDay: String(st?.maintenanceDueDay ?? 10),
      gracePeriodDays: String(st?.gracePeriodDays ?? 5),
      lateFeePercent: String(st?.lateFeePercent ?? 1.5),
      gstRegistered: st?.gstRegistered ?? false,
      gstNumber: st?.gstNumber ?? "",
      requireVisitorPhoto: st?.requireVisitorPhoto ?? false,
      allowResidentDirectory: st?.allowResidentDirectory ?? true,
      requireTenantApproval: st?.requireTenantApproval ?? true,
      bankAccountName: st?.bankAccountName ?? "",
      bankName: st?.bankName ?? "",
      bankAccountMasked: st?.bankAccountMasked ?? "",
      bankIfsc: st?.bankIfsc ?? "",
      upiId: st?.upiId ?? "",
    });
  }, [data]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/settings", {
        method: "PATCH",
        body: JSON.stringify(form),
      });
      toast.success("Society settings saved");
      await queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Society Settings</h1>
          <p className="text-sm text-slate-500">
            Configure localization, maintenance billing defaults, banking display, and privacy policies.
          </p>
        </div>
        <Button type="submit" isLoading={saving} className="self-start sm:self-auto shrink-0">
          Save Settings
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>General Information</CardTitle>
          <CardDescription>Displayed on invoices, notices, and resident portals</CardDescription>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-4">
          <div>
            <Label>Society Name</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <Label>Default Language (i18n)</Label>
            <Select
              value={form.defaultLanguage}
              onChange={(e) => setForm({ ...form, defaultLanguage: e.target.value })}
            >
              <option value="en">English (Default)</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="bn">বাংলা (Bengali)</option>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label>Street Address</Label>
            <Input
              value={form.addressLine1}
              onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
            />
          </div>
          <div>
            <Label>City</Label>
            <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>State</Label>
              <Input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
            </div>
            <div>
              <Label>Pincode</Label>
              <Input
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Billing & Banking Configuration (INR ₹)</CardTitle>
          <CardDescription>
            Store masked account details only; never store payment gateway secrets here.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-3 gap-4">
          <div>
            <Label>Due Day of Month</Label>
            <Input
              type="number"
              min={1}
              max={28}
              value={form.maintenanceDueDay}
              onChange={(e) => setForm({ ...form, maintenanceDueDay: e.target.value })}
            />
          </div>
          <div>
            <Label>Grace Period (Days)</Label>
            <Input
              type="number"
              min={0}
              max={30}
              value={form.gracePeriodDays}
              onChange={(e) => setForm({ ...form, gracePeriodDays: e.target.value })}
            />
          </div>
          <div>
            <Label>Late Fee (%)</Label>
            <Input
              type="number"
              step="0.1"
              value={form.lateFeePercent}
              onChange={(e) => setForm({ ...form, lateFeePercent: e.target.value })}
            />
          </div>
          <div>
            <Label>Bank Name</Label>
            <Input
              value={form.bankName}
              onChange={(e) => setForm({ ...form, bankName: e.target.value })}
            />
          </div>
          <div>
            <Label>Account (Masked)</Label>
            <Input
              value={form.bankAccountMasked}
              onChange={(e) => setForm({ ...form, bankAccountMasked: e.target.value })}
              placeholder="XXXX XXXX 4821"
            />
          </div>
          <div>
            <Label>UPI ID</Label>
            <Input
              value={form.upiId}
              onChange={(e) => setForm({ ...form, upiId: e.target.value })}
              placeholder="society@hdfcbank"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Security & DPDP Privacy Policies</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {[
            { key: "requireTenantApproval", label: "Require admin approval for tenant onboarding" },
            { key: "allowResidentDirectory", label: "Allow resident directory (respects per-user masking)" },
            { key: "requireVisitorPhoto", label: "Require visitor photograph at gate (where legally permitted)" },
          ].map((opt) => (
            <label key={opt.key} className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form[opt.key as keyof typeof form])}
                onChange={(e) => setForm({ ...form, [opt.key]: e.target.checked })}
                className="rounded border-slate-300 text-teal-600"
              />
              <span className="text-slate-700">{opt.label}</span>
            </label>
          ))}
        </CardContent>
      </Card>
    </form>
  );
}
