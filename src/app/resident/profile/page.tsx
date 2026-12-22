"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { FileUp, Plus, Shield, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";
import { formatISTDate } from "@/lib/format";

interface ProfileResponse {
  profile: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    preferredLang: string;
    resident: {
      profession: string | null;
      bloodGroup: string | null;
      alternatePhone: string | null;
      emergencyContact: string | null;
      emergencyPhone: string | null;
      hidePhoneFromDir: boolean;
      hideEmailFromDir: boolean;
      familyMembers: Array<{
        id: string;
        fullName: string;
        relationship: string;
        phone: string | null;
        isMinor: boolean;
      }>;
      documents: Array<{
        id: string;
        docType: string;
        fileName: string;
        status: string;
        uploadedAt: string;
      }>;
    } | null;
  };
}

export default function ResidentProfilePage() {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [familyModal, setFamilyModal] = useState(false);
  const [docType, setDocType] = useState("AADHAAR");
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    profession: "",
    bloodGroup: "",
    alternatePhone: "",
    emergencyContact: "",
    emergencyPhone: "",
    preferredLang: "en",
    hidePhoneFromDir: false,
    hideEmailFromDir: true,
  });

  const [familyForm, setFamilyForm] = useState({
    fullName: "",
    relationship: "Spouse",
    phone: "",
    isMinor: false,
  });

  const { data } = useQuery({
    queryKey: ["resident-profile"],
    queryFn: () => apiFetch<ProfileResponse>("/api/v1/resident/profile"),
  });

  useEffect(() => {
    const p = data?.profile;
    if (!p) return;
    setForm({
      fullName: p.fullName,
      profession: p.resident?.profession ?? "",
      bloodGroup: p.resident?.bloodGroup ?? "",
      alternatePhone: p.resident?.alternatePhone ?? "",
      emergencyContact: p.resident?.emergencyContact ?? "",
      emergencyPhone: p.resident?.emergencyPhone ?? "",
      preferredLang: p.preferredLang,
      hidePhoneFromDir: p.resident?.hidePhoneFromDir ?? false,
      hideEmailFromDir: p.resident?.hideEmailFromDir ?? true,
    });
  }, [data]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/resident/profile", {
        method: "PATCH",
        body: JSON.stringify(form),
      });
      toast.success("Profile & privacy settings saved");
      await queryClient.invalidateQueries({ queryKey: ["resident-profile"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save profile");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddFamily(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/resident/family", {
        method: "POST",
        body: JSON.stringify(familyForm),
      });
      toast.success("Family member added");
      setFamilyModal(false);
      setFamilyForm({ fullName: "", relationship: "Spouse", phone: "", isMinor: false });
      await queryClient.invalidateQueries({ queryKey: ["resident-profile"] });
      await queryClient.invalidateQueries({ queryKey: ["resident-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add family member");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveFamily(id: string) {
    try {
      await apiFetch(`/api/v1/resident/family?id=${id}`, { method: "DELETE" });
      toast.success("Family member removed");
      await queryClient.invalidateQueries({ queryKey: ["resident-profile"] });
      await queryClient.invalidateQueries({ queryKey: ["resident-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("docType", docType);
      fd.set("file", file);
      await apiFetch("/api/v1/resident/documents", { method: "POST", body: fd });
      toast.success("Document uploaded securely for verification");
      await queryClient.invalidateQueries({ queryKey: ["resident-profile"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Profile, Family & Privacy</h1>
        <p className="text-sm text-slate-500">
          Manage household members, verification documents, language, and DPDP privacy controls.
        </p>
      </div>

      <form onSubmit={handleSaveProfile}>
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Personal Details & Privacy</CardTitle>
              <CardDescription>Control what fellow residents can see in the directory</CardDescription>
            </div>
            <Button type="submit" size="sm" isLoading={saving} className="shrink-0">
              Save Profile
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label>Full Name</Label>
                <Input
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                />
              </div>
              <div>
                <Label>Preferred Language</Label>
                <Select
                  value={form.preferredLang}
                  onChange={(e) => setForm({ ...form, preferredLang: e.target.value })}
                >
                  <option value="en">English</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="bn">বাংলা (Bengali)</option>
                </Select>
              </div>
              <div>
                <Label>Profession</Label>
                <Input
                  value={form.profession}
                  onChange={(e) => setForm({ ...form, profession: e.target.value })}
                />
              </div>
              <div>
                <Label>Blood Group</Label>
                <Input
                  value={form.bloodGroup}
                  onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                  placeholder="O+"
                />
              </div>
              <div>
                <Label>Emergency Contact Name</Label>
                <Input
                  value={form.emergencyContact}
                  onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
                />
              </div>
              <div>
                <Label>Emergency Contact Phone</Label>
                <Input
                  value={form.emergencyPhone}
                  onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })}
                />
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5">
              <p className="text-xs font-semibold text-navy-900 flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-teal-600" />
                DPDP Directory Privacy Controls
              </p>
              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.hidePhoneFromDir}
                  onChange={(e) => setForm({ ...form, hidePhoneFromDir: e.target.checked })}
                  className="rounded border-slate-300 text-teal-600"
                />
                <span>Hide my mobile number from non-admin directory views</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.hideEmailFromDir}
                  onChange={(e) => setForm({ ...form, hideEmailFromDir: e.target.checked })}
                  className="rounded border-slate-300 text-teal-600"
                />
                <span>Hide my email address from non-admin directory views</span>
              </label>
            </div>
          </CardContent>
        </Card>
      </form>

      {/* Family Members */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-teal-600" />
              Family Members
            </CardTitle>
            <CardDescription>Registered occupants of your flat</CardDescription>
          </div>
          {data?.profile.resident && (
            <Button size="sm" variant="outline" onClick={() => setFamilyModal(true)} className="shrink-0">
              <Plus className="h-3.5 w-3.5" />
              Add Member
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {(data?.profile.resident?.familyMembers.length ?? 0) === 0 ? (
            <p className="text-xs text-slate-400 py-4">No family members added yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data?.profile.resident?.familyMembers.map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-navy-900">
                      {m.fullName}{" "}
                      {m.isMinor && <Badge variant="navy" className="ml-1">Minor</Badge>}
                    </p>
                    <p className="text-xs text-slate-500">
                      {m.relationship}
                      {m.phone ? ` · ${m.phone}` : ""}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveFamily(m.id)}
                    aria-label="Remove family member"
                  >
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Document Upload */}
      {data?.profile.resident && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileUp className="h-4 w-4 text-teal-600" />
              Identity & Agreement Documents
            </CardTitle>
            <CardDescription>
              Private storage (PDF, JPG, PNG, WebP · max 5 MB). Visible only to authorized committee admins.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <Label>Document Type</Label>
                <Select value={docType} onChange={(e) => setDocType(e.target.value)}>
                  <option value="AADHAAR">Aadhaar Copy</option>
                  <option value="PAN">PAN Copy</option>
                  <option value="RENTAL_AGREEMENT">Rental Agreement</option>
                  <option value="SALE_DEED">Sale Deed / Possession Letter</option>
                </Select>
              </div>
              <label className="inline-flex h-10 items-center gap-2 rounded-lg bg-navy-900 px-4 text-sm font-medium text-white hover:bg-navy-800 cursor-pointer">
                <FileUp className="h-4 w-4" />
                {uploading ? "Uploading..." : "Choose File"}
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={handleFileUpload}
                  disabled={uploading}
                />
              </label>
            </div>

            {(data.profile.resident.documents.length ?? 0) > 0 && (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-4">
                {data.profile.resident.documents.map((doc) => (
                  <div key={doc.id} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-navy-900">{doc.fileName}</p>
                      <p className="text-slate-500">
                        {doc.docType} · Uploaded {formatISTDate(doc.uploadedAt)}
                      </p>
                    </div>
                    <Badge variant={statusBadgeVariant(doc.status)}>{doc.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog open={familyModal} onClose={() => setFamilyModal(false)} title="Add Family Member">
        <form onSubmit={handleAddFamily} className="space-y-4">
          <div>
            <Label>Full Name</Label>
            <Input
              value={familyForm.fullName}
              onChange={(e) => setFamilyForm({ ...familyForm, fullName: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Relationship</Label>
              <Select
                value={familyForm.relationship}
                onChange={(e) => setFamilyForm({ ...familyForm, relationship: e.target.value })}
              >
                <option value="Spouse">Spouse</option>
                <option value="Son">Son</option>
                <option value="Daughter">Daughter</option>
                <option value="Parent">Parent</option>
                <option value="Sibling">Sibling</option>
                <option value="Other">Other</option>
              </Select>
            </div>
            <div>
              <Label>Phone (Optional)</Label>
              <Input
                value={familyForm.phone}
                onChange={(e) => setFamilyForm({ ...familyForm, phone: e.target.value })}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={familyForm.isMinor}
              onChange={(e) => setFamilyForm({ ...familyForm, isMinor: e.target.checked })}
            />
            <span>Minor (under 18)</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setFamilyModal(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              Save Member
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
