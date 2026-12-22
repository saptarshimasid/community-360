import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const SECTION_META: Record<string, { title: string; phase: string; desc: string }> = {
  visitors: { title: "Visitor & Gate Management", phase: "Phase 2", desc: "Pre-approvals, QR/code verification, check-in/out logs, and delivery parcel OTPs." },
  announcements: { title: "Notices & Announcements", phase: "Phase 2", desc: "Pinned society notices, emergency alerts, expiry dates, and read receipts." },
  maintenance: { title: "Maintenance Billing Rules", phase: "Phase 3", desc: "Flat-wise, area-based, and fixed billing templates with bulk monthly invoice runs." },
  payments: { title: "Payments & Reconciliation", phase: "Phase 3", desc: "Webhook-verified Razorpay/Cashfree payments, offline proof approval, and receipts." },
  accounting: { title: "Accounting & General Ledger", phase: "Phase 3", desc: "Double-entry cashbook, bankbook, chart of accounts, vouchers, and trial balance." },
  expenses: { title: "Expense Management", phase: "Phase 3", desc: "Bill upload, committee approval workflow, vendor payouts, and expense vouchers." },
  reports: { title: "Financial & Ops Reports", phase: "Phase 3", desc: "Income vs expenditure, balance sheet, flat-wise ledger, and CSV/Excel/PDF exports." },
  complaints: { title: "Help Desk & Complaints", phase: "Phase 4", desc: "SLA-tracked tickets, staff assignment, escalation, comments, and resident ratings." },
  amenities: { title: "Amenities & Facility Booking", phase: "Phase 4", desc: "Slot calendars, pricing, deposits, and overlap-safe clubhouse/court reservations." },
  polls: { title: "Polls, Surveys & Elections", phase: "Phase 4", desc: "Flat-eligible voting, anonymous polls, duplicate-vote prevention, and tally exports." },
  meetings: { title: "Society Meetings & Minutes", phase: "Phase 4", desc: "Meeting invitations, attendance tracking, archived minutes, and AGM documents." },
  staff: { title: "Staff & Attendance", phase: "Phase 5", desc: "Security guards, technicians, housekeeping shifts, attendance, and salary records." },
  vendors: { title: "Vendor Management", phase: "Phase 5", desc: "GST records, contracts, expiry alerts, ratings, and restricted bank details." },
  assets: { title: "Asset & AMC Registry", phase: "Phase 5", desc: "Lifts, generators, pumps, CCTV, warranty dates, and AMC service reminders." },
  inventory: { title: "Inventory Management", phase: "Phase 5", desc: "Stock items, minimum threshold alerts, purchase and consumption ledgers." },
  documents: { title: "Document Repository", phase: "Phase 5", desc: "Role-gated society deeds, audit reports, fire certificates, and version history." },
};

export default async function AdminSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const meta = SECTION_META[section] ?? {
    title: section.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    phase: "Roadmap",
    desc: "Database schema models are already normalized and migrated for this module.",
  };

  return (
    <Card className="p-8 sm:p-10 text-center max-w-2xl mx-auto mt-6">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-50 text-navy-900">
        <Layers className="h-6 w-6" />
      </div>
      <div className="mt-4 flex items-center justify-center gap-2">
        <Badge variant="teal">{meta.phase}</Badge>
        <Badge variant="navy">Schema Ready</Badge>
      </div>
      <h1 className="mt-3 text-xl font-bold text-navy-900">{meta.title}</h1>
      <p className="mt-2 text-sm text-slate-600 leading-relaxed">{meta.desc}</p>
      <p className="mt-4 text-xs text-slate-500">
        Phase 1 Foundation (Auth, Multi-Society, RBAC, Admin Dashboard, Flats & Towers,
        and Resident Management) is live now. This module&apos;s PostgreSQL tables are already
        provisioned for its upcoming workflow phase.
      </p>
      <div className="mt-6">
        <Link href="/admin/dashboard">
          <Button variant="outline">
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Button>
        </Link>
      </div>
    </Card>
  );
}
