import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export default async function ResidentSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const title = section.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <Card className="p-8 text-center max-w-xl mx-auto mt-6">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
        <Layers className="h-6 w-6" />
      </div>
      <Badge variant="navy" className="mt-4">Upcoming Phase Module</Badge>
      <h1 className="mt-3 text-xl font-bold text-navy-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-600">
        Database tables for this resident module are provisioned in PostgreSQL. Full interactive
        workflows arrive in Phases 2–5.
      </p>
      <div className="mt-6">
        <Link href="/resident/dashboard">
          <Button variant="outline">
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Button>
        </Link>
      </div>
    </Card>
  );
}
