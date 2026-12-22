"use client";

import Link from "next/link";
import { Building2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function BrandLogo({
  href = "/",
  light = false,
  collapsed = false,
}: {
  href?: string;
  light?: boolean;
  collapsed?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 font-bold tracking-tight",
        light ? "text-white" : "text-navy-900"
      )}
    >
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm",
          light ? "bg-teal-500 text-navy-950" : "bg-navy-900 text-white"
        )}
      >
        <Building2 className="h-5 w-5" />
      </span>
      {!collapsed && (
        <span className="flex flex-col leading-none">
          <span className="text-[15px] font-bold">
            Community<span className={light ? "text-teal-300" : "text-teal-600"}>360</span>
          </span>
          <span
            className={cn(
              "mt-0.5 text-[10px] font-medium uppercase tracking-wider",
              light ? "text-slate-300" : "text-slate-400"
            )}
          >
            Society OS
          </span>
        </span>
      )}
    </Link>
  );
}
