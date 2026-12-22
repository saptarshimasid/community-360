"use client";

import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  accent = "navy",
  trend,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: LucideIcon;
  accent?: "navy" | "teal" | "amber" | "rose" | "emerald";
  trend?: string;
}) {
  const accentMap = {
    navy: "bg-navy-50 text-navy-900",
    teal: "bg-teal-50 text-teal-700",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-700",
    emerald: "bg-emerald-50 text-emerald-700",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -2 }}
      className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_1px_3px_rgba(11,37,69,0.04)] transition-shadow hover:shadow-md min-w-0"
    >
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">{label}</p>
          <p className="mt-1 sm:mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-navy-900 truncate">
            {value}
          </p>
          {(subtext || trend) && (
            <p className="mt-1 text-[11px] sm:text-xs text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              {trend && (
                <span className="font-semibold text-teal-700">{trend}</span>
              )}
              <span className="truncate">{subtext}</span>
            </p>
          )}
        </div>
        <div className={cn("rounded-xl p-2 sm:p-2.5 shrink-0 transition-transform", accentMap[accent])}>
          <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>
      </div>
    </motion.div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-12 text-center">
      <div className="mb-3 rounded-2xl bg-white p-3 shadow-sm border border-slate-100 text-navy-900">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="text-sm font-semibold text-navy-900">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
      {actionLabel && onAction && (
        <Button className="mt-4" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
