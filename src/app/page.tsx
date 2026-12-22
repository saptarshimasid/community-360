import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Lock,
  Megaphone,
  ShieldCheck,
  Smartphone,
  Users,
  Wrench,
} from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/layout/public-chrome";
import { FadeIn, StaggerGrid, StaggerItem } from "@/components/shared/motion";
import { Button } from "@/components/ui/button";

const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: "Gate & Visitor Security",
    desc: "Pre-approvals, QR codes, delivery OTPs, domestic help check-ins, and a touch-friendly Android guard terminal.",
  },
  {
    icon: CreditCard,
    title: "Maintenance & Accounting",
    desc: "Rule-based billing in INR (₹), UPI/gateway webhook verification, offline approvals, double-entry ledger, and GST-ready reports.",
  },
  {
    icon: Users,
    title: "Multi-Society & RBAC",
    desc: "Strict society-level data isolation across towers, floors, flats, owners, tenants, and 9+ customizable committee roles.",
  },
  {
    icon: Wrench,
    title: "Help Desk & Amenities",
    desc: "SLA-tracked complaint tickets, overlap-safe clubhouse & court bookings, asset AMCs, and vendor contract tracking.",
  },
  {
    icon: Megaphone,
    title: "Community Governance",
    desc: "Announcements with read receipts, tower-wise discussions, anonymous polls, AGM minutes, and emergency SOS alerts.",
  },
  {
    icon: Lock,
    title: "DPDP Act 2023 Ready",
    desc: "Privacy toggles to mask personal phone/email, role-gated ID documents, consent records, and append-only audit trails.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-to-b from-navy-950 via-navy-900 to-navy-800 text-white">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(20,184,166,0.22),transparent_55%)]" />
          <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
              <FadeIn className="lg:col-span-7" y={20}>
                <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/15 px-3.5 py-1 text-xs font-medium text-teal-200">
                  <Smartphone className="h-3.5 w-3.5" />
                  Built for Indian RWAs, Apartments & Gated Communities
                </span>
                <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl leading-[1.1]">
                  Run every gate, flat, and rupee with{" "}
                  <span className="text-teal-300">complete clarity.</span>
                </h1>
                <p className="mt-5 max-w-2xl text-base sm:text-lg text-slate-300 leading-relaxed">
                  Community360 unifies resident onboarding, visitor management,
                  maintenance billing, transparent RWA accounting, help desk tickets,
                  and guard operations into one secure, mobile-first platform.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link href="/login">
                    <Button variant="accent" size="lg">
                      Open Live Dashboard
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="/register">
                    <Button
                      variant="outline"
                      size="lg"
                      className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:border-white/40"
                    >
                      Register Your Flat
                    </Button>
                  </Link>
                </div>
                <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-teal-400" /> INR (₹) & IST Native
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-teal-400" /> English · हिन्दी · বাংলা ready
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-teal-400" /> Strict Multi-Society Isolation
                  </span>
                </div>
              </FadeIn>

              <FadeIn className="lg:col-span-5" delay={0.14} y={24}>
                <div className="rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-md shadow-2xl animate-float-slow">
                  <div className="flex items-center justify-between pb-4 border-b border-white/10">
                    <div>
                      <p className="text-xs text-slate-300">Greenwood Heights · Bengaluru</p>
                      <p className="text-lg font-bold text-white mt-0.5">Society Snapshot</p>
                    </div>
                    <span className="rounded-full bg-teal-500/20 px-2.5 py-1 text-xs font-medium text-teal-300">
                      Live Demo
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {[
                      { label: "Total Flats", value: "30", meta: "3 Towers · 11 Floors" },
                      { label: "Occupancy Rate", value: "90%", meta: "Owners & Tenants" },
                      { label: "Collection Rate", value: "94%", meta: "Dec 2026 Billing" },
                      { label: "Pending Approvals", value: "2", meta: "Onboarding Queue" },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-xl border border-white/10 bg-navy-950/50 p-3.5"
                      >
                        <p className="text-[11px] text-slate-400">{stat.label}</p>
                        <p className="mt-1 text-2xl font-bold text-white">{stat.value}</p>
                        <p className="text-[10px] text-teal-300 mt-0.5">{stat.meta}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 rounded-xl bg-white/5 p-3 flex items-center justify-between text-xs text-slate-300">
                    <span className="inline-flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-teal-400" />
                      Dedicated portals for Admin, Resident & Guard
                    </span>
                    <Link href="/login" className="text-teal-300 font-semibold hover:underline">
                      Explore →
                    </Link>
                  </div>
                </div>
              </FadeIn>
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <FadeIn onScroll className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-600">
              Complete Operating System
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy-900">
              Everything your RWA committee and residents need
            </h2>
            <p className="mt-3 text-slate-600">
              Replace fragmented paper registers, Excel sheets, and WhatsApp broadcasts
              with auditable workflows engineered for scale.
            </p>
          </FadeIn>
          <StaggerGrid onScroll className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <StaggerItem key={item.title}>
                  <div className="h-full rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-teal-200 hover:shadow-md">
                    <div className="inline-flex rounded-xl bg-navy-50 p-2.5 text-navy-900">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-navy-900">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGrid>
        </section>

        {/* Role portals CTA */}
        <section className="bg-slate-50 border-t border-slate-200/70">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <h2 className="text-2xl font-bold text-navy-900">
                Three tailored experiences, one secure database
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Switch seamlessly between Admin Console, Resident Home, and Guard Gate
                Terminal based on granular role permissions.
              </p>
            </div>
            <div className="flex gap-3">
              <Link href="/features">
                <Button variant="outline">View All Modules</Button>
              </Link>
              <Link href="/login">
                <Button variant="primary">Sign In to Demo</Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
