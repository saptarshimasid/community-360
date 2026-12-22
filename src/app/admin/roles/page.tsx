"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";

interface RoleItem {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissionKeys: string[];
  userCount: number;
}

interface PermItem {
  id: string;
  key: string;
  module: string;
  action: string;
  description: string | null;
}

export default function AdminRolesPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-roles"],
    queryFn: () =>
      apiFetch<{ roles: RoleItem[]; permissions: PermItem[] }>("/api/v1/admin/roles"),
  });

  const groupedPerms = (data?.permissions ?? []).reduce<Record<string, PermItem[]>>(
    (acc, p) => {
      acc[p.module] = acc[p.module] ?? [];
      acc[p.module]!.push(p);
      return acc;
    },
    {}
  );

  function togglePerm(permKey: string) {
    setSelectedPerms((prev) =>
      prev.includes(permKey) ? prev.filter((k) => k !== permKey) : [...prev, permKey]
    );
  }

  async function handleCreateRole(e: React.FormEvent) {
    e.preventDefault();
    if (selectedPerms.length === 0) {
      toast.error("Select at least one permission");
      return;
    }
    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/roles", {
        method: "POST",
        body: JSON.stringify({
          name,
          key,
          description,
          permissionKeys: selectedPerms,
        }),
      });
      toast.success("Custom role created!");
      setOpen(false);
      setName("");
      setKey("");
      setDescription("");
      setSelectedPerms([]);
      await queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create role");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Roles & Permissions (RBAC)</h1>
          <p className="text-sm text-slate-500">
            Configure system and custom committee roles with granular module-level permissions.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          Create Custom Role
        </Button>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading roles...</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data?.roles.map((role) => (
            <Card key={role.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-teal-600 shrink-0" />
                    <CardTitle className="text-sm">{role.name}</CardTitle>
                  </div>
                  <Badge variant={role.isSystem ? "navy" : "teal"}>
                    {role.isSystem ? "System" : "Custom"}
                  </Badge>
                </div>
                <CardDescription>{role.description || role.key}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between text-xs text-slate-500 pb-3 border-b border-slate-100">
                  <span>{role.permissionKeys.length} permissions</span>
                  <span>{role.userCount} assigned</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {role.permissionKeys.slice(0, 6).map((pk) => (
                    <span
                      key={pk}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-mono text-slate-600"
                    >
                      {pk}
                    </span>
                  ))}
                  {role.permissionKeys.length > 6 && (
                    <span className="rounded-md bg-navy-50 px-2 py-0.5 text-[10px] font-medium text-navy-900">
                      +{role.permissionKeys.length - 6} more
                    </span>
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
        title="Create Custom Society Role"
        description="Assign exact module-level permissions enforced on every API route."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreateRole} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Role Name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Cultural Committee Lead"
                required
              />
            </div>
            <div>
              <Label>Role Key</Label>
              <Input
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="CULTURAL_LEAD"
                required
              />
            </div>
          </div>
          <div>
            <Label>Description</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Manages community notices, events, and amenity approvals"
            />
          </div>
          <div>
            <Label>Permissions ({selectedPerms.length} selected)</Label>
            <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 p-3 space-y-3">
              {Object.entries(groupedPerms).map(([moduleName, perms]) => (
                <div key={moduleName}>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    {moduleName}
                  </p>
                  <div className="grid sm:grid-cols-2 gap-1.5">
                    {perms.map((p) => (
                      <label
                        key={p.key}
                        className="flex items-center gap-2 rounded-lg border border-slate-100 px-2.5 py-1.5 text-xs hover:bg-slate-50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedPerms.includes(p.key)}
                          onChange={() => togglePerm(p.key)}
                          className="rounded border-slate-300 text-teal-600"
                        />
                        <span className="font-mono text-navy-900">{p.key}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              Create Role
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
