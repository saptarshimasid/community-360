import { Building2 } from "lucide-react";

export default function Loading() {
  return (
    <div
      className="flex min-h-[60vh] flex-col items-center justify-center p-6"
      role="status"
      aria-live="polite"
      aria-label="Loading page"
    >
      <div className="relative flex h-14 w-14 items-center justify-center">
        <span className="absolute inset-0 rounded-2xl border-2 border-teal-500/30 border-t-teal-600 animate-spin" />
        <Building2 className="h-6 w-6 text-navy-900" />
      </div>
      <p className="mt-3 text-xs font-medium text-slate-500 animate-pulse">
        Loading workspace...
      </p>
    </div>
  );
}
