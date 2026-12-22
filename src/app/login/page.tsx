"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { KeyRound, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";

const DEMO_ACCOUNTS = [
  { label: "Society Admin", email: "admin@greenwoodheights.in", role: "Greenwood Heights" },
  { label: "Super Admin", email: "superadmin@community360.in", role: "All Societies" },
  { label: "Resident Owner", email: "resident@greenwoodheights.in", role: "Flat A-101" },
  { label: "Security Guard", email: "guard@greenwoodheights.in", role: "Main Gate" },
];

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next");

  const [mode, setMode] = useState<"password" | "otp">("password");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ redirectTo: string }>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      });
      toast.success("Signed in successfully");
      router.push(nextUrl && nextUrl.startsWith("/") ? nextUrl : res.redirectTo);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleSendOtp() {
    setLoading(true);
    try {
      const res = await apiFetch<{ sent: boolean; devOtpPreview?: string }>(
        "/api/v1/auth/otp/send",
        {
          method: "POST",
          body: JSON.stringify({ phone, purpose: "LOGIN" }),
        }
      );
      setOtpSent(true);
      setDevOtp(res.devOtpPreview ?? null);
      toast.success("OTP generated and sent.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send OTP");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ redirectTo: string }>("/api/v1/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ phone, otp, purpose: "LOGIN" }),
      });
      toast.success("Mobile verified — welcome back!");
      router.push(nextUrl && nextUrl.startsWith("/") ? nextUrl : res.redirectTo);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "OTP verification failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-canvas">
      {/* Left branding panel */}
      <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-navy-950 p-10 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(13,148,136,0.28),transparent_60%)]" />
        <div className="relative z-10">
          <BrandLogo href="/" light />
        </div>
        <div className="relative z-10 max-w-md">
          <h1 className="text-3xl font-bold leading-tight">
            Unified access for residents, committees, accountants & guards.
          </h1>
          <p className="mt-4 text-sm text-slate-300 leading-relaxed">
            Strict role-based permissions and per-society database isolation keep your
            community records private and audit-ready.
          </p>
          <div className="mt-8 space-y-3 text-xs text-slate-300">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-teal-400" />
              <span>HttpOnly signed sessions & append-only audit logs</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Smartphone className="h-4 w-4 text-teal-400" />
              <span>Mobile OTP & password authentication</span>
            </div>
          </div>
        </div>
        <p className="relative z-10 text-xs text-slate-400">
          Community360 · INR (₹) · Asia/Kolkata
        </p>
      </div>

      {/* Right form panel */}
      <div className="lg:col-span-7 flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-6">
            <BrandLogo href="/" />
          </div>

          <h2 className="text-2xl font-bold text-navy-900">Sign in to your account</h2>
          <p className="mt-1 text-sm text-slate-500">
            Access your society dashboard, flat records, or gate terminal.
          </p>

          {/* Auth mode tabs */}
          <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode("password")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                mode === "password"
                  ? "bg-white text-navy-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              Email / Password
            </button>
            <button
              type="button"
              onClick={() => setMode("otp")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                mode === "otp"
                  ? "bg-white text-navy-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Mobile OTP
            </button>
          </div>

          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            {mode === "password" ? (
              <form onSubmit={handlePasswordLogin} className="space-y-4">
                <div>
                  <Label htmlFor="identifier">Email or Mobile Number</Label>
                  <Input
                    id="identifier"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="admin@greenwoodheights.in or 9845011101"
                    required
                    autoComplete="username"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <Link
                      href="/forgot-password"
                      className="text-xs font-medium text-teal-700 hover:underline mb-1.5"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    autoComplete="current-password"
                  />
                </div>
                <Button type="submit" className="w-full" isLoading={loading}>
                  Sign In
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div>
                  <Label htmlFor="phone">Registered Mobile Number (+91)</Label>
                  <div className="flex gap-2">
                    <Input
                      id="phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+919845011105"
                      className="min-w-0 flex-1"
                      required
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleSendOtp}
                      isLoading={loading && !otpSent}
                      className="shrink-0"
                    >
                      {otpSent ? "Resend" : "Send OTP"}
                    </Button>
                  </div>
                </div>
                {devOtp && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    Development OTP preview: <strong className="font-mono">{devOtp}</strong>
                  </div>
                )}
                {otpSent && (
                  <>
                    <div>
                      <Label htmlFor="otp">6-Digit OTP</Label>
                      <Input
                        id="otp"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        placeholder="123456"
                        maxLength={6}
                        required
                      />
                    </div>
                    <Button type="submit" className="w-full" variant="accent" isLoading={loading}>
                      Verify & Sign In
                    </Button>
                  </>
                )}
              </form>
            )}
          </div>

          {/* Dev seed quick-fill helper */}
          <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Dev Seed Accounts (Password: <code className="font-mono text-navy-900">Demo@12345</code>)
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setMode("password");
                    setIdentifier(acc.email);
                    setPassword("Demo@12345");
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:border-teal-500 transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-navy-900">{acc.label}</p>
                  <p className="text-[10px] text-slate-500 truncate">{acc.role}</p>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            New flat owner or tenant?{" "}
            <Link href="/register" className="font-semibold text-teal-700 hover:underline">
              Submit resident registration
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
