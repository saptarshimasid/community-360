import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export default async function GuardSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const title = section.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <Card className="p-8 text-center mt-4">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-50 text-navy-900">
        <Layers className="h-6 w-6" />
      </div>
      <Badge variant="teal" className="mt-4">Phase 2 Gate Workflow</Badge>
      <h1 className="mt-3 text-xl font-bold text-navy-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-600">
        This guard workflow (including offline queue sync) is scheduled for Phase 2.
      </p>
      <div className="mt-5">
        <Link href="/guard/dashboard">
          <Button variant="outline">
            <ArrowLeft className="h-4 w-4" />
            Back to Gate Terminal
          </Button>
        </Link>
      </div>
    </Card>
  );
}
