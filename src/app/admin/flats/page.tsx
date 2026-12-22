"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Building2, History, Home, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/stat-card";
import { apiFetch } from "@/lib/api-client";
import { formatISTDate } from "@/lib/format";

interface Tower {
  id: string;
  name: string;
  code: string;
  totalFloors: number;
  _count: { flats: number };
}

interface FlatItem {
  id: string;
  flatNumber: string;
  flatType: string;
  areaSqFt: number;
  occupancyStatus: string;
  intercomExt: string | null;
  tower: { id: string; name: string; code: string };
  floor: { floorNumber: number; label: string };
  activeResidents: Array<{ id: string; fullName: string; membershipType: string }>;
  vehicleCount: number;
  familyCount: number;
}

interface FlatDetail {
  flatNumber: string;
  flatType: string;
  areaSqFt: number;
  occupancyStatus: string;
  tower: { name: string };
  ownershipRecords: Array<{
    id: string;
    startDate: string;
    endDate: string | null;
    isCurrent: boolean;
    resident: { user: { fullName: string } };
  }>;
  tenantRecords: Array<{
    id: string;
    leaseStartDate: string;
    leaseEndDate: string;
    isCurrent: boolean;
    resident: { user: { fullName: string } };
  }>;
}

export default function AdminFlatsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [towerId, setTowerId] = useState("");
  const [status, setStatus] = useState("");
  const [towerModal, setTowerModal] = useState(false);
  const [flatModal, setFlatModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FlatItem | null>(null);
  const [historyFlatId, setHistoryFlatId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [towerForm, setTowerForm] = useState({ name: "", code: "", totalFloors: "5" });
  const [flatForm, setFlatForm] = useState({
    towerId: "",
    floorNumber: "1",
    flatNumber: "",
    flatType: "BHK_2",
    areaSqFt: "1200",
    occupancyStatus: "VACANT",
    intercomExt: "",
  });

  const { data: towersData } = useQuery({
    queryKey: ["admin-towers"],
    queryFn: () => apiFetch<{ towers: Tower[] }>("/api/v1/admin/towers"),
  });

  const { data: flatsData, isLoading } = useQuery({
    queryKey: ["admin-flats", search, towerId, status],
    queryFn: () => {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (towerId) params.set("towerId", towerId);
      if (status) params.set("status", status);
      return apiFetch<{ flats: FlatItem[]; pagination: { total: number } }>(
        `/api/v1/admin/flats?${params.toString()}`
      );
    },
  });

  const { data: detailData } = useQuery({
    queryKey: ["admin-flat-detail", historyFlatId],
    queryFn: () => apiFetch<{ flat: FlatDetail }>(`/api/v1/admin/flats/${historyFlatId}`),
    enabled: Boolean(historyFlatId),
  });

  async function handleAddTower(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/towers", {
        method: "POST",
        body: JSON.stringify(towerForm),
      });
      toast.success("Tower and floors created");
      setTowerModal(false);
      setTowerForm({ name: "", code: "", totalFloors: "5" });
      await queryClient.invalidateQueries({ queryKey: ["admin-towers"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create tower");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddFlat(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/flats", {
        method: "POST",
        body: JSON.stringify(flatForm),
      });
      toast.success("Flat added successfully");
      setFlatModal(false);
      setFlatForm({
        towerId: towersData?.towers[0]?.id ?? "",
        floorNumber: "1",
        flatNumber: "",
        flatType: "BHK_2",
        areaSqFt: "1200",
        occupancyStatus: "VACANT",
        intercomExt: "",
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-flats"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-towers"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add flat");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteFlat() {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await apiFetch(`/api/v1/admin/flats/${deleteTarget.id}`, { method: "DELETE" });
      toast.success(`Flat ${deleteTarget.flatNumber} archived`);
      setDeleteTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["admin-flats"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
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
          <h1 className="text-2xl font-bold text-navy-900">Flats & Towers</h1>
          <p className="text-sm text-slate-500">
            Manage blocks, floors, apartment units, occupancy status, and ownership history.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setTowerModal(true)}>
            <Building2 className="h-4 w-4" />
            Add Tower
          </Button>
          <Button
            onClick={() => {
              setFlatForm((f) => ({
                ...f,
                towerId: f.towerId || towersData?.towers[0]?.id || "",
              }));
              setFlatModal(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Flat
          </Button>
        </div>
      </div>

      {/* Tower chips */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTowerId("")}
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium border cursor-pointer transition-colors ${
            towerId === ""
              ? "bg-navy-900 text-white border-navy-900"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          All Towers ({flatsData?.pagination.total ?? 0})
        </button>
        {towersData?.towers.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTowerId(t.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium border cursor-pointer transition-colors ${
              towerId === t.id
                ? "bg-navy-900 text-white border-navy-900"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {t.name} ({t._count.flats})
          </button>
        ))}
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by flat number or resident name..."
              className="pl-9"
            />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All Occupancy Status</option>
            <option value="OWNER_OCCUPIED">Owner Occupied</option>
            <option value="TENANT_OCCUPIED">Tenant Occupied</option>
            <option value="VACANT">Vacant</option>
            <option value="UNDER_RENOVATION">Under Renovation</option>
          </Select>
        </div>
      </Card>

      {/* Flats table */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading flats...</div>
        ) : (flatsData?.flats.length ?? 0) === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Home}
              title="No flats match your filters"
              description="Add a new apartment unit or clear your search criteria."
              actionLabel="Add Flat"
              onAction={() => setFlatModal(true)}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Flat</th>
                  <th className="px-5 py-3 text-left font-semibold">Tower / Floor</th>
                  <th className="px-5 py-3 text-left font-semibold">Type & Area</th>
                  <th className="px-5 py-3 text-left font-semibold">Occupancy</th>
                  <th className="px-5 py-3 text-left font-semibold">Active Residents</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {flatsData?.flats.map((fl) => (
                  <tr key={fl.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-navy-900">
                      {fl.flatNumber}
                      {fl.intercomExt && (
                        <span className="block text-[11px] font-normal text-slate-400">
                          Ext: {fl.intercomExt}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {fl.tower.name}
                      <span className="block text-xs text-slate-400">{fl.floor.label}</span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {fl.flatType.replace(/_/g, " ")}
                      <span className="block text-xs text-slate-400">{fl.areaSqFt} sq.ft</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={statusBadgeVariant(fl.occupancyStatus)}>
                        {fl.occupancyStatus.replace(/_/g, " ")}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {fl.activeResidents.length > 0 ? (
                        fl.activeResidents.map((r) => (
                          <div key={r.id}>
                            <span className="font-medium text-navy-900">{r.fullName}</span>{" "}
                            <span className="text-slate-400">({r.membershipType})</span>
                          </div>
                        ))
                      ) : (
                        <span className="text-slate-400">Unassigned</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setHistoryFlatId(fl.id)}
                        title="Ownership & Tenant History"
                      >
                        <History className="h-4 w-4 text-slate-500" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteTarget(fl)}
                        title="Archive flat"
                      >
                        <Trash2 className="h-4 w-4 text-rose-500" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add Tower Modal */}
      <Dialog open={towerModal} onClose={() => setTowerModal(false)} title="Add Tower / Block">
        <form onSubmit={handleAddTower} className="space-y-4">
          <div>
            <Label>Tower Name</Label>
            <Input
              value={towerForm.name}
              onChange={(e) => setTowerForm({ ...towerForm, name: e.target.value })}
              placeholder="Tower D (Peepal)"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Short Code</Label>
              <Input
                value={towerForm.code}
                onChange={(e) => setTowerForm({ ...towerForm, code: e.target.value })}
                placeholder="D"
                required
              />
            </div>
            <div>
              <Label>Total Floors</Label>
              <Input
                type="number"
                min={1}
                max={100}
                value={towerForm.totalFloors}
                onChange={(e) => setTowerForm({ ...towerForm, totalFloors: e.target.value })}
                required
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setTowerModal(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              Create Tower
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Add Flat Modal */}
      <Dialog open={flatModal} onClose={() => setFlatModal(false)} title="Add Apartment / Flat">
        <form onSubmit={handleAddFlat} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Tower</Label>
              <Select
                value={flatForm.towerId}
                onChange={(e) => setFlatForm({ ...flatForm, towerId: e.target.value })}
                required
              >
                <option value="">Select tower...</option>
                {towersData?.towers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Floor Number</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={flatForm.floorNumber}
                onChange={(e) => setFlatForm({ ...flatForm, floorNumber: e.target.value })}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Flat Number</Label>
              <Input
                value={flatForm.flatNumber}
                onChange={(e) => setFlatForm({ ...flatForm, flatNumber: e.target.value })}
                placeholder="D-101"
                required
              />
            </div>
            <div>
              <Label>Flat Type</Label>
              <Select
                value={flatForm.flatType}
                onChange={(e) => setFlatForm({ ...flatForm, flatType: e.target.value })}
              >
                <option value="STUDIO">Studio</option>
                <option value="BHK_1">1 BHK</option>
                <option value="BHK_2">2 BHK</option>
                <option value="BHK_3">3 BHK</option>
                <option value="BHK_4">4 BHK</option>
                <option value="PENTHOUSE">Penthouse</option>
                <option value="DUPLEX">Duplex</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Carpet / Super Area (sq.ft)</Label>
              <Input
                type="number"
                min={100}
                value={flatForm.areaSqFt}
                onChange={(e) => setFlatForm({ ...flatForm, areaSqFt: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>Intercom Ext (Optional)</Label>
              <Input
                value={flatForm.intercomExt}
                onChange={(e) => setFlatForm({ ...flatForm, intercomExt: e.target.value })}
                placeholder="4101"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setFlatModal(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              Save Flat
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Ownership & Tenant History Dialog */}
      <Dialog
        open={Boolean(historyFlatId)}
        onClose={() => setHistoryFlatId(null)}
        title={detailData ? `Flat ${detailData.flat.flatNumber} History` : "Flat History"}
      >
        {detailData ? (
          <div className="space-y-5 text-sm">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Ownership Records
              </h4>
              {detailData.flat.ownershipRecords.length === 0 ? (
                <p className="text-xs text-slate-400">No ownership history recorded.</p>
              ) : (
                <div className="space-y-2">
                  {detailData.flat.ownershipRecords.map((o) => (
                    <div key={o.id} className="rounded-xl border border-slate-200 p-3 flex justify-between">
                      <div>
                        <p className="font-semibold text-navy-900">{o.resident.user.fullName}</p>
                        <p className="text-xs text-slate-500">
                          Since {formatISTDate(o.startDate)}
                        </p>
                      </div>
                      <Badge variant={o.isCurrent ? "success" : "neutral"}>
                        {o.isCurrent ? "Current" : "Past"}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Tenant Lease History
              </h4>
              {detailData.flat.tenantRecords.length === 0 ? (
                <p className="text-xs text-slate-400">No tenant leases recorded.</p>
              ) : (
                <div className="space-y-2">
                  {detailData.flat.tenantRecords.map((t) => (
                    <div key={t.id} className="rounded-xl border border-slate-200 p-3 flex justify-between">
                      <div>
                        <p className="font-semibold text-navy-900">{t.resident.user.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {formatISTDate(t.leaseStartDate)} – {formatISTDate(t.leaseEndDate)}
                        </p>
                      </div>
                      <Badge variant={t.isCurrent ? "teal" : "neutral"}>
                        {t.isCurrent ? "Active Lease" : "Ended"}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">Loading history...</p>
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteFlat}
        isLoading={saving}
        title={`Archive Flat ${deleteTarget?.flatNumber}?`}
        description="This performs a safe soft-delete so historical invoices and audit records remain intact."
        confirmLabel="Archive Flat"
      />
    </div>
  );
}
