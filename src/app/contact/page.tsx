"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Mail, MapPin, Phone } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/layout/public-chrome";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    toast.success("Demo request noted! Connect an email provider in production to deliver alerts.");
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <PublicHeader />
      <main className="flex-1 mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 md:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-600">Contact</p>
            <h1 className="mt-2 text-3xl font-bold text-navy-900">
              Schedule a society onboarding walkthrough
            </h1>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Whether you manage a 24-flat apartment or a 1,500-unit township, our platform
              scales cleanly with strict per-society data isolation.
            </p>
            <div className="mt-8 space-y-4 text-sm text-slate-700">
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-teal-600" />
                <span>hello@community360.example</span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-teal-600" />
                <span>+91 80 4000 3600 (IST 9:00 AM – 7:00 PM)</span>
              </div>
              <div className="flex items-center gap-3">
                <MapPin className="h-4 w-4 text-teal-600" />
                <span>Bengaluru · Kolkata · Mumbai · NCR</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6">
            {submitted ? (
              <div className="py-12 text-center">
                <h2 className="text-lg font-semibold text-navy-900">Thank you for reaching out</h2>
                <p className="mt-2 text-sm text-slate-600">
                  Your inquiry has been captured in this preview form.
                </p>
                <Button className="mt-5" variant="outline" onClick={() => setSubmitted(false)}>
                  Send Another Inquiry
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="name">Your Name</Label>
                  <Input id="name" required placeholder="Rohan Kulkarni" />
                </div>
                <div>
                  <Label htmlFor="society">Society Name & City</Label>
                  <Input id="society" required placeholder="Palm Meadows, Bengaluru" />
                </div>
                <div>
                  <Label htmlFor="email">Official Email</Label>
                  <Input id="email" type="email" required placeholder="secretary@society.in" />
                </div>
                <div>
                  <Label htmlFor="notes">Number of Flats & Requirements</Label>
                  <Textarea id="notes" placeholder="120 flats across 3 towers, looking for billing & gate security..." />
                </div>
                <Button type="submit" className="w-full">
                  Request Demo
                </Button>
              </form>
            )}
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
