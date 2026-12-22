"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";

interface PublicSociety {
  id: string;
  name: string;
  code: string;
  city: string;
  state: string;
}

interface PublicFlat {
  id: string;
  flatNumber: string;
  flatType: string;
  tower: { name: string; code: string };
}

export default function RegisterPage() {
  const [societyId, setSocietyId] = useState("");
  const [flatId, setFlatId] = useState("");
  const [membershipType, setMembershipType] = useState<"OWNER" | "TENANT">("OWNER");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [moveInDate, setMoveInDate] = useState("");
  const [dpdpConsent, setDpdpConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const { data: societiesData } = useQuery({
    queryKey: ["public-societies"],
    queryFn: () => apiFetch<{ societies: PublicSociety[] }>("/api/v1/public/societies"),
  });

  const { data: flatsData } = useQuery({
    queryKey: ["public-flats", societyId],
    queryFn: () =>
      apiFetch<{ flats: PublicFlat[] }>(`/api/v1/public/societies?societyId=${societyId}`),
    enabled: Boolean(societyId),
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!dpdpConsent) {
      toast.error("Please accept the privacy consent to continue.");
      return;
    }
    setLoading(true);
    try {
      await apiFetch("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({
          fullName,
          email,
          phone,
          password,
          societyId,
          flatId,
          membershipType,
          moveInDate: moveInDate || undefined,
          dpdpConsent: true,
        }),
      });
      setSubmitted(true);
      toast.success("Registration submitted for society admin approval!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-xl">
        <div className="flex justify-center mb-6">
          <BrandLogo href="/" />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          {submitted ? (
            <div className="py-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h1 className="mt-4 text-xl font-bold text-navy-900">
                Registration Pending Approval
              </h1>
              <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
                Your request has been sent to the society administrator. Once verified, you
                can sign in to manage your flat, visitors, family members, and maintenance dues.
              </p>
              <Link href="/login" className="inline-block mt-6">
                <Button>Return to Sign In</Button>
              </Link>
            </div>
          ) : (
            <>
              <h1 className="text-xl font-bold text-navy-900">
                Resident Onboarding Request
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Submit your flat details for verification by your society management committee.
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="societyId">Society</Label>
                    <Select
                      id="societyId"
                      value={societyId}
                      onChange={(e) => {
                        setSocietyId(e.target.value);
                        setFlatId("");
                      }}
                      required
                    >
                      <option value="">Select society...</option>
                      {societiesData?.societies.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} — {s.city}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="flatId">Flat Number</Label>
                    <Select
                      id="flatId"
                      value={flatId}
                      onChange={(e) => setFlatId(e.target.value)}
                      required
                      disabled={!societyId}
                    >
                      <option value="">Select flat...</option>
                      {flatsData?.flats.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.flatNumber} ({f.tower.name})
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="membershipType">Resident Type</Label>
                    <Select
                      id="membershipType"
                      value={membershipType}
                      onChange={(e) => setMembershipType(e.target.value as "OWNER" | "TENANT")}
                    >
                      <option value="OWNER">Flat Owner</option>
                      <option value="TENANT">Tenant</option>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="moveInDate">Move-in Date</Label>
                    <Input
                      id="moveInDate"
                      type="date"
                      value={moveInDate}
                      onChange={(e) => setMoveInDate(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Priya Sharma"
                    required
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="email">Email Address</Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="phone">Indian Mobile (+91)</Label>
                    <Input
                      id="phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9876543210"
                      required
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="password">Create Password</Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 chars, include letter & number"
                    required
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={dpdpConsent}
                    onChange={(e) => setDpdpConsent(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-teal-600"
                  />
                  <span>
                    I consent to Community360 processing my registration details solely for
                    society administration, in accordance with India&apos;s Digital Personal
                    Data Protection Act, 2023.
                  </span>
                </label>

                <Button type="submit" className="w-full" isLoading={loading}>
                  Submit Registration Request
                </Button>
              </form>

              <p className="mt-5 text-center text-xs text-slate-500">
                Already registered?{" "}
                <Link href="/login" className="font-semibold text-teal-700 hover:underline">
                  Sign in
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
