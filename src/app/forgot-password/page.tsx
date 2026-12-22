"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [loading, setLoading] = useState(false);

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; devResetToken?: string }>(
        "/api/v1/auth/forgot-password",
        {
          method: "POST",
          body: JSON.stringify({ identifier }),
        }
      );
      if (res.devResetToken) setToken(res.devResetToken);
      setStep("reset");
      toast.success(res.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not process request");
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch("/api/v1/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      setStep("done");
      toast.success("Password updated successfully!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Password reset failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-6">
          <BrandLogo href="/" />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-navy-900">Account Recovery</h1>
          {step === "request" && (
            <form onSubmit={handleRequest} className="mt-4 space-y-4">
              <p className="text-xs text-slate-500">
                Enter your registered email or mobile number to issue a reset token.
              </p>
              <div>
                <Label htmlFor="identifier">Email or Mobile</Label>
                <Input
                  id="identifier"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" isLoading={loading}>
                Send Reset Instructions
              </Button>
            </form>
          )}
          {step === "reset" && (
            <form onSubmit={handleReset} className="mt-4 space-y-4">
              <p className="text-xs text-slate-500">
                Enter your reset token and choose a strong new password.
              </p>
              <div>
                <Label htmlFor="token">Reset Token</Label>
                <Input
                  id="token"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="password">New Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 chars, letter & number"
                  required
                />
              </div>
              <Button type="submit" className="w-full" variant="accent" isLoading={loading}>
                Update Password
              </Button>
            </form>
          )}
          {step === "done" && (
            <div className="mt-4 text-center py-4">
              <p className="text-sm text-emerald-700 font-medium">
                Your password has been reset and existing sessions were revoked.
              </p>
              <Link href="/login" className="inline-block mt-4">
                <Button>Sign In Now</Button>
              </Link>
            </div>
          )}
          <p className="mt-5 text-center text-xs text-slate-500">
            <Link href="/login" className="text-teal-700 hover:underline">
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
