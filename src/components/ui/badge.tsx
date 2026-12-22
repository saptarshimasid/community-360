import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
  {
    variants: {
      variant: {
        neutral: "bg-slate-50 text-slate-700 ring-slate-200",
        navy: "bg-navy-50 text-navy-900 ring-navy-100",
        teal: "bg-teal-50 text-teal-700 ring-teal-200",
        success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
        warning: "bg-amber-50 text-amber-700 ring-amber-200",
        danger: "bg-rose-50 text-rose-700 ring-rose-200",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export function statusBadgeVariant(
  status: string
): "success" | "warning" | "danger" | "teal" | "navy" | "neutral" {
  switch (status.toUpperCase()) {
    case "APPROVED":
    case "PAID":
    case "VERIFIED":
    case "OWNER_OCCUPIED":
    case "RESOLVED":
    case "CONFIRMED":
    case "OPERATIONAL":
    case "ACTIVE":
      return "success";
    case "PENDING":
    case "PENDING_APPROVAL":
    case "PARTIALLY_PAID":
    case "IN_PROGRESS":
    case "SUBMITTED":
    case "UNDER_RENOVATION":
      return "warning";
    case "REJECTED":
    case "OVERDUE":
    case "FAILED":
    case "SUSPENDED":
    case "EMERGENCY":
      return "danger";
    case "TENANT_OCCUPIED":
    case "CHECKED_IN":
      return "teal";
    case "VACANT":
      return "navy";
    default:
      return "neutral";
  }
}
