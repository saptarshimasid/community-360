"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  Check,
  Download,
  Eye,
  Plus,
  Search,
  UserCheck,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatISTDate } from "@/lib/format";

interface ResidentRow {
  membershipId: string;
  residentId: string;
  fullName: string;
  email: string;
  phone: string;
  flatNumber: string;
  towerName: string;
  membershipType: string;
  approvalStatus: string;
  isActive: boolean;
  moveInDate: string | null;
  profession: string | null;
  bloodGroup: string | null;
  idType: string | null;
  idNumberMasked: string | null;
  familyCount: number;
  documentCount: number;
  rejectionReason: string | null;
}

interface FlatOption {
  id: string;
  flatNumber: string;
  tower: { name: string };
}

function ResidentsContent() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "approvals" ? "PENDING" : "";

  const [statusTab, setStatusTab] = useState(initialTab);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [addModal, setAddModal] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<ResidentRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [profileTarget, setProfileTarget] = useState<ResidentRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    flatId: "",
    membershipType: "OWNER",
    moveInDate: "",
    idType: "AADHAAR",
    idNumber: "",
    profession: "",
    bloodGroup: "",
  });

  const { data, isLoading } = useQuery({
    queryKey: ["admin-residents", statusTab, search, typeFilter],
    queryFn: () => {
      const p = new URLSearchParams();
      if (statusTab) p.set("status", statusTab);
      if (search) p.set("search", search);
      if (typeFilter) p.set("type", typeFilter);
      return apiFetch<{ residents: ResidentRow[]; pagination: { total: number } }>(
        `/api/v1/admin/residents?${p.toString()}`
      );
    },
  });

  const { data: flatsData } = useQuery({
    queryKey: ["admin-flats-select"],
    queryFn: () => apiFetch<{ flats: FlatOption[] }>("/api/v1/admin/flats?pageSize=100"),
    enabled: addModal,
  });

  async function handleDecide(
    row: ResidentRow,
    decision: "APPROVED" | "REJECTED",
    reason?: string
  ) {
    setSaving(true);
    try {
      await apiFetch(`/api/v1/admin/residents/approvals/${row.membershipId}`, {
        method: "PATCH",
        body: JSON.stringify({ decision, rejectionReason: reason }),
      });
      toast.success(
        decision === "APPROVED"
          ? `${row.fullName} approved for Flat ${row.flatNumber}`
          : `Request rejected`
      );
      setRejectTarget(null);
      setRejectReason("");
      await queryClient.invalidateQueries({ queryKey: ["admin-residents"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-flats"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to process approval");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(row: ResidentRow) {
    try {
      await apiFetch(`/api/v1/admin/residents/${row.residentId}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !row.isActive }),
      });
      toast.success(row.isActive ? "Resident deactivated" : "Resident reactivated");
      await queryClient.invalidateQueries({ queryKey: ["admin-residents"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update resident");
    }
  }

  async function handleAddResident(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/residents", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          idNumber: form.idNumber || undefined,
          moveInDate: form.moveInDate || undefined,
          profession: form.profession || undefined,
          bloodGroup: form.bloodGroup || undefined,
        }),
      });
      toast.success("Resident registered & approved!");
      setAddModal(false);
      setForm({
        fullName: "",
        email: "",
        phone: "",
        flatId: "",
        membershipType: "OWNER",
        moveInDate: "",
        idType: "AADHAAR",
        idNumber: "",
        profession: "",
        bloodGroup: "",
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-residents"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-flats"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add resident");
    } finally {
      setSaving(false);
    }
  }

  function handleExportCsv() {
    const p = new URLSearchParams({ export: "csv" });
    if (statusTab) p.set("status", statusTab);
    if (search) p.set("search", search);
    if (typeFilter) p.set("type", typeFilter);
    window.location.href = `/api/v1/admin/residents?${p.toString()}`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Resident Management</h1>
          <p className="text-sm text-slate-500">
            Approve onboarding requests, manage owners and tenants, and export directories.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button onClick={() => setAddModal(true)}>
            <Plus className="h-4 w-4" />
            Add Resident
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { key: "", label: "All Residents" },
          { key: "PENDING", label: "Pending Approvals" },
          { key: "APPROVED", label: "Approved" },
          { key: "REJECTED", label: "Rejected" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusTab(tab.key)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
              statusTab === tab.key
                ? "bg-navy-900 text-white"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search & filter bar */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, flat number, phone, or email..."
              className="pl-9"
            />
          </div>
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">All Resident Types</option>
            <option value="OWNER">Owner</option>
            <option value="CO_OWNER">Co-Owner</option>
            <option value="TENANT">Tenant</option>
            <option value="FAMILY_MEMBER">Family Member</option>
          </Select>
        </div>
      </Card>

      {/* Data table */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading residents...</div>
        ) : (data?.residents.length ?? 0) === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No residents found"
              description={
                statusTab === "PENDING"
                  ? "There are no pending registration requests right now."
                  : "Try adjusting filters or register a new owner/tenant."
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Resident</th>
                  <th className="px-5 py-3 text-left font-semibold">Flat</th>
                  <th className="px-5 py-3 text-left font-semibold">Type</th>
                  <th className="px-5 py-3 text-left font-semibold">Contact</th>
                  <th className="px-5 py-3 text-left font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.residents.map((r) => (
                  <tr key={r.membershipId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-navy-900">{r.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {r.familyCount} family · {r.documentCount} docs
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant="navy">{r.flatNumber}</Badge>
                      <p className="text-[11px] text-slate-400 mt-0.5">{r.towerName}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-slate-700">
                      {r.membershipType.replace(/_/g, " ")}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      <div>{r.phone}</div>
                      <div className="text-slate-400">{r.email}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={statusBadgeVariant(r.approvalStatus)}>
                        {r.approvalStatus}
                      </Badge>
                      {!r.isActive && r.approvalStatus === "APPROVED" && (
                        <Badge variant="neutral" className="ml-1">
                          Inactive
                        </Badge>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-1">
                      {r.approvalStatus === "PENDING" ? (
                        <>
                          <Button
                            size="sm"
                            variant="accent"
                            onClick={() => handleDecide(r, "APPROVED")}
                            disabled={saving}
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setRejectTarget(r)}
                            disabled={saving}
                          >
                            <X className="h-3.5 w-3.5 text-rose-600" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setProfileTarget(r)}
                            title="View details"
                          >
                            <Eye className="h-4 w-4 text-slate-500" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleToggleActive(r)}
                            title={r.isActive ? "Deactivate" : "Reactivate"}
                          >
                            {r.isActive ? (
                              <UserMinus className="h-4 w-4 text-amber-600" />
                            ) : (
                              <UserCheck className="h-4 w-4 text-emerald-600" />
                            )}
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add Resident Modal */}
      <Dialog
        open={addModal}
        onClose={() => setAddModal(false)}
        title="Register Owner or Tenant"
        description="Creates an approved resident account linked to the selected flat."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleAddResident} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Full Name</Label>
              <Input
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>Flat</Label>
              <Select
                value={form.flatId}
                onChange={(e) => setForm({ ...form, flatId: e.target.value })}
                required
              >
                <option value="">Select flat...</option>
                {flatsData?.flats.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.flatNumber} — {f.tower.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>Mobile (+91)</Label>
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="9876543210"
                required
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Membership Type</Label>
              <Select
                value={form.membershipType}
                onChange={(e) => setForm({ ...form, membershipType: e.target.value })}
              >
                <option value="OWNER">Owner</option>
                <option value="CO_OWNER">Co-Owner</option>
                <option value="TENANT">Tenant</option>
              </Select>
            </div>
            <div>
              <Label>Move-in Date</Label>
              <Input
                type="date"
                value={form.moveInDate}
                onChange={(e) => setForm({ ...form, moveInDate: e.target.value })}
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>ID Type (Masked at Rest)</Label>
              <Select
                value={form.idType}
                onChange={(e) => setForm({ ...form, idType: e.target.value })}
              >
                <option value="AADHAAR">Aadhaar</option>
                <option value="PAN">PAN</option>
                <option value="PASSPORT">Passport</option>
                <option value="VOTER_ID">Voter ID</option>
              </Select>
            </div>
            <div>
              <Label>ID Number (Optional)</Label>
              <Input
                value={form.idNumber}
                onChange={(e) => setForm({ ...form, idNumber: e.target.value })}
                placeholder="Stored masked"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAddModal(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              Save Resident
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Reject Reason Modal */}
      <Dialog
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject ${rejectTarget?.fullName}'s request`}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <Label>Reason (sent to resident)</Label>
            <Textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Sale deed / rental agreement copy is incomplete."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={saving}
              onClick={() =>
                rejectTarget && handleDecide(rejectTarget, "REJECTED", rejectReason)
              }
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Quick Profile Modal */}
      <Dialog
        open={Boolean(profileTarget)}
        onClose={() => setProfileTarget(null)}
        title={profileTarget?.fullName ?? "Resident Profile"}
      >
        {profileTarget && (
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Flat</dt>
              <dd className="font-semibold text-navy-900">
                {profileTarget.flatNumber} ({profileTarget.towerName})
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Membership</dt>
              <dd className="font-semibold text-navy-900">{profileTarget.membershipType}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Phone</dt>
              <dd className="text-slate-800">{profileTarget.phone}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Email</dt>
              <dd className="text-slate-800 break-all">{profileTarget.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Move-in Date</dt>
              <dd className="text-slate-800">{formatISTDate(profileTarget.moveInDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Verified ID (Masked)</dt>
              <dd className="text-slate-800">
                {profileTarget.idType ? `${profileTarget.idType}: ${profileTarget.idNumberMasked}` : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Profession</dt>
              <dd className="text-slate-800">{profileTarget.profession ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Blood Group</dt>
              <dd className="text-slate-800">{profileTarget.bloodGroup ?? "—"}</dd>
            </div>
          </dl>
        )}
      </Dialog>
    </div>
  );
}

export default function AdminResidentsPage() {
  return (
    <Suspense>
      <ResidentsContent />
    </Suspense>
  );
}
