import { PublicFooter, PublicHeader } from "@/components/layout/public-chrome";
import { ShieldCheck, Globe2, Database } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <PublicHeader />
      <main className="flex-1 mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-600">About</p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight">
          Built to modernize Indian housing society governance
        </h1>
        <p className="mt-4 text-slate-600 leading-relaxed max-w-3xl">
          Community360 is an original, full-stack gated community management platform designed
          for apartment owners associations (AOAs), co-operative housing societies (CHS), and
          RWAs across India. Every workflow emphasizes financial transparency, data privacy
          aligned with the Digital Personal Data Protection Act, 2023, and simplicity for
          residents and security staff alike.
        </p>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              title: "Security & Privacy First",
              desc: "Server-verified RBAC, HttpOnly session cookies, masked directory contact details, and append-only audit logs.",
            },
            {
              icon: Database,
              title: "Financial Integrity",
              desc: "Atomic PostgreSQL transactions, verified gateway webhooks, and immutable ledger design prevent silent overwrites.",
            },
            {
              icon: Globe2,
              title: "India-Native UX",
              desc: "Native INR (₹) formatting, Asia/Kolkata timestamps, Indian phone/pincode validation, and i18n scaffolding for Hindi & Bengali.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-2xl border border-slate-200 p-6">
                <Icon className="h-6 w-6 text-teal-600" />
                <h2 className="mt-4 text-base font-semibold text-navy-900">{item.title}</h2>
                <p className="mt-2 text-sm text-slate-600">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
