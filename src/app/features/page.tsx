import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/layout/public-chrome";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const PHASES = [
  {
    phase: "Phase 1 — Foundation",
    status: "Live",
    variant: "success" as const,
    items: [
      "Multi-society hierarchy (Society → Tower → Floor → Flat)",
      "Email/password & Mobile OTP authentication + session management",
      "Granular RBAC with 9 system roles & custom role builder",
      "Admin dashboard with real PostgreSQL analytics & Recharts",
      "Resident management, approval workflow, family members & doc uploads",
      "Responsive Admin, Resident & Guard portals + PWA manifest",
    ],
  },
  {
    phase: "Phase 2 — Core Society Operations",
    status: "Live",
    variant: "success" as const,
    items: [
      "Visitor pre-approval 6-digit access codes & gate verification",
      "Guard check-in/out & delivery parcel OTPs",
      "Domestic help pass lookup & vehicle registry",
      "Notices & announcements with pin/delete & read counts",
    ],
  },
  {
    phase: "Phase 3 — Finance & Accounting",
    status: "Live",
    variant: "success" as const,
    items: [
      "Rule-based monthly maintenance billing (fixed & per-sq.ft)",
      "Bulk monthly invoice generation & payment receipts",
      "Offline payment submission & treasurer verification workflow",
      "Chart of accounts, immutable ledger, expenses & CSV reports",
    ],
  },
  {
    phase: "Phase 4–5 — Community & Operations",
    status: "Live",
    variant: "success" as const,
    items: [
      "Help desk tickets, amenity booking with overlap prevention",
      "Polls & surveys (1 vote per flat), meetings & archived minutes",
      "Staff & daily attendance, vendors, assets, AMC dates & inventory",
      "Society document vault & Emergency SOS broadcast alerts",
    ],
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <PublicHeader />
      <main className="flex-1 mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-600">
          Platform Capabilities
        </p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight">
          Phased enterprise roadmap
        </h1>
        <p className="mt-3 text-slate-600 max-w-2xl">
          Every module shares one normalized PostgreSQL schema with strict society isolation
          and end-to-end backend validation.
        </p>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {PHASES.map((group) => (
            <div key={group.phase} className="rounded-2xl border border-slate-200 p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-navy-900">{group.phase}</h2>
                <Badge variant={group.variant}>{group.status}</Badge>
              </div>
              <ul className="mt-4 space-y-2 text-sm text-slate-600">
                {group.items.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-teal-500 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 text-center">
          <Link href="/login">
            <Button size="lg">Try the Live Platform</Button>
          </Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
