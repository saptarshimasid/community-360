import Link from "next/link";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <BrandLogo href="/" />
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <Link href="/features" className="hover:text-navy-900 transition-colors">
            Features
          </Link>
          <Link href="/about" className="hover:text-navy-900 transition-colors">
            About
          </Link>
          <Link href="/contact" className="hover:text-navy-900 transition-colors">
            Contact
          </Link>
        </nav>
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <Link href="/login">
            <Button variant="ghost" size="sm" className="px-2.5 sm:px-3">
              Sign In
            </Button>
          </Link>
          <Link href="/register">
            <Button variant="primary" size="sm" className="px-2.5 sm:px-3">
              <span className="sm:hidden">Register</span>
              <span className="hidden sm:inline">Register Flat</span>
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-navy-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <BrandLogo href="/" light />
            <p className="mt-4 max-w-md text-sm text-slate-400 leading-relaxed">
              Community360 replaces manual gate registers, spreadsheet accounting, and
              scattered WhatsApp threads with one transparent, DPDP-ready platform for
              Indian residential societies and RWAs.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
              Platform
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li><Link href="/features" className="hover:text-white">All Modules</Link></li>
              <li><Link href="/about" className="hover:text-white">About Community360</Link></li>
              <li><Link href="/contact" className="hover:text-white">Request Demo</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
              Portals
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li><Link href="/login" className="hover:text-white">Sign In</Link></li>
              <li><Link href="/register" className="hover:text-white">Resident Registration</Link></li>
              <li><Link href="/forgot-password" className="hover:text-white">Account Recovery</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} Community360. Built for Indian housing societies (INR ₹ · IST).</p>
          <p>DPDP Act 2023 privacy-aligned architecture</p>
        </div>
      </div>
    </footer>
  );
}
