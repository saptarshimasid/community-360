export const PERMISSIONS = [
  // Societies
  { key: "societies:read", module: "societies", action: "read", description: "View society details" },
  { key: "societies:write", module: "societies", action: "write", description: "Create or update societies" },
  { key: "societies:manage", module: "societies", action: "manage", description: "Activate, deactivate, or manage all societies" },

  // Flats & Towers
  { key: "flats:read", module: "flats", action: "read", description: "View towers, floors, and flats" },
  { key: "flats:write", module: "flats", action: "write", description: "Create or update towers, floors, and flats" },
  { key: "flats:delete", module: "flats", action: "delete", description: "Soft-delete flats or towers" },

  // Residents
  { key: "residents:read", module: "residents", action: "read", description: "View resident directory" },
  { key: "residents:read_pii", module: "residents", action: "read_pii", description: "View unmasked resident contact details and documents" },
  { key: "residents:write", module: "residents", action: "write", description: "Add or update residents and family members" },
  { key: "residents:approve", module: "residents", action: "approve", description: "Approve or reject resident registrations" },
  { key: "residents:export", module: "residents", action: "export", description: "Export resident lists" },

  // Roles & RBAC
  { key: "roles:read", module: "roles", action: "read", description: "View roles and permissions" },
  { key: "roles:write", module: "roles", action: "write", description: "Create custom roles and assign permissions" },

  // Visitors & Gate
  { key: "visitors:read", module: "visitors", action: "read", description: "View visitor and delivery logs" },
  { key: "visitors:write", module: "visitors", action: "write", description: "Check in/out visitors and deliveries" },
  { key: "visitors:preapprove", module: "visitors", action: "preapprove", description: "Pre-approve visitors for own flat" },

  // Billing & Payments
  { key: "billing:read", module: "billing", action: "read", description: "View maintenance rules and invoices" },
  { key: "billing:write", module: "billing", action: "write", description: "Generate or adjust invoices and rules" },
  { key: "payments:verify", module: "payments", action: "verify", description: "Verify offline payments and issue receipts" },
  { key: "payments:pay", module: "payments", action: "pay", description: "Pay own flat maintenance dues" },

  // Accounting & Expenses
  { key: "accounting:read", module: "accounting", action: "read", description: "View ledger, cashbook, bankbook, and financial reports" },
  { key: "accounting:write", module: "accounting", action: "write", description: "Record vouchers and expenses" },
  { key: "accounting:approve", module: "accounting", action: "approve", description: "Approve society expenses" },

  // Helpdesk & Complaints
  { key: "complaints:read", module: "complaints", action: "read", description: "View society complaints" },
  { key: "complaints:write", module: "complaints", action: "write", description: "Submit or comment on complaints" },
  { key: "complaints:manage", module: "complaints", action: "manage", description: "Assign, escalate, and resolve complaints" },

  // Amenities
  { key: "amenities:read", module: "amenities", action: "read", description: "View amenities and bookings" },
  { key: "amenities:book", module: "amenities", action: "book", description: "Book amenities for own flat" },
  { key: "amenities:manage", module: "amenities", action: "manage", description: "Configure amenities and approve bookings" },

  // Communication
  { key: "announcements:read", module: "announcements", action: "read", description: "Read notices and announcements" },
  { key: "announcements:write", module: "announcements", action: "write", description: "Publish or pin announcements" },
  { key: "polls:read", module: "polls", action: "read", description: "View polls and meetings" },
  { key: "polls:vote", module: "polls", action: "vote", description: "Vote in eligible polls" },
  { key: "polls:manage", module: "polls", action: "manage", description: "Create polls and record meetings" },

  // Operations
  { key: "staff:read", module: "staff", action: "read", description: "View staff and domestic help" },
  { key: "staff:write", module: "staff", action: "write", description: "Manage staff, vendors, assets, and inventory" },
  { key: "documents:read", module: "documents", action: "read", description: "View society documents" },
  { key: "documents:write", module: "documents", action: "write", description: "Upload or manage society documents" },
  { key: "emergency:trigger", module: "emergency", action: "trigger", description: "Trigger emergency SOS alerts" },
  { key: "emergency:manage", module: "emergency", action: "manage", description: "Acknowledge and resolve emergency alerts" },
  { key: "settings:write", module: "settings", action: "write", description: "Modify society settings" },
  { key: "audit:read", module: "audit", action: "read", description: "View audit logs" },
  { key: "reports:read", module: "reports", action: "read", description: "View analytics and reports" },
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];

export const SYSTEM_ROLE_DEFINITIONS: Array<{
  key: string;
  name: string;
  description: string;
  permissions: PermissionKey[];
}> = [
  {
    key: "SUPER_ADMIN",
    name: "Super Admin",
    description: "Platform-wide access across all societies and global settings.",
    permissions: PERMISSIONS.map((p) => p.key),
  },
  {
    key: "SOCIETY_ADMIN",
    name: "Society Admin",
    description: "Full operational control over the assigned society.",
    permissions: PERMISSIONS.filter((p) => p.key !== "societies:manage").map((p) => p.key),
  },
  {
    key: "PRESIDENT_SECRETARY",
    name: "President / Secretary",
    description: "Society oversight, approvals, notices, meetings, and authorized reports.",
    permissions: [
      "societies:read", "flats:read", "residents:read", "residents:read_pii", "residents:approve",
      "roles:read", "visitors:read", "billing:read", "accounting:read", "accounting:approve",
      "complaints:read", "complaints:manage", "amenities:read", "announcements:read",
      "announcements:write", "polls:read", "polls:vote", "polls:manage", "staff:read",
      "documents:read", "documents:write", "emergency:trigger", "emergency:manage",
      "audit:read", "reports:read",
    ],
  },
  {
    key: "TREASURER_ACCOUNTANT",
    name: "Treasurer / Accountant",
    description: "Maintenance billing, payment verification, expenses, ledger, and financial reports.",
    permissions: [
      "societies:read", "flats:read", "residents:read", "billing:read", "billing:write",
      "payments:verify", "accounting:read", "accounting:write", "accounting:approve",
      "complaints:read", "amenities:read", "announcements:read", "staff:read",
      "documents:read", "audit:read", "reports:read",
    ],
  },
  {
    key: "RESIDENT_OWNER",
    name: "Resident / Flat Owner",
    description: "Flat owner portal: dues, visitors, family, complaints, amenities, and polls.",
    permissions: [
      "societies:read", "flats:read", "visitors:preapprove", "payments:pay",
      "complaints:write", "amenities:read", "amenities:book", "announcements:read",
      "polls:read", "polls:vote", "documents:read", "emergency:trigger",
    ],
  },
  {
    key: "TENANT",
    name: "Tenant",
    description: "Tenant portal subject to society permissions.",
    permissions: [
      "societies:read", "flats:read", "visitors:preapprove", "payments:pay",
      "complaints:write", "amenities:read", "amenities:book", "announcements:read",
      "polls:read", "documents:read", "emergency:trigger",
    ],
  },
  {
    key: "SECURITY_GUARD",
    name: "Security Guard",
    description: "Gate operations: visitors, deliveries, domestic help, vehicles, and emergency alerts.",
    permissions: [
      "societies:read", "flats:read", "visitors:read", "visitors:write",
      "complaints:write", "announcements:read", "emergency:trigger", "emergency:manage",
    ],
  },
  {
    key: "FACILITY_MANAGER",
    name: "Facility Manager",
    description: "Complaints, staff, vendors, assets, inventory, and amenities.",
    permissions: [
      "societies:read", "flats:read", "residents:read", "visitors:read",
      "complaints:read", "complaints:manage", "amenities:read", "amenities:manage",
      "announcements:read", "staff:read", "staff:write", "documents:read",
      "emergency:trigger", "emergency:manage", "reports:read",
    ],
  },
  {
    key: "AUDITOR",
    name: "Auditor",
    description: "Read-only access to permitted financial records, ledger, and audit trail.",
    permissions: [
      "societies:read", "flats:read", "billing:read", "accounting:read",
      "documents:read", "audit:read", "reports:read",
    ],
  },
];

export const ADMIN_PORTAL_ROLES = new Set([
  "SUPER_ADMIN",
  "SOCIETY_ADMIN",
  "PRESIDENT_SECRETARY",
  "TREASURER_ACCOUNTANT",
  "FACILITY_MANAGER",
  "AUDITOR",
]);

export function hasPermission(
  userPermissions: string[],
  required: PermissionKey,
  isSuperAdmin = false
): boolean {
  if (isSuperAdmin) return true;
  return userPermissions.includes(required);
}

export function resolveHomeRoute(roles: string[], isSuperAdmin = false): string {
  if (isSuperAdmin) return "/admin/dashboard";
  if (roles.some((r) => ADMIN_PORTAL_ROLES.has(r))) return "/admin/dashboard";
  if (roles.includes("SECURITY_GUARD")) return "/guard/dashboard";
  return "/resident/dashboard";
}
